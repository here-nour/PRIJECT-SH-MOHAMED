import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const CHANNEL_ID = 'UC4l1GzcG6gxF5mFrCyQ-vaQ';
const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes live cache

const OFFICIAL_PLAYLIST_IDS = [
  'PLZaye5nFThCbf2Zv67x4tnJUKQpvJJT1d', // صيد الخاطر
  'PLZaye5nFThCbUH4CJhyu9ViUIC7zEQ4BK', // سلسلة أولئك آبائي
  'PLZaye5nFThCbGlOzIVME_mrenmwt_kJ1g', // برنامج قلوب مبصرة
  'PLZaye5nFThCabGfISZBJNclS0y2AYBZ6S', // دورة قلوب مبصرة
  'PLZaye5nFThCY_agq1dXdB8pFkE9PDch5n', // السيرة النبوية
  'PLVWR-WVIzkoU', // تأملات في سورة مريم
  'PLZaye5nFThCY2amZU8ZDnTM9o0fCVF8Qe', // خطب منبرية
  'PLfVkPu_KShQY', // رقائق وتزكية
  'PLWo_s7p7cBQk', // منوعات موسمية
  'PLNKDMWjXDZZw', // طائر العبودية
  'PLZaye5nFThCYlK_Ox5XVHLqTUX5SFC6np', // قلوب مبصرة — تدبرات
  'PLZaye5nFThCYsEFXJr4I3Mmz9--HrxDb1', // فضفضة إيمانية
  'PLZaye5nFThCa1jdReFwBBvz0ExsB5nvxo', // القرآن الكريم (المصحف المرتل)
  'PLZaye5nFThCa0Tm6AzBFLnT-yVPJbdAWE', // آية من صلاة
  'PLZaye5nFThCbmomM-w88hcd2TNPL1inqi', // تلاوات قصيرة
];

const EXCLUDED_VIDEO_IDS = new Set([
  '8cUT9avtEJs', // Unrelated video accidentally placed inside playlist
]);

type FeedVideo = {
  youtubeVideoId: string;
  title: string;
  publicationDate: string;
};

type FeedPlaylist = {
  playlistId: string;
  title: string;
  videos: FeedVideo[];
};

type FeedCachePayload = {
  updatedAt: string;
  channelId: string;
  latestVideos: FeedVideo[];
  playlists: FeedPlaylist[];
};

let cachedFeed: FeedCachePayload | null = null;
let cacheTimestamp = 0;

function decodeXmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

function getTextNode(node: unknown): string {
  if (!node) return '';
  if (typeof node === 'string') return node;
  if (typeof node !== 'object') return '';
  const obj = node as Record<string, unknown>;
  if (typeof obj.simpleText === 'string') return obj.simpleText;
  if (typeof obj.content === 'string') return obj.content;
  if (Array.isArray(obj.runs)) {
    return obj.runs
      .map((r) => (r && typeof r === 'object' ? String((r as Record<string, unknown>).text ?? '') : ''))
      .join('');
  }
  return '';
}

function parseRelativeArabicDate(relText: string): string | null {
  if (!relText || /والسنة|القرآن والسنة/.test(relText)) return null;
  if (!/(قبل|منذ|خلال)/.test(relText)) return null;
  const s = relText
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[\u064B-\u0652]/g, '')
    .replace(/منذ|قبل|خلال/g, ' ')
    .trim();
  const numMatch = s.match(/(\d+)/);
  const n = numMatch ? parseInt(numMatch[1], 10) : null;
  let daysAgo: number | null = null;
  if (/ساع|دقيق|ثاني|الآن/.test(s)) daysAgo = 0;
  else if (/يومين/.test(s)) daysAgo = 2;
  else if (/يوم|أيام|ايام/.test(s)) daysAgo = n ?? 1;
  else if (/أسبوعين|اسبوعين/.test(s)) daysAgo = 14;
  else if (/أسبوع|اسبوع|أسابيع|اسابيع/.test(s)) daysAgo = (n ?? 1) * 7;
  else if (/شهرين/.test(s)) daysAgo = 60;
  else if (/شهر|أشهر|اشهر|شهور/.test(s)) daysAgo = (n ?? 1) * 30;
  else if (/سنتين|عامين/.test(s)) daysAgo = 730;
  else if (/سن|عام|أعوام|اعوام/.test(s)) daysAgo = (n ?? 1) * 365;
  if (daysAgo === null) return null;
  return new Date(Date.now() - daysAgo * 86400 * 1000).toISOString().slice(0, 10);
}

function parseRssEntries(xml: string, skipShorts: boolean): FeedVideo[] {
  const entries = xml.split('<entry>').slice(1);
  const results: FeedVideo[] = [];

  for (const entry of entries) {
    const idMatch = entry.match(/<yt:videoId>([^<]+)<\/yt:videoId>/);
    const titleMatch = entry.match(/<title>([\s\S]*?)<\/title>/);
    const pubMatch = entry.match(/<published>([^<]+)<\/published>/);
    const linkMatch = entry.match(/<link rel="alternate" href="([^"]+)"/);

    const id = idMatch ? idMatch[1].trim() : '';
    const title = titleMatch ? decodeXmlEntities(titleMatch[1]) : '';
    const pub = pubMatch ? pubMatch[1].slice(0, 10) : '2026-01-01';
    const link = linkMatch ? linkMatch[1] : '';

    if (!id || !title || !/^[a-zA-Z0-9_-]{11}$/.test(id)) continue;
    if (EXCLUDED_VIDEO_IDS.has(id)) continue;
    if (skipShorts && link.includes('/shorts/')) continue;

    results.push({ youtubeVideoId: id, title, publicationDate: pub });
  }

  return results;
}

function parseVideosTabHtml(html: string): FeedVideo[] {
  const match = html.match(/var ytInitialData = (\{.+?\});<\/script>/s);
  if (!match) return [];
  let data: unknown;
  try {
    data = JSON.parse(match[1]);
  } catch {
    return [];
  }

  const out: FeedVideo[] = [];
  const seen = new Set<string>();

  function walk(node: unknown) {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      for (const item of node) walk(item);
      return;
    }
    const obj = node as Record<string, unknown>;

    if (obj.videoRenderer && typeof obj.videoRenderer === 'object') {
      const vr = obj.videoRenderer as Record<string, unknown>;
      const id = typeof vr.videoId === 'string' ? vr.videoId : '';
      const title = getTextNode(vr.title).trim();
      const rel = getTextNode(vr.publishedTimeText).trim();
      if (id && title && /^[a-zA-Z0-9_-]{11}$/.test(id) && !EXCLUDED_VIDEO_IDS.has(id) && !seen.has(id)) {
        seen.add(id);
        out.push({
          youtubeVideoId: id,
          title,
          publicationDate: parseRelativeArabicDate(rel) ?? new Date().toISOString().slice(0, 10),
        });
      }
    }

    if (obj.lockupViewModel && typeof obj.lockupViewModel === 'object') {
      const lm = obj.lockupViewModel as Record<string, unknown>;
      const id = typeof lm.contentId === 'string' ? lm.contentId : '';
      const cType = String(lm.contentType ?? '');
      if (id && /^[a-zA-Z0-9_-]{11}$/.test(id) && !cType.includes('PLAYLIST') && !EXCLUDED_VIDEO_IDS.has(id) && !seen.has(id)) {
        const meta = (lm.metadata as Record<string, unknown> | undefined)?.lockupMetadataViewModel as Record<string, unknown> | undefined;
        const title = getTextNode(meta?.title).trim();
        const rows = ((meta?.metadata as Record<string, unknown> | undefined)?.contentMetadataViewModel as Record<string, unknown> | undefined)?.metadataRows;
        let rel = '';
        if (Array.isArray(rows)) {
          for (const row of rows) {
            const parts = (row as Record<string, unknown>)?.metadataParts;
            if (!Array.isArray(parts)) continue;
            for (const part of parts) {
              const txt = getTextNode((part as Record<string, unknown>)?.text).trim();
              if (/(قبل|منذ|خلال)/.test(txt)) {
                rel = txt;
                break;
              }
            }
          }
        }
        if (title) {
          seen.add(id);
          out.push({
            youtubeVideoId: id,
            title,
            publicationDate: parseRelativeArabicDate(rel) ?? new Date().toISOString().slice(0, 10),
          });
        }
      }
    }

    for (const k of Object.keys(obj)) walk(obj[k]);
  }

  walk(data);
  return out;
}

async function fetchTextWithTimeout(url: string, timeoutMs = 8000, headers?: Record<string, string>): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        ...headers,
      },
    });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function loadLiveYouTubeFeed(forceRefresh = false): Promise<FeedCachePayload | null> {
  const now = Date.now();
  if (!forceRefresh && cachedFeed && now - cacheTimestamp < CACHE_TTL_MS) {
    return cachedFeed;
  }

  const channelXmlPromise = fetchTextWithTimeout(
    `https://www.youtube.com/feeds/videos.xml?channel_id=${CHANNEL_ID}`,
  );
  const videosTabHtmlPromise = fetchTextWithTimeout(
    `https://www.youtube.com/channel/${CHANNEL_ID}/videos`,
    10000,
    {
      'Accept-Language': 'ar,en;q=0.9',
      Cookie: 'CONSENT=YES+1',
    },
  );
  const playlistXmlPromises = OFFICIAL_PLAYLIST_IDS.map((pid) =>
    fetchTextWithTimeout(`https://www.youtube.com/feeds/videos.xml?playlist_id=${pid}`).then(
      (xml) => ({ pid, xml }),
    ),
  );

  const [channelXml, videosTabHtml, playlistResults] = await Promise.all([
    channelXmlPromise,
    videosTabHtmlPromise,
    Promise.all(playlistXmlPromises),
  ]);

  const rssVideos = channelXml ? parseRssEntries(channelXml, true) : [];
  const htmlVideos = videosTabHtml ? parseVideosTabHtml(videosTabHtml) : [];

  // Merge RSS (exact publicationDate priority) + /videos HTML (never buried under Shorts)
  const latestMap = new Map<string, FeedVideo>();
  for (const v of htmlVideos) latestMap.set(v.youtubeVideoId, v);
  for (const v of rssVideos) latestMap.set(v.youtubeVideoId, v);
  const latestVideos = Array.from(latestMap.values());

  const playlists: FeedPlaylist[] = [];
  for (const { pid, xml } of playlistResults) {
    if (!xml) continue;
    const titleMatch = xml.match(/<title>([\s\S]*?)<\/title>/);
    const title = titleMatch ? decodeXmlEntities(titleMatch[1]) : '';
    const videos = parseRssEntries(xml, false);
    if (videos.length > 0) {
      playlists.push({ playlistId: pid, title, videos });
    }
  }

  if (latestVideos.length === 0 && playlists.length === 0) {
    return cachedFeed;
  }

  cachedFeed = {
    updatedAt: new Date().toISOString(),
    channelId: CHANNEL_ID,
    latestVideos,
    playlists,
  };
  cacheTimestamp = now;
  return cachedFeed;
}

const SITE_URL = 'https://mohamedgazia1.ai.studio';
const SITE_NAME = 'منصة الشيخ محمد حامد جازية';
const SHEIKH_NAME = 'الشيخ محمد حامد جازية';
const QURAN_SERIES_ID = 'ser-0exsb5nvxo';
const DEFAULT_OG_IMAGE = `${SITE_URL}/assets/sheikh-portrait.jpg`;
const DEFAULT_LOGO_URL = `${SITE_URL}/assets/aistudio/______________9b6a6827.png`;

type SeoSeriesItem = {
  id: string;
  playlistId: string;
  title: string;
  category: string;
  description: string;
  videos: FeedVideo[];
};

type SeoLibrarySnapshot = {
  series: SeoSeriesItem[];
  seriesById: Map<string, SeoSeriesItem>;
  videosById: Map<
    string,
    {
      id: string;
      youtubeVideoId: string;
      title: string;
      publicationDate: string;
      seriesId: string;
      seriesTitle: string;
      category: string;
    }
  >;
};

let baseCatalogCache: { series: SeoSeriesItem[]; standalone: FeedVideo[] } | null = null;

function loadBaseCatalogFromTs(): { series: SeoSeriesItem[]; standalone: FeedVideo[] } {
  if (baseCatalogCache) return baseCatalogCache;
  try {
    const filePath = path.resolve(__dirname, 'src/data/officialYouTubeCatalog.ts');
    const raw = fs.readFileSync(filePath, 'utf8');
    const catalogMatch = raw.match(
      /export const OFFICIAL_YOUTUBE_CATALOG:[^=]*=\s*(\[[\s\S]*?\n\]);/,
    );
    const standaloneMatch = raw.match(
      /export const OFFICIAL_LATEST_STANDALONE_VIDEOS:[^=]*=\s*(\[[\s\S]*?\n\]);/,
    );
    const series = catalogMatch ? (JSON.parse(catalogMatch[1]) as SeoSeriesItem[]) : [];
    const standalone = standaloneMatch ? (JSON.parse(standaloneMatch[1]) as FeedVideo[]) : [];
    baseCatalogCache = { series, standalone };
    return baseCatalogCache;
  } catch {
    return { series: [], standalone: [] };
  }
}

function buildSeoLibrary(liveFeed: FeedCachePayload | null): SeoLibrarySnapshot {
  const base = loadBaseCatalogFromTs();
  const livePlMap = new Map<string, FeedPlaylist>();
  liveFeed?.playlists.forEach((p) => livePlMap.set(p.playlistId, p));

  const seriesById = new Map<string, SeoSeriesItem>();
  const videosById = new Map<string, SeoLibrarySnapshot['videosById'] extends Map<string, infer V> ? V : never>();
  const seenYtIds = new Set<string>();

  const mergedSeries: SeoSeriesItem[] = base.series.map((s) => {
    const livePl = livePlMap.get(s.playlistId);
    const vids = [...s.videos];
    const idxByYt = new Map<string, number>();
    vids.forEach((v, i) => idxByYt.set(v.youtubeVideoId, i));
    if (livePl) {
      for (const lv of livePl.videos) {
        const existingIdx = idxByYt.get(lv.youtubeVideoId);
        if (existingIdx !== undefined) {
          if (/^\d{4}-\d{2}-\d{2}$/.test(lv.publicationDate)) {
            vids[existingIdx] = {
              youtubeVideoId: lv.youtubeVideoId,
              title: lv.title || vids[existingIdx].title,
              publicationDate: lv.publicationDate,
            };
          }
        } else {
          idxByYt.set(lv.youtubeVideoId, vids.length);
          vids.push(lv);
        }
      }
    }
    const item: SeoSeriesItem = { ...s, videos: vids };
    seriesById.set(item.id, item);

    for (const v of vids) {
      if (EXCLUDED_VIDEO_IDS.has(v.youtubeVideoId) || seenYtIds.has(v.youtubeVideoId)) continue;
      seenYtIds.add(v.youtubeVideoId);
      const id = `yt-${v.youtubeVideoId}`;
      videosById.set(id, {
        id,
        youtubeVideoId: v.youtubeVideoId,
        title: v.title,
        publicationDate: /^\d{4}-\d{2}-\d{2}$/.test(v.publicationDate)
          ? v.publicationDate
          : '2026-01-01',
        seriesId: item.id,
        seriesTitle: item.title,
        category: item.category,
      });
    }
    return item;
  });

  const standalonePool = [...(liveFeed?.latestVideos ?? []), ...base.standalone];
  for (const v of standalonePool) {
    if (EXCLUDED_VIDEO_IDS.has(v.youtubeVideoId) || seenYtIds.has(v.youtubeVideoId)) continue;
    seenYtIds.add(v.youtubeVideoId);
    const id = `yt-${v.youtubeVideoId}`;
    const cat = /(خطب|خطبة|الجمعة|منبر|منبرية)/.test(v.title)
      ? 'sermon'
      : /(محاضرة|دورة|لقاء|فضفضة|ندوة)/.test(v.title)
        ? 'lecture'
        : 'lesson';
    videosById.set(id, {
      id,
      youtubeVideoId: v.youtubeVideoId,
      title: v.title,
      publicationDate: /^\d{4}-\d{2}-\d{2}$/.test(v.publicationDate)
        ? v.publicationDate
        : '2026-01-01',
      seriesId: '',
      seriesTitle: '',
      category: cat,
    });
  }

  return { series: mergedSeries, seriesById, videosById };
}

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeXml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function safeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
}

function toIsoUploadDate(dateStr: string): string {
  if (/^\d{4}-\d{2}-\d{2}T/.test(dateStr)) return dateStr;
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return `${dateStr}T00:00:00Z`;
  return '2026-01-01T00:00:00Z';
}

function categoryArabicLabel(cat: string): string {
  if (cat === 'sermon') return 'خطبة جمعة';
  if (cat === 'lecture') return 'محاضرة';
  return 'درس علمي';
}

function buildSitemapXml(lib: SeoLibrarySnapshot): string {
  const today = new Date().toISOString().slice(0, 10);
  const allDates = Array.from(lib.videosById.values())
    .map((v) => v.publicationDate)
    .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
    .sort()
    .reverse();
  const latestSiteDate = allDates[0] ?? today;

  const entries: { loc: string; lastmod: string; changefreq: string; priority: string }[] = [
    { loc: `${SITE_URL}/`, lastmod: latestSiteDate, changefreq: 'daily', priority: '1.0' },
    { loc: `${SITE_URL}/quran`, lastmod: latestSiteDate, changefreq: 'weekly', priority: '0.9' },
    { loc: `${SITE_URL}/lessons`, lastmod: latestSiteDate, changefreq: 'daily', priority: '0.9' },
    { loc: `${SITE_URL}/series`, lastmod: latestSiteDate, changefreq: 'weekly', priority: '0.9' },
    { loc: `${SITE_URL}/ask`, lastmod: latestSiteDate, changefreq: 'weekly', priority: '0.8' },
  ];

  for (const s of lib.series) {
    if (s.id === QURAN_SERIES_ID) continue; // Already indexed via dedicated /quran route
    const sLatest = s.videos
      .map((v) => v.publicationDate)
      .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
      .sort()
      .reverse()[0] ?? latestSiteDate;
    entries.push({
      loc: `${SITE_URL}/series/${s.id}`,
      lastmod: sLatest,
      changefreq: 'weekly',
      priority: '0.8',
    });
  }

  const sortedVideos = Array.from(lib.videosById.values()).sort((a, b) =>
    b.publicationDate.localeCompare(a.publicationDate),
  );
  for (const v of sortedVideos) {
    entries.push({
      loc: `${SITE_URL}/video/${v.id}`,
      lastmod: v.publicationDate,
      changefreq: 'monthly',
      priority: '0.7',
    });
  }

  const urlsXml = entries
    .map(
      (e) =>
        `  <url>\n    <loc>${escapeXml(e.loc)}</loc>\n    <lastmod>${escapeXml(e.lastmod)}</lastmod>\n    <changefreq>${e.changefreq}</changefreq>\n    <priority>${e.priority}</priority>\n  </url>`,
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urlsXml}\n</urlset>\n`;
}

type RouteSeoPayload = {
  status: number;
  title: string;
  description: string;
  canonicalUrl: string;
  robots: string;
  ogType: string;
  ogImage: string;
  extraJsonLd?: unknown;
  noscriptHtml: string;
};

function resolveRouteSeo(pathname: string, lib: SeoLibrarySnapshot): RouteSeoPayload {
  const normalized = pathname === '/' ? '/' : pathname.replace(/\/+$/, '') || '/';

  if (normalized.startsWith('/admin')) {
    return {
      status: 200,
      title: `لوحة الإدارة — ${SITE_NAME}`,
      description: `لوحة إدارة المحتوى لمنصة ${SHEIKH_NAME}.`,
      canonicalUrl: `${SITE_URL}${normalized}`,
      robots: 'noindex, nofollow',
      ogType: 'website',
      ogImage: DEFAULT_OG_IMAGE,
      noscriptHtml: `<main dir="rtl" lang="ar"><h1>لوحة الإدارة</h1><p>هذه الصفحة مخصصة لإدارة المنصة.</p></main>`,
    };
  }

  if (normalized === '/') {
    const navLinks = [
      `<a href="${SITE_URL}/quran">القرآن الكريم (المصحف المرتل)</a>`,
      `<a href="${SITE_URL}/lessons">دروس وخطب</a>`,
      `<a href="${SITE_URL}/series">السلاسل العلمية</a>`,
    ];
    const recentLinks = Array.from(lib.videosById.values())
      .sort((a, b) => b.publicationDate.localeCompare(a.publicationDate))
      .slice(0, 12)
      .map((v) => `<li><a href="${SITE_URL}/video/${escapeHtml(v.id)}">${escapeHtml(v.title)}</a></li>`)
      .join('');
    return {
      status: 200,
      title: `${SITE_NAME} — القرآن والسنة`,
      description:
        'المنصة الرسمية للشيخ محمد حامد جازية: تلاوات المصحف المرتل، والدروس والخطب والمحاضرات، والسلاسل العلمية المرتبة على منهج القرآن والسنة.',
      canonicalUrl: `${SITE_URL}/`,
      robots: 'index, follow',
      ogType: 'website',
      ogImage: DEFAULT_OG_IMAGE,
      noscriptHtml: `<main dir="rtl" lang="ar"><h1>${SITE_NAME} — القرآن والسنة</h1><p>المنصة العلمية الرسمية للشيخ محمد حامد جازية لتنظيم ونشر تلاوات المصحف المرتل والدروس والخطب والمحاضرات والسلاسل العلمية.</p><nav>${navLinks.join(' | ')}</nav><h2>أحدث المواد</h2><ul>${recentLinks}</ul></main>`,
    };
  }

  if (normalized === '/quran') {
    const quran = lib.seriesById.get(QURAN_SERIES_ID);
    const items = quran?.videos ?? [];
    const listHtml = items
      .map((v) => `<li><a href="${SITE_URL}/video/yt-${escapeHtml(v.youtubeVideoId)}">${escapeHtml(v.title)}</a></li>`)
      .join('');
    return {
      status: 200,
      title: `القرآن الكريم (المصحف المرتل) — ${SITE_NAME}`,
      description: `استمع وشاهد تلاوات القرآن الكريم (المصحف المرتل) بصوت ${SHEIKH_NAME} (${items.length} تلاوة) مباشرة داخل المنصة.`,
      canonicalUrl: `${SITE_URL}/quran`,
      robots: 'index, follow',
      ogType: 'website',
      ogImage: items[0] ? `https://i.ytimg.com/vi/${items[0].youtubeVideoId}/hqdefault.jpg` : DEFAULT_OG_IMAGE,
      extraJsonLd: {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        '@id': `${SITE_URL}/quran#collection`,
        url: `${SITE_URL}/quran`,
        name: 'القرآن الكريم (المصحف المرتل)',
        description: `تلاوات القرآن الكريم (المصحف المرتل) بصوت ${SHEIKH_NAME}.`,
        inLanguage: 'ar',
        isPartOf: { '@id': `${SITE_URL}/#website` },
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: items.length,
          itemListElement: items.map((v, i) => ({
            '@type': 'ListItem',
            position: i + 1,
            url: `${SITE_URL}/video/yt-${v.youtubeVideoId}`,
            name: v.title,
          })),
        },
      },
      noscriptHtml: `<main dir="rtl" lang="ar"><h1>القرآن الكريم (المصحف المرتل)</h1><p>تلاوات مرتلة للقرآن الكريم بصوت ${SHEIKH_NAME}.</p><ul>${listHtml}</ul></main>`,
    };
  }

  if (normalized === '/lessons') {
    const nonQuran = Array.from(lib.videosById.values())
      .filter((v) => v.seriesId !== QURAN_SERIES_ID)
      .sort((a, b) => b.publicationDate.localeCompare(a.publicationDate));
    const listHtml = nonQuran
      .slice(0, 40)
      .map((v) => `<li><a href="${SITE_URL}/video/${escapeHtml(v.id)}">${escapeHtml(v.title)}</a></li>`)
      .join('');
    return {
      status: 200,
      title: `دروس وخطب — ${SITE_NAME}`,
      description: `جميع الدروس العلمية والمحاضرات وخطب الجمعة للشيخ محمد حامد جازية (${nonQuran.length} مادة) في مكان واحد مع إمكانية البحث والتصفية.`,
      canonicalUrl: `${SITE_URL}/lessons`,
      robots: 'index, follow',
      ogType: 'website',
      ogImage: DEFAULT_OG_IMAGE,
      extraJsonLd: {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        '@id': `${SITE_URL}/lessons#collection`,
        url: `${SITE_URL}/lessons`,
        name: 'دروس وخطب',
        description: `أرشيف الدروس العلمية والمحاضرات وخطب الجمعة لـ ${SHEIKH_NAME}.`,
        inLanguage: 'ar',
        isPartOf: { '@id': `${SITE_URL}/#website` },
      },
      noscriptHtml: `<main dir="rtl" lang="ar"><h1>دروس وخطب</h1><p>جميع الدروس العلمية والمحاضرات وخطب الجمعة لـ ${SHEIKH_NAME}.</p><ul>${listHtml}</ul></main>`,
    };
  }

  if (normalized === '/series') {
    const listHtml = lib.series
      .map((s) => `<li><a href="${s.id === QURAN_SERIES_ID ? `${SITE_URL}/quran` : `${SITE_URL}/series/${escapeHtml(s.id)}`}">${escapeHtml(s.title)}</a> — ${escapeHtml(s.description)}</li>`)
      .join('');
    return {
      status: 200,
      title: `السلاسل العلمية — ${SITE_NAME}`,
      description:
        'تصفّح جميع السلاسل العلمية المرتبة بالحلقات للشيخ محمد حامد جازية: السيرة النبوية، صيد الخاطر، أولئك آبائي، قلوب مبصرة، وتأملات قرآنية.',
      canonicalUrl: `${SITE_URL}/series`,
      robots: 'index, follow',
      ogType: 'website',
      ogImage: DEFAULT_OG_IMAGE,
      extraJsonLd: {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        '@id': `${SITE_URL}/series#collection`,
        url: `${SITE_URL}/series`,
        name: 'السلاسل العلمية',
        inLanguage: 'ar',
        isPartOf: { '@id': `${SITE_URL}/#website` },
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: lib.series.length,
          itemListElement: lib.series.map((s, i) => ({
            '@type': 'ListItem',
            position: i + 1,
            url: s.id === QURAN_SERIES_ID ? `${SITE_URL}/quran` : `${SITE_URL}/series/${s.id}`,
            name: s.title,
          })),
        },
      },
      noscriptHtml: `<main dir="rtl" lang="ar"><h1>السلاسل العلمية</h1><ul>${listHtml}</ul></main>`,
    };
  }

  if (normalized === '/search') {
    return {
      status: 200,
      title: `البحث في المكتبة — ${SITE_NAME}`,
      description:
        'ابحث في تلاوات القرآن الكريم والدروس والخطب والمحاضرات والسلاسل العلمية للشيخ محمد حامد جازية.',
      canonicalUrl: `${SITE_URL}/search`,
      robots: 'index, follow',
      ogType: 'website',
      ogImage: DEFAULT_OG_IMAGE,
      noscriptHtml: `<main dir="rtl" lang="ar"><h1>البحث في المكتبة العلمية</h1><p>تصفّح <a href="${SITE_URL}/quran">القرآن الكريم</a> أو <a href="${SITE_URL}/lessons">دروس وخطب</a> أو <a href="${SITE_URL}/series">السلاسل العلمية</a>.</p></main>`,
    };
  }

  if (normalized === '/ask') {
    return {
      status: 200,
      title: `اسأل الشيخ — استقبال الأسئلة — ${SITE_NAME}`,
      description:
        'أرسل سؤالك العلمي أو الشرعي مباشرة إلى منصة الشيخ محمد حامد جازية بسرية تامة، وتصفّح الأسئلة والأجوبة المنشورة.',
      canonicalUrl: `${SITE_URL}/ask`,
      robots: 'index, follow',
      ogType: 'website',
      ogImage: DEFAULT_OG_IMAGE,
      noscriptHtml: `<main dir="rtl" lang="ar"><h1>اسأل الشيخ — استقبال الأسئلة</h1><p>أرسل سؤالك العلمي أو الشرعي إلى منصة الشيخ محمد حامد جازية وتصفّح الإجابات المنشورة.</p></main>`,
    };
  }

  const seriesMatch = normalized.match(/^\/series\/([^/]+)$/);
  if (seriesMatch) {
    const sid = decodeURIComponent(seriesMatch[1]);
    const ser = lib.seriesById.get(sid);
    if (!ser) {
      return {
        status: 404,
        title: `السلسلة غير موجودة — ${SITE_NAME}`,
        description: `الصفحة المطلوبة غير متاحة. تصفّح جميع السلاسل العلمية في ${SITE_NAME}.`,
        canonicalUrl: `${SITE_URL}/series`,
        robots: 'noindex, follow',
        ogType: 'website',
        ogImage: DEFAULT_OG_IMAGE,
        noscriptHtml: `<main dir="rtl" lang="ar"><h1>السلسلة غير موجودة</h1><p><a href="${SITE_URL}/series">العودة إلى السلاسل العلمية</a></p></main>`,
      };
    }
    const pageUrl = sid === QURAN_SERIES_ID ? `${SITE_URL}/quran` : `${SITE_URL}/series/${ser.id}`;
    const desc = `${ser.description} — ${ser.videos.length} حلقة ضمن ${SITE_NAME}.`;
    const listHtml = ser.videos
      .map((v) => `<li><a href="${SITE_URL}/video/yt-${escapeHtml(v.youtubeVideoId)}">${escapeHtml(v.title)}</a></li>`)
      .join('');
    return {
      status: 200,
      title: `${ser.title} — ${SITE_NAME}`,
      description: desc,
      canonicalUrl: pageUrl,
      robots: 'index, follow',
      ogType: 'website',
      ogImage: ser.videos[0] ? `https://i.ytimg.com/vi/${ser.videos[0].youtubeVideoId}/hqdefault.jpg` : DEFAULT_OG_IMAGE,
      extraJsonLd: {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        '@id': `${pageUrl}#collection`,
        url: pageUrl,
        name: ser.title,
        description: desc,
        inLanguage: 'ar',
        isPartOf: { '@id': `${SITE_URL}/#website` },
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: ser.videos.length,
          itemListElement: ser.videos.slice(0, 50).map((v, i) => ({
            '@type': 'ListItem',
            position: i + 1,
            url: `${SITE_URL}/video/yt-${v.youtubeVideoId}`,
            name: v.title,
          })),
        },
      },
      noscriptHtml: `<main dir="rtl" lang="ar"><h1>${escapeHtml(ser.title)}</h1><p>${escapeHtml(ser.description)}</p><ul>${listHtml}</ul></main>`,
    };
  }

  const videoMatch = normalized.match(/^\/video\/([^/]+)$/);
  if (videoMatch) {
    const vid = decodeURIComponent(videoMatch[1]);
    const video = lib.videosById.get(vid);
    if (!video) {
      return {
        status: 404,
        title: `المادة غير موجودة — ${SITE_NAME}`,
        description: `المادة المطلوبة غير متاحة. تصفّح جميع الدروس والخطب والتلاوات في ${SITE_NAME}.`,
        canonicalUrl: `${SITE_URL}/lessons`,
        robots: 'noindex, follow',
        ogType: 'website',
        ogImage: DEFAULT_OG_IMAGE,
        noscriptHtml: `<main dir="rtl" lang="ar"><h1>المادة غير موجودة</h1><p><a href="${SITE_URL}/lessons">العودة إلى دروس وخطب</a></p></main>`,
      };
    }
    const pageUrl = `${SITE_URL}/video/${video.id}`;
    const thumb = `https://i.ytimg.com/vi/${video.youtubeVideoId}/hqdefault.jpg`;
    const contextLabel =
      video.seriesId === QURAN_SERIES_ID
        ? `تلاوة مرتلة من القرآن الكريم بصوت ${SHEIKH_NAME}`
        : video.seriesTitle
          ? `من سلسلة «${video.seriesTitle}» لـ ${SHEIKH_NAME}`
          : `${categoryArabicLabel(video.category)} لـ ${SHEIKH_NAME}`;
    const desc = `${video.title} — ${contextLabel}. شاهد مباشرة داخل ${SITE_NAME}.`;
    const parentLink =
      video.seriesId === QURAN_SERIES_ID
        ? `<a href="${SITE_URL}/quran">القرآن الكريم (المصحف المرتل)</a>`
        : `<a href="${SITE_URL}/lessons">دروس وخطب</a>`;
    return {
      status: 200,
      title: `${video.title} — ${SITE_NAME}`,
      description: desc,
      canonicalUrl: pageUrl,
      robots: 'index, follow',
      ogType: 'video.other',
      ogImage: thumb,
      extraJsonLd: {
        '@context': 'https://schema.org',
        '@type': 'VideoObject',
        '@id': `${pageUrl}#video`,
        url: pageUrl,
        name: video.title,
        description: desc,
        thumbnailUrl: [thumb],
        uploadDate: toIsoUploadDate(video.publicationDate),
        embedUrl: `https://www.youtube-nocookie.com/embed/${video.youtubeVideoId}`,
        contentUrl: `https://www.youtube.com/watch?v=${video.youtubeVideoId}`,
        inLanguage: 'ar',
        author: { '@type': 'Person', name: SHEIKH_NAME },
        publisher: {
          '@type': 'Organization',
          '@id': `${SITE_URL}/#organization`,
          name: SITE_NAME,
          logo: { '@type': 'ImageObject', url: DEFAULT_LOGO_URL },
        },
      },
      noscriptHtml: `<main dir="rtl" lang="ar"><nav>${parentLink}</nav><h1>${escapeHtml(video.title)}</h1><p>${escapeHtml(desc)}</p><p><a href="https://www.youtube.com/watch?v=${escapeHtml(video.youtubeVideoId)}">مشاهدة على يوتيوب</a></p></main>`,
    };
  }

  return {
    status: 404,
    title: `الصفحة غير موجودة — ${SITE_NAME}`,
    description: `الصفحة المطلوبة غير موجودة. تصفّح ${SITE_NAME}.`,
    canonicalUrl: `${SITE_URL}/`,
    robots: 'noindex, follow',
    ogType: 'website',
    ogImage: DEFAULT_OG_IMAGE,
    noscriptHtml: `<main dir="rtl" lang="ar"><h1>الصفحة غير موجودة</h1><p><a href="${SITE_URL}/">العودة إلى الرئيسية</a></p></main>`,
  };
}

function injectSeoIntoHtml(template: string, seo: RouteSeoPayload): string {
  const t = escapeHtml(seo.title);
  const d = escapeHtml(seo.description);
  const u = escapeHtml(seo.canonicalUrl);
  const img = escapeHtml(seo.ogImage);
  const r = escapeHtml(seo.robots);
  const ogType = escapeHtml(seo.ogType);

  let html = template;
  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${t}</title>`);
  html = html.replace(/<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i, `<meta name="description" content="${d}" />`);
  html = html.replace(/<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/i, `<meta name="robots" content="${r}" />`);
  html = html.replace(/<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i, `<link rel="canonical" href="${u}" />`);
  html = html.replace(/<meta\s+property="og:type"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:type" content="${ogType}" />`);
  html = html.replace(/<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:url" content="${u}" />`);
  html = html.replace(/<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:title" content="${t}" />`);
  html = html.replace(/<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:description" content="${d}" />`);
  html = html.replace(/<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:image" content="${img}" />`);
  html = html.replace(/<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:title" content="${t}" />`);
  html = html.replace(/<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:description" content="${d}" />`);
  html = html.replace(/<meta\s+name="twitter:image"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:image" content="${img}" />`);

  if (seo.extraJsonLd) {
    const ldTag = `<script type="application/ld+json">${safeJsonLd(seo.extraJsonLd)}</script>\n  </head>`;
    html = html.replace('</head>', ldTag);
  }

  html = html.replace(/<noscript>[\s\S]*?<\/noscript>/i, `<noscript>${seo.noscriptHtml}</noscript>`);
  return html;
}

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  app.get('/robots.txt', (_req, res) => {
    res.type('text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(`User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /admin/\n\nSitemap: ${SITE_URL}/sitemap.xml\n`);
  });

  app.get('/sitemap.xml', async (_req, res) => {
    const feed = await loadLiveYouTubeFeed(false);
    const lib = buildSeoLibrary(feed);
    res.type('application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=1800');
    res.send(buildSitemapXml(lib));
  });

  // Canonical 301 redirects for retired archive URLs
  app.get('/lectures', (_req, res) => {
    res.redirect(301, '/lessons');
  });
  app.get('/sermons', (_req, res) => {
    res.redirect(301, '/lessons');
  });

  app.get('/api/youtube/feed', async (req, res) => {
    const force = req.query.refresh === '1';
    const feed = await loadLiveYouTubeFeed(force);
    if (!feed) {
      res.status(503).json({ error: 'YouTube feed temporarily unavailable' });
      return;
    }
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.json(feed);
  });

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'custom',
    });
    app.use(vite.middlewares);

    app.use('*', async (req, res, next) => {
      try {
        const pathname = req.originalUrl.split('?')[0] || '/';
        const templatePath = path.resolve(__dirname, 'index.html');
        let template = fs.readFileSync(templatePath, 'utf-8');
        template = await vite.transformIndexHtml(req.originalUrl, template);
        const lib = buildSeoLibrary(cachedFeed);
        const seo = resolveRouteSeo(pathname, lib);
        res.status(seo.status).set({ 'Content-Type': 'text/html; charset=utf-8' }).end(injectSeoIntoHtml(template, seo));
      } catch (e) {
        vite.ssrFixStacktrace(e as Error);
        next(e);
      }
    });
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath, { index: false }));
    app.get('*', async (req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (!fs.existsSync(indexFile)) {
        res.status(404).send('Not found');
        return;
      }
      const pathname = req.path || '/';
      const feed = await loadLiveYouTubeFeed(false);
      const lib = buildSeoLibrary(feed);
      const seo = resolveRouteSeo(pathname, lib);
      const template = fs.readFileSync(indexFile, 'utf-8');
      res.status(seo.status).set({ 'Content-Type': 'text/html; charset=utf-8' }).end(injectSeoIntoHtml(template, seo));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${port}`);
  });
}

void startServer();

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  EXCLUDED_VIDEO_IDS,
  type FeedCachePayload,
  type FeedPlaylist,
  type FeedVideo,
} from './youtube-scraper.ts';
import {
  QURAN_UNDER_REVISION,
  QURAN_UNDER_REVISION_LABEL,
  QURAN_UNDER_REVISION_MESSAGE,
} from './src/config/defaults.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const SITE_URL = 'https://mohamedgazia1.ai.studio';
export const SITE_NAME = 'منصة الشيخ محمد حامد جازية';
export const SHEIKH_NAME = 'الشيخ محمد حامد جازية';
export const QURAN_SERIES_ID = 'ser-0exsb5nvxo';
export const DEFAULT_OG_IMAGE = `${SITE_URL}/assets/sheikh-portrait.jpg`;
export const DEFAULT_LOGO_URL = `${SITE_URL}/assets/aistudio/______________9b6a6827.png`;

export type SeoSeriesItem = {
  id: string;
  playlistId: string;
  title: string;
  category: string;
  description: string;
  videos: FeedVideo[];
};

export type SeoLibrarySnapshot = {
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

export type RouteSeoPayload = {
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

export function buildSeoLibrary(liveFeed: FeedCachePayload | null): SeoLibrarySnapshot {
  const base = loadBaseCatalogFromTs();
  const livePlMap = new Map<string, FeedPlaylist>();
  liveFeed?.playlists.forEach((p) => livePlMap.set(p.playlistId, p));

  const seriesById = new Map<string, SeoSeriesItem>();
  const videosById = new Map<
    string,
    SeoLibrarySnapshot['videosById'] extends Map<string, infer V> ? V : never
  >();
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

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function escapeXml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function safeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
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

export function resolveRouteSeo(pathname: string, lib: SeoLibrarySnapshot): RouteSeoPayload {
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

  if (normalized === '/favorites' || normalized === '/saved') {
    return {
      status: 200,
      title: `المحفوظات — ${SITE_NAME}`,
      description: `قائمة المشاهدة لاحقًا والدروس والسلاسل المحفوظة محليًا في متصفحك على ${SITE_NAME}.`,
      canonicalUrl: `${SITE_URL}/favorites`,
      robots: 'noindex, follow',
      ogType: 'website',
      ogImage: DEFAULT_OG_IMAGE,
      noscriptHtml: `<main dir="rtl" lang="ar"><h1>المحفوظات</h1><p>تُحفظ قائمتك محليًا في المتصفح. تصفّح <a href="${SITE_URL}/lessons">دروس وخطب</a> أو <a href="${SITE_URL}/series">السلاسل العلمية</a>.</p></main>`,
    };
  }

  if (normalized === '/shorts') {
    return {
      status: 200,
      title: `المقاطع القصيرة (Shorts) — ${SITE_NAME}`,
      description: `مقاطع قصيرة وتلاوات وفوائد متجددة تلقائيًا من قناة ${SHEIKH_NAME} الرسمية على YouTube.`,
      canonicalUrl: `${SITE_URL}/shorts`,
      robots: 'index, follow',
      ogType: 'website',
      ogImage: DEFAULT_OG_IMAGE,
      noscriptHtml: `<main dir="rtl" lang="ar"><h1>المقاطع القصيرة</h1><p>مقاطع قصيرة متجددة تلقائيًا من قناة ${SHEIKH_NAME} على YouTube.</p></main>`,
    };
  }

  if (normalized === '/tahajjud') {
    return {
      status: 200,
      title: `تلاوات التهجد — ${SITE_NAME}`,
      description: `تسجيلات ليالي التهجد والقيام بصوت ${SHEIKH_NAME} مباشرة من SoundCloud.`,
      canonicalUrl: `${SITE_URL}/tahajjud`,
      robots: 'index, follow',
      ogType: 'website',
      ogImage: DEFAULT_OG_IMAGE,
      noscriptHtml: `<main dir="rtl" lang="ar"><h1>تلاوات التهجد</h1><p>تسجيلات ليالي التهجد والقيام بصوت ${SHEIKH_NAME}.</p></main>`,
    };
  }

  if (normalized === '/adhkar') {
    return {
      status: 200,
      title: `الأذكار والسبحة — ${SITE_NAME}`,
      description:
        'أذكار الصباح والمساء والنوم المأثورة من الإسلام سؤال وجواب وإسلام ويب، مع عدّاد هادئ لكل ذكر وسبحة إلكترونية بسيطة.',
      canonicalUrl: `${SITE_URL}/adhkar`,
      robots: 'index, follow',
      ogType: 'website',
      ogImage: DEFAULT_OG_IMAGE,
      noscriptHtml: `<main dir="rtl" lang="ar"><h1>الأذكار والسبحة</h1><p>أذكار الصباح والمساء والنوم الصحيحة مع عدّاد هادئ لكل ذكر وسبحة إلكترونية بسيطة.</p></main>`,
    };
  }

  if (normalized === '/') {
    const navLinks = [
      ...(QURAN_UNDER_REVISION
        ? []
        : [`<a href="${SITE_URL}/quran">القرآن الكريم (المصحف المرتل)</a>`]),
      `<a href="${SITE_URL}/lessons">دروس وخطب</a>`,
      `<a href="${SITE_URL}/series">السلاسل العلمية</a>`,
    ];
    const recentLinks = Array.from(lib.videosById.values())
      .filter((v) => !QURAN_UNDER_REVISION || v.seriesId !== QURAN_SERIES_ID)
      .sort((a, b) => b.publicationDate.localeCompare(a.publicationDate))
      .slice(0, 12)
      .map((v) => `<li><a href="${SITE_URL}/video/${escapeHtml(v.id)}">${escapeHtml(v.title)}</a></li>`)
      .join('');
    const homeDesc = QURAN_UNDER_REVISION
      ? 'المنصة الرسمية للشيخ محمد حامد جازية: الدروس والخطب والمحاضرات، والسلاسل العلمية المرتبة على منهج القرآن والسنة.'
      : 'المنصة الرسمية للشيخ محمد حامد جازية: تلاوات المصحف المرتل، والدروس والخطب والمحاضرات، والسلاسل العلمية المرتبة على منهج القرآن والسنة.';
    const homeNoscriptP = QURAN_UNDER_REVISION
      ? 'المنصة العلمية الرسمية للشيخ محمد حامد جازية لتنظيم ونشر الدروس والخطب والمحاضرات والسلاسل العلمية.'
      : 'المنصة العلمية الرسمية للشيخ محمد حامد جازية لتنظيم ونشر تلاوات المصحف المرتل والدروس والخطب والمحاضرات والسلاسل العلمية.';
    return {
      status: 200,
      title: `${SITE_NAME} — القرآن والسنة`,
      description: homeDesc,
      canonicalUrl: `${SITE_URL}/`,
      robots: 'index, follow',
      ogType: 'website',
      ogImage: DEFAULT_OG_IMAGE,
      noscriptHtml: `<main dir="rtl" lang="ar"><h1>${SITE_NAME} — القرآن والسنة</h1><p>${homeNoscriptP}</p><nav>${navLinks.join(' | ')}</nav><h2>أحدث المواد</h2><ul>${recentLinks}</ul></main>`,
    };
  }

  if (normalized === '/quran') {
    if (QURAN_UNDER_REVISION) {
      return {
        status: 200,
        title: `القرآن الكريم (${QURAN_UNDER_REVISION_LABEL}) — ${SITE_NAME}`,
        description: QURAN_UNDER_REVISION_MESSAGE,
        canonicalUrl: `${SITE_URL}/quran`,
        robots: 'noindex, follow',
        ogType: 'website',
        ogImage: DEFAULT_OG_IMAGE,
        noscriptHtml: `<main dir="rtl" lang="ar"><h1>القرآن الكريم — ${escapeHtml(QURAN_UNDER_REVISION_LABEL)}</h1><p>${escapeHtml(QURAN_UNDER_REVISION_MESSAGE)}</p><nav><a href="${SITE_URL}/">الرئيسية</a> | <a href="${SITE_URL}/lessons">دروس وخطب</a> | <a href="${SITE_URL}/series">السلاسل العلمية</a> | <a href="${SITE_URL}/adhkar">الأذكار والسبحة</a></nav></main>`,
      };
    }

    return {
      status: 200,
      title: `القرآن الكريم (المصحف المرتل) — ${SITE_NAME}`,
      description: `استمع وحمّل القرآن الكريم كاملًا (114 سورة صوت فقط) بصوت ${SHEIKH_NAME} بجودة نقية مباشرة داخل المنصة بدون إعلانات.`,
      canonicalUrl: `${SITE_URL}/quran`,
      robots: 'index, follow',
      ogType: 'website',
      ogImage: DEFAULT_OG_IMAGE,
      extraJsonLd: {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        '@id': `${SITE_URL}/quran#collection`,
        url: `${SITE_URL}/quran`,
        name: 'القرآن الكريم (المصحف المرتل)',
        description: `تلاوة كاملة للقرآن الكريم (114 سورة صوت فقط) بصوت ${SHEIKH_NAME} للاستماع المباشر والتحميل.`,
        inLanguage: 'ar',
        isPartOf: { '@id': `${SITE_URL}/#website` },
        numberOfItems: 114,
      },
      noscriptHtml: `<main dir="rtl" lang="ar"><h1>القرآن الكريم (المصحف المرتل)</h1><p>استمع وحمّل القرآن الكريم كاملًا (114 سورة صوت فقط) بصوت ${SHEIKH_NAME} مباشرة داخل المنصة.</p></main>`,
    };
  }

  if (normalized === '/lessons') {
    const nonQuran = Array.from(lib.videosById.values())
      .filter((v) => v.seriesId !== QURAN_SERIES_ID)
      .sort((a, b) => b.publicationDate.localeCompare(a.publicationDate));
    // Include ALL non-Quran lessons/sermons in the no-JS/SEO fallback to match the meta description count
    const listHtml = nonQuran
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
      noscriptHtml: `<main dir="rtl" lang="ar"><h1>دروس وخطب</h1><p>جميع الدروس العلمية والمحاضرات وخطب الجمعة لـ ${SHEIKH_NAME} (${nonQuran.length} مادة).</p><ul>${listHtml}</ul></main>`,
    };
  }

  if (normalized === '/series') {
    const visibleSeries = QURAN_UNDER_REVISION
      ? lib.series.filter((s) => s.id !== QURAN_SERIES_ID)
      : lib.series;
    const listHtml = visibleSeries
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
          numberOfItems: visibleSeries.length,
          itemListElement: visibleSeries.map((s, i) => ({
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
    const searchDesc = QURAN_UNDER_REVISION
      ? 'ابحث في الدروس والخطب والمحاضرات والسلاسل العلمية للشيخ محمد حامد جازية.'
      : 'ابحث في تلاوات القرآن الكريم والدروس والخطب والمحاضرات والسلاسل العلمية للشيخ محمد حامد جازية.';
    const searchLinks = QURAN_UNDER_REVISION
      ? `<a href="${SITE_URL}/lessons">دروس وخطب</a> أو <a href="${SITE_URL}/series">السلاسل العلمية</a>`
      : `<a href="${SITE_URL}/quran">القرآن الكريم</a> أو <a href="${SITE_URL}/lessons">دروس وخطب</a> أو <a href="${SITE_URL}/series">السلاسل العلمية</a>`;
    return {
      status: 200,
      title: `البحث في المكتبة — ${SITE_NAME}`,
      description: searchDesc,
      canonicalUrl: `${SITE_URL}/search`,
      robots: 'index, follow',
      ogType: 'website',
      ogImage: DEFAULT_OG_IMAGE,
      noscriptHtml: `<main dir="rtl" lang="ar"><h1>البحث في المكتبة العلمية</h1><p>تصفّح ${searchLinks}.</p></main>`,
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

  if (normalized === '/privacy') {
    return {
      status: 200,
      title: `سياسة الخصوصية — ${SITE_NAME}`,
      description: `توضيح شفاف لما تحفظه ${SITE_NAME} محليًا في متصفحك وما ترسله إلى Firebase والخدمات الخارجية.`,
      canonicalUrl: `${SITE_URL}/privacy`,
      robots: 'index, follow',
      ogType: 'website',
      ogImage: DEFAULT_OG_IMAGE,
      noscriptHtml: `<main dir="rtl" lang="ar"><h1>سياسة الخصوصية</h1><p>توضيح شفاف لما تحفظه ${SITE_NAME} محليًا في المتصفح وما ترسله إلى Firebase والخدمات الخارجية. لا تحتوي المنصة على إعلانات أو تتبّع إعلاني.</p></main>`,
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
    if (sid === QURAN_SERIES_ID && QURAN_UNDER_REVISION) {
      return {
        status: 200,
        title: `القرآن الكريم (${QURAN_UNDER_REVISION_LABEL}) — ${SITE_NAME}`,
        description: QURAN_UNDER_REVISION_MESSAGE,
        canonicalUrl: `${SITE_URL}/quran`,
        robots: 'noindex, follow',
        ogType: 'website',
        ogImage: DEFAULT_OG_IMAGE,
        noscriptHtml: `<main dir="rtl" lang="ar"><h1>القرآن الكريم — ${escapeHtml(QURAN_UNDER_REVISION_LABEL)}</h1><p>${escapeHtml(QURAN_UNDER_REVISION_MESSAGE)}</p></main>`,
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
    if (video.seriesId === QURAN_SERIES_ID && QURAN_UNDER_REVISION) {
      return {
        status: 200,
        title: `القرآن الكريم (${QURAN_UNDER_REVISION_LABEL}) — ${SITE_NAME}`,
        description: QURAN_UNDER_REVISION_MESSAGE,
        canonicalUrl: `${SITE_URL}/quran`,
        robots: 'noindex, follow',
        ogType: 'website',
        ogImage: DEFAULT_OG_IMAGE,
        noscriptHtml: `<main dir="rtl" lang="ar"><h1>القرآن الكريم — ${escapeHtml(QURAN_UNDER_REVISION_LABEL)}</h1><p>${escapeHtml(QURAN_UNDER_REVISION_MESSAGE)}</p></main>`,
      };
    }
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

export function injectSeoIntoHtml(template: string, seo: RouteSeoPayload): string {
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

  if (QURAN_UNDER_REVISION) {
    html = html.replace(
      'الشيخ محمد حامد جازية, محمد جازية, القرآن والسنة, المصحف المرتل, دروس وخطب, خطب الجمعة, سلاسل علمية, محاضرات إسلامية',
      'الشيخ محمد حامد جازية, محمد جازية, القرآن والسنة, دروس وخطب, خطب الجمعة, سلاسل علمية, محاضرات إسلامية',
    );
    html = html.replace(
      'المنصة العلمية الرسمية لتنظيم ونشر تلاوات المصحف المرتل والدروس والخطب والمحاضرات والسلاسل العلمية للشيخ محمد حامد جازية.',
      'المنصة العلمية الرسمية لتنظيم ونشر الدروس والخطب والمحاضرات والسلاسل العلمية للشيخ محمد حامد جازية.',
    );
  }

  if (seo.extraJsonLd) {
    const ldTag = `<script type="application/ld+json">${safeJsonLd(seo.extraJsonLd)}</script>\n  </head>`;
    html = html.replace('</head>', ldTag);
  }

  html = html.replace(/<noscript>[\s\S]*?<\/noscript>/i, `<noscript>${seo.noscriptHtml}</noscript>`);
  return html;
}

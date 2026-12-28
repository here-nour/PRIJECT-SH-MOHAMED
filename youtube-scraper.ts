export const CHANNEL_ID = 'UC4l1GzcG6gxF5mFrCyQ-vaQ';
export const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes live cache
export const FORCE_REFRESH_COOLDOWN_MS = 5 * 60 * 1000; // 5 minutes per IP
export const GLOBAL_FORCE_REFRESH_COOLDOWN_MS = 60 * 1000; // 1 minute global floor
const MAX_TRACKED_IPS = 2000;

export const OFFICIAL_PLAYLIST_IDS = [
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

export const EXCLUDED_VIDEO_IDS = new Set([
  '8cUT9avtEJs', // Unrelated video accidentally placed inside playlist
]);

export type FeedVideo = {
  youtubeVideoId: string;
  title: string;
  publicationDate: string;
};

export type FeedPlaylist = {
  playlistId: string;
  title: string;
  videos: FeedVideo[];
};

export type FeedCachePayload = {
  updatedAt: string;
  channelId: string;
  latestVideos: FeedVideo[];
  playlists: FeedPlaylist[];
};

export type FeedShort = {
  youtubeVideoId: string;
  title: string;
  viewsText: string;
  thumbnailUrl: string;
  publicationDate?: string;
};

export type ShortsCachePayload = {
  updatedAt: string;
  channelId: string;
  shorts: FeedShort[];
};

let cachedFeed: FeedCachePayload | null = null;
let cacheTimestamp = 0;
let cachedShorts: ShortsCachePayload | null = null;
let shortsCacheTimestamp = 0;
let inFlightFeed: Promise<FeedCachePayload | null> | null = null;
let inFlightShorts: Promise<ShortsCachePayload | null> | null = null;
let lastGlobalForceRefresh = 0;
const lastIpForceRefresh = new Map<string, number>();

const MAX_DISCOVERED_PLAYLISTS = 40;
const PLAYLIST_ID_RE = /^[a-zA-Z0-9_-]{10,48}$/;

export function getCachedYouTubeFeed(): FeedCachePayload | null {
  return cachedFeed;
}

export function getCachedYouTubeShorts(): ShortsCachePayload | null {
  return cachedShorts;
}

/**
 * Checks whether a given client IP is allowed to force-bypass the YouTube cache.
 * Enforces both a 5-minute per-IP cooldown and a 60-second global floor so rotating
 * IPs cannot flood YouTube with 17+ requests per hit.
 */
export function checkForceRefreshRateLimit(ip: string): {
  allowed: boolean;
  retryAfterSec: number;
} {
  const now = Date.now();
  const safeIp = (ip || 'unknown').slice(0, 128);

  // Prune stale entries periodically to bound memory usage
  if (lastIpForceRefresh.size > MAX_TRACKED_IPS) {
    for (const [k, ts] of lastIpForceRefresh.entries()) {
      if (now - ts >= FORCE_REFRESH_COOLDOWN_MS) {
        lastIpForceRefresh.delete(k);
      }
    }
    if (lastIpForceRefresh.size > MAX_TRACKED_IPS) {
      lastIpForceRefresh.clear();
    }
  }

  const globalElapsed = now - lastGlobalForceRefresh;
  if (lastGlobalForceRefresh > 0 && globalElapsed < GLOBAL_FORCE_REFRESH_COOLDOWN_MS) {
    return {
      allowed: false,
      retryAfterSec: Math.ceil((GLOBAL_FORCE_REFRESH_COOLDOWN_MS - globalElapsed) / 1000),
    };
  }

  const prevIpTs = lastIpForceRefresh.get(safeIp);
  if (prevIpTs !== undefined) {
    const ipElapsed = now - prevIpTs;
    if (ipElapsed < FORCE_REFRESH_COOLDOWN_MS) {
      return {
        allowed: false,
        retryAfterSec: Math.ceil((FORCE_REFRESH_COOLDOWN_MS - ipElapsed) / 1000),
      };
    }
  }

  lastGlobalForceRefresh = now;
  lastIpForceRefresh.set(safeIp, now);
  return { allowed: true, retryAfterSec: 0 };
}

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

function parseRelativeDate(relText: string): string | null {
  if (!relText || /والسنة|القرآن والسنة/.test(relText)) return null;
  const lowered = relText.toLowerCase();

  // Support English relative timestamps returned occasionally by YouTube
  const enMatch = lowered.match(/(\d+)\s*(second|minute|hour|day|week|month|year)s?\s*ago/);
  if (enMatch) {
    const n = parseInt(enMatch[1], 10);
    const unit = enMatch[2];
    const daysAgo =
      unit === 'second' || unit === 'minute' || unit === 'hour'
        ? 0
        : unit === 'day'
          ? n
          : unit === 'week'
            ? n * 7
            : unit === 'month'
              ? n * 30
              : n * 365;
    return new Date(Date.now() - daysAgo * 86400 * 1000).toISOString().slice(0, 10);
  }
  if (/just now|streamed.*today/.test(lowered)) {
    return new Date().toISOString().slice(0, 10);
  }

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
          publicationDate: parseRelativeDate(rel) ?? '',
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
              if (/(قبل|منذ|خلال|\bago\b)/i.test(txt)) {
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
            publicationDate: parseRelativeDate(rel) ?? '',
          });
        }
      }
    }

    for (const k of Object.keys(obj)) walk(obj[k]);
  }

  walk(data);
  return out;
}

function parsePlaylistsTabHtml(html: string): { playlistId: string; title: string }[] {
  const match = html.match(/var ytInitialData = (\{.+?\});<\/script>/s);
  if (!match) return [];
  let data: unknown;
  try {
    data = JSON.parse(match[1]);
  } catch {
    return [];
  }

  const found = new Map<string, string>();

  function walk(node: unknown) {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      for (const item of node) walk(item);
      return;
    }
    const obj = node as Record<string, unknown>;

    if (obj.lockupViewModel && typeof obj.lockupViewModel === 'object') {
      const lm = obj.lockupViewModel as Record<string, unknown>;
      const cType = String(lm.contentType ?? '');
      const id = typeof lm.contentId === 'string' ? lm.contentId.trim() : '';
      if (cType.includes('PLAYLIST') && PLAYLIST_ID_RE.test(id) && !found.has(id)) {
        const meta = (lm.metadata as Record<string, unknown> | undefined)?.lockupMetadataViewModel as Record<string, unknown> | undefined;
        const title = getTextNode(meta?.title).trim();
        found.set(id, title);
      }
    }

    if (obj.playlistRenderer && typeof obj.playlistRenderer === 'object') {
      const pr = obj.playlistRenderer as Record<string, unknown>;
      const id = typeof pr.playlistId === 'string' ? pr.playlistId.trim() : '';
      if (PLAYLIST_ID_RE.test(id) && !found.has(id)) {
        const title = getTextNode(pr.title).trim();
        found.set(id, title);
      }
    }

    for (const k of Object.keys(obj)) walk(obj[k]);
  }

  walk(data);
  return Array.from(found.entries()).map(([playlistId, title]) => ({ playlistId, title }));
}

function parsePlaylistPageHtml(html: string): { title: string; videos: FeedVideo[] } {
  const match = html.match(/var ytInitialData = (\{.+?\});<\/script>/s);
  if (!match) return { title: '', videos: [] };
  let data: unknown;
  try {
    data = JSON.parse(match[1]);
  } catch {
    return { title: '', videos: [] };
  }

  const meta = (data as Record<string, unknown>)?.metadata as Record<string, unknown> | undefined;
  const plMeta = meta?.playlistMetadataRenderer as Record<string, unknown> | undefined;
  const plTitle = typeof plMeta?.title === 'string' ? plMeta.title.trim() : '';

  const out: FeedVideo[] = [];
  const seen = new Set<string>();

  function walk(node: unknown) {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      for (const item of node) walk(item);
      return;
    }
    const obj = node as Record<string, unknown>;

    if (obj.playlistVideoRenderer && typeof obj.playlistVideoRenderer === 'object') {
      const pv = obj.playlistVideoRenderer as Record<string, unknown>;
      const id = typeof pv.videoId === 'string' ? pv.videoId.trim() : '';
      const title = getTextNode(pv.title).trim();
      if (id && title && /^[a-zA-Z0-9_-]{11}$/.test(id) && !EXCLUDED_VIDEO_IDS.has(id) && !seen.has(id)) {
        seen.add(id);
        out.push({
          youtubeVideoId: id,
          title,
          publicationDate: '',
        });
      }
    }

    if (obj.lockupViewModel && typeof obj.lockupViewModel === 'object') {
      const lm = obj.lockupViewModel as Record<string, unknown>;
      const cType = String(lm.contentType ?? '');
      const id = typeof lm.contentId === 'string' ? lm.contentId.trim() : '';
      if (id && !cType.includes('PLAYLIST') && /^[a-zA-Z0-9_-]{11}$/.test(id) && !EXCLUDED_VIDEO_IDS.has(id) && !seen.has(id)) {
        const metaNode = (lm.metadata as Record<string, unknown> | undefined)?.lockupMetadataViewModel as Record<string, unknown> | undefined;
        const title = getTextNode(metaNode?.title).trim();
        const rows = ((metaNode?.metadata as Record<string, unknown> | undefined)?.contentMetadataViewModel as Record<string, unknown> | undefined)?.metadataRows;
        let rel = '';
        if (Array.isArray(rows)) {
          for (const row of rows) {
            const parts = (row as Record<string, unknown>)?.metadataParts;
            if (!Array.isArray(parts)) continue;
            for (const part of parts) {
              const txt = getTextNode((part as Record<string, unknown>)?.text).trim();
              if (/(قبل|منذ|خلال|\bago\b)/i.test(txt)) {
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
            publicationDate: parseRelativeDate(rel) ?? '',
          });
        }
      }
    }

    for (const k of Object.keys(obj)) walk(obj[k]);
  }

  walk(data);
  return { title: plTitle, videos: out };
}

async function fetchTextWithTimeout(
  url: string,
  timeoutMs = 8000,
  headers?: Record<string, string>,
): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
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

async function fetchLiveYouTubeFeedInternal(): Promise<FeedCachePayload | null> {
  const now = Date.now();
  const browserHeaders = {
    'Accept-Language': 'ar,en;q=0.9',
    Cookie: 'CONSENT=YES+1',
  };

  const channelXmlPromise = fetchTextWithTimeout(
    `https://www.youtube.com/feeds/videos.xml?channel_id=${CHANNEL_ID}`,
  );
  const videosTabHtmlPromise = fetchTextWithTimeout(
    `https://www.youtube.com/channel/${CHANNEL_ID}/videos`,
    10000,
    browserHeaders,
  );
  const playlistsTabHtmlPromise = fetchTextWithTimeout(
    `https://www.youtube.com/channel/${CHANNEL_ID}/playlists`,
    10000,
    browserHeaders,
  );

  const [channelXml, videosTabHtml, playlistsTabHtml] = await Promise.all([
    channelXmlPromise,
    videosTabHtmlPromise,
    playlistsTabHtmlPromise,
  ]);

  // Union hardcoded official playlist IDs with any newly created playlists on the channel
  const playlistTitlesById = new Map<string, string>();
  const allPlaylistIds = new Set<string>(OFFICIAL_PLAYLIST_IDS);
  if (playlistsTabHtml) {
    for (const discovered of parsePlaylistsTabHtml(playlistsTabHtml)) {
      if (allPlaylistIds.size >= MAX_DISCOVERED_PLAYLISTS) break;
      if (PLAYLIST_ID_RE.test(discovered.playlistId)) {
        allPlaylistIds.add(discovered.playlistId);
        if (discovered.title) playlistTitlesById.set(discovered.playlistId, discovered.title);
      }
    }
  }

  const playlistIdList = Array.from(allPlaylistIds);
  const playlistResults = await Promise.all(
    playlistIdList.map((pid) =>
      fetchTextWithTimeout(`https://www.youtube.com/feeds/videos.xml?playlist_id=${pid}`).then(
        (xml) => ({ pid, xml }),
      ),
    ),
  );

  // For any playlist whose RSS hits the 15-item cap (or returns empty), also inspect HTML
  // so episode 16+ of ongoing series is never missed.
  const fullHtmlTargets = playlistResults
    .filter(({ xml }) => {
      if (!xml) return true;
      const count = parseRssEntries(xml, false).length;
      return count === 0 || count >= 15;
    })
    .map(({ pid }) => pid);

  const htmlPlaylistMap = new Map<string, { title: string; videos: FeedVideo[] }>();
  if (fullHtmlTargets.length > 0) {
    const htmlResults = await Promise.all(
      fullHtmlTargets.map((pid) =>
        fetchTextWithTimeout(
          `https://www.youtube.com/playlist?list=${encodeURIComponent(pid)}`,
          10000,
          browserHeaders,
        ).then((html) => ({ pid, html })),
      ),
    );
    for (const { pid, html } of htmlResults) {
      if (!html) continue;
      htmlPlaylistMap.set(pid, parsePlaylistPageHtml(html));
    }
  }

  const rssVideos = channelXml ? parseRssEntries(channelXml, true) : [];
  const htmlVideos = videosTabHtml ? parseVideosTabHtml(videosTabHtml) : [];

  // Merge RSS (exact ISO publicationDate priority) + /videos HTML (never buried under Shorts)
  const latestMap = new Map<string, FeedVideo>();
  for (const v of htmlVideos) latestMap.set(v.youtubeVideoId, v);
  for (const v of rssVideos) latestMap.set(v.youtubeVideoId, v);
  const latestVideos = Array.from(latestMap.values());

  const playlists: FeedPlaylist[] = [];
  for (const { pid, xml } of playlistResults) {
    const rssTitleMatch = xml ? xml.match(/<title>([\s\S]*?)<\/title>/) : null;
    const rssTitle = rssTitleMatch ? decodeXmlEntities(rssTitleMatch[1]) : '';
    const rssItems = xml ? parseRssEntries(xml, false) : [];
    const htmlPl = htmlPlaylistMap.get(pid);
    const title = playlistTitlesById.get(pid) || htmlPl?.title || rssTitle;

    // Union HTML episodes (preserves full playlist order beyond 15) + RSS (exact dates)
    const byId = new Map<string, FeedVideo>();
    if (htmlPl) {
      for (const hv of htmlPl.videos) byId.set(hv.youtubeVideoId, hv);
    }
    for (const rv of rssItems) {
      const prev = byId.get(rv.youtubeVideoId);
      if (prev) {
        byId.set(rv.youtubeVideoId, {
          youtubeVideoId: rv.youtubeVideoId,
          title: rv.title || prev.title,
          publicationDate: rv.publicationDate || prev.publicationDate,
        });
      } else {
        byId.set(rv.youtubeVideoId, rv);
      }
    }

    const videos = Array.from(byId.values());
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

export async function loadLiveYouTubeFeed(forceRefresh = false): Promise<FeedCachePayload | null> {
  const now = Date.now();
  if (!forceRefresh && cachedFeed && now - cacheTimestamp < CACHE_TTL_MS) {
    return cachedFeed;
  }
  if (inFlightFeed) {
    return inFlightFeed;
  }
  inFlightFeed = fetchLiveYouTubeFeedInternal().finally(() => {
    inFlightFeed = null;
  });
  return inFlightFeed;
}

type ShortsPageParseResult = {
  shorts: FeedShort[];
  continuationToken: string | null;
};

function parseShortsFromNode(root: unknown, seen: Set<string>): ShortsPageParseResult {
  const out: FeedShort[] = [];
  let continuationToken: string | null = null;

  function cleanShortTitle(raw: string): string {
    return raw
      .replace(/,\s*[\d.,\s]+(ألف|مليون|مشاهدة|views?)[\s\S]*$/i, '')
      .replace(/\s*-\s*تشغيل فيديو Shorts\s*$/i, '')
      .replace(/\s*-\s*play Short\s*$/i, '')
      .trim();
  }

  function extractViewsFromA11y(raw: string): string {
    const m = raw.match(/,\s*([^,–-]*?(?:مشاهدة|views?))/i);
    return m ? m[1].trim() : '';
  }

  function walk(node: unknown) {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      for (const item of node) walk(item);
      return;
    }
    const obj = node as Record<string, unknown>;

    if (obj.shortsLockupViewModel && typeof obj.shortsLockupViewModel === 'object') {
      const vm = obj.shortsLockupViewModel as Record<string, unknown>;
      const onTap = vm.onTap as Record<string, unknown> | undefined;
      const ic = onTap?.innertubeCommand as Record<string, unknown> | undefined;
      const reel = ic?.reelWatchEndpoint as Record<string, unknown> | undefined;
      let id = typeof reel?.videoId === 'string' ? reel.videoId : '';
      if (!id && typeof vm.entityId === 'string') {
        const em = vm.entityId.match(/([a-zA-Z0-9_-]{11})$/);
        if (em) id = em[1];
      }

      if (id && /^[a-zA-Z0-9_-]{11}$/.test(id) && !EXCLUDED_VIDEO_IDS.has(id) && !seen.has(id)) {
        const overlay = vm.overlayMetadata as Record<string, unknown> | undefined;
        const primary = getTextNode(overlay?.primaryText).trim();
        const secondary = getTextNode(overlay?.secondaryText).trim();
        const a11y = typeof vm.accessibilityText === 'string' ? vm.accessibilityText : '';
        const title = primary || cleanShortTitle(a11y);
        const viewsText = secondary || extractViewsFromA11y(a11y);

        const thumbNode = (reel?.thumbnail as Record<string, unknown> | undefined)?.thumbnails;
        let thumbUrl = `https://i.ytimg.com/vi/${id}/frame0.jpg`;
        if (Array.isArray(thumbNode) && thumbNode.length > 0) {
          const last = thumbNode[thumbNode.length - 1] as Record<string, unknown>;
          if (typeof last?.url === 'string' && last.url.startsWith('https://')) {
            thumbUrl = last.url;
          }
        }

        if (title) {
          seen.add(id);
          out.push({
            youtubeVideoId: id,
            title,
            viewsText,
            thumbnailUrl: thumbUrl,
          });
        }
      }
    }

    if (obj.continuationItemRenderer && typeof obj.continuationItemRenderer === 'object') {
      const ci = obj.continuationItemRenderer as Record<string, unknown>;
      const ep = ci.continuationEndpoint as Record<string, unknown> | undefined;
      const cc = ep?.continuationCommand as Record<string, unknown> | undefined;
      const tok = typeof cc?.token === 'string' ? cc.token : '';
      if (tok) continuationToken = tok;
    }

    for (const k of Object.keys(obj)) walk(obj[k]);
  }

  walk(root);
  return { shorts: out, continuationToken };
}

function parseShortsGridFromHtml(html: string): {
  shorts: FeedShort[];
  continuationToken: string | null;
  apiKey: string | null;
  clientVersion: string;
  visitorData: string | null;
} {
  const apiKey = html.match(/"INNERTUBE_API_KEY":"([^"]+)"/)?.[1] ?? null;
  const clientVersion = html.match(/"INNERTUBE_CLIENT_VERSION":"([^"]+)"/)?.[1] ?? '2.20261222.00.00';
  const visitorData = html.match(/"visitorData":"([^"]+)"/)?.[1] ?? null;

  const match = html.match(/var ytInitialData = (\{.+?\});<\/script>/s);
  if (!match) {
    return { shorts: [], continuationToken: null, apiKey, clientVersion, visitorData };
  }
  let data: unknown;
  try {
    data = JSON.parse(match[1]);
  } catch {
    return { shorts: [], continuationToken: null, apiKey, clientVersion, visitorData };
  }

  // Scope initial parse to the selected Shorts tab richGridRenderer so we grab the right continuation token
  let scope: unknown = data;
  try {
    const tabs = ((data as Record<string, unknown>)?.contents as Record<string, unknown>)?.twoColumnBrowseResultsRenderer as Record<string, unknown> | undefined;
    const tabList = tabs?.tabs;
    if (Array.isArray(tabList)) {
      const selectedTab = tabList.find((t) => (t as Record<string, unknown>)?.tabRenderer && ((t as Record<string, unknown>).tabRenderer as Record<string, unknown>)?.selected);
      const grid = (((selectedTab as Record<string, unknown> | undefined)?.tabRenderer as Record<string, unknown> | undefined)?.content as Record<string, unknown> | undefined)?.richGridRenderer as Record<string, unknown> | undefined;
      if (Array.isArray(grid?.contents)) {
        scope = grid.contents;
      }
    }
  } catch {
    scope = data;
  }

  const seen = new Set<string>();
  const parsed = parseShortsFromNode(scope, seen);
  return {
    shorts: parsed.shorts,
    continuationToken: parsed.continuationToken,
    apiKey,
    clientVersion,
    visitorData,
  };
}

async function fetchShortsContinuationPage(
  apiKey: string,
  clientVersion: string,
  visitorData: string | null,
  token: string,
): Promise<unknown | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const res = await fetch(
      `https://www.youtube.com/youtubei/v1/browse?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          'Accept-Language': 'ar,en;q=0.9',
          Cookie: 'CONSENT=YES+1',
          'Content-Type': 'application/json',
          'X-Youtube-Client-Name': '1',
          'X-Youtube-Client-Version': clientVersion,
          ...(visitorData ? { 'X-Goog-Visitor-Id': visitorData } : {}),
        },
        body: JSON.stringify({
          context: {
            client: {
              clientName: 'WEB',
              clientVersion,
              hl: 'ar',
              ...(visitorData ? { visitorData } : {}),
            },
          },
          continuation: token,
        }),
      },
    );
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function parseRssShorts(xml: string): FeedShort[] {
  const entries = xml.split('<entry>').slice(1);
  const results: FeedShort[] = [];
  for (const entry of entries) {
    const linkMatch = entry.match(/<link rel="alternate" href="([^"]+)"/);
    const link = linkMatch ? linkMatch[1] : '';
    if (!link.includes('/shorts/')) continue;
    const idMatch = entry.match(/<yt:videoId>([^<]+)<\/yt:videoId>/);
    const titleMatch = entry.match(/<title>([\s\S]*?)<\/title>/);
    const pubMatch = entry.match(/<published>([^<]+)<\/published>/);
    const id = idMatch ? idMatch[1].trim() : '';
    const title = titleMatch ? decodeXmlEntities(titleMatch[1]) : '';
    if (!id || !title || !/^[a-zA-Z0-9_-]{11}$/.test(id) || EXCLUDED_VIDEO_IDS.has(id)) continue;
    results.push({
      youtubeVideoId: id,
      title,
      viewsText: '',
      thumbnailUrl: `https://i.ytimg.com/vi/${id}/frame0.jpg`,
      publicationDate: pubMatch ? pubMatch[1].slice(0, 10) : undefined,
    });
  }
  return results;
}

async function fetchLiveYouTubeShortsInternal(): Promise<ShortsCachePayload | null> {
  const now = Date.now();
  const [shortsHtml, channelXml] = await Promise.all([
    fetchTextWithTimeout(`https://www.youtube.com/channel/${CHANNEL_ID}/shorts`, 10000, {
      'Accept-Language': 'ar,en;q=0.9',
      Cookie: 'CONSENT=YES+1',
    }),
    fetchTextWithTimeout(`https://www.youtube.com/feeds/videos.xml?channel_id=${CHANNEL_ID}`),
  ]);

  const htmlShorts: FeedShort[] = [];
  if (shortsHtml) {
    const initial = parseShortsGridFromHtml(shortsHtml);
    const seen = new Set<string>();
    for (const s of initial.shorts) {
      if (!seen.has(s.youtubeVideoId)) {
        seen.add(s.youtubeVideoId);
        htmlShorts.push(s);
      }
    }

    let token = initial.continuationToken;
    let pages = 1;
    const MAX_PAGES = 25;
    while (token && initial.apiKey && pages < MAX_PAGES) {
      pages += 1;
      const json = await fetchShortsContinuationPage(
        initial.apiKey,
        initial.clientVersion,
        initial.visitorData,
        token,
      );
      if (!json) break;
      const before = seen.size;
      const next = parseShortsFromNode(json, seen);
      htmlShorts.push(...next.shorts);
      if (!next.continuationToken || seen.size === before) break;
      token = next.continuationToken;
    }
  }

  const rssShorts = channelXml ? parseRssShorts(channelXml) : [];

  // Put RSS Shorts first so freshly published Shorts show up immediately, then enrich with HTML metadata (views/thumb)
  const merged = new Map<string, FeedShort>();
  for (const s of rssShorts) merged.set(s.youtubeVideoId, s);
  for (const s of htmlShorts) {
    const existing = merged.get(s.youtubeVideoId);
    if (existing) {
      merged.set(s.youtubeVideoId, {
        ...s,
        publicationDate: existing.publicationDate,
      });
    } else {
      merged.set(s.youtubeVideoId, s);
    }
  }

  const shorts = Array.from(merged.values());
  if (shorts.length === 0) {
    return cachedShorts;
  }

  cachedShorts = {
    updatedAt: new Date().toISOString(),
    channelId: CHANNEL_ID,
    shorts,
  };
  shortsCacheTimestamp = now;
  return cachedShorts;
}

export async function loadLiveYouTubeShorts(forceRefresh = false): Promise<ShortsCachePayload | null> {
  const now = Date.now();
  if (!forceRefresh && cachedShorts && now - shortsCacheTimestamp < CACHE_TTL_MS) {
    return cachedShorts;
  }
  if (inFlightShorts) {
    return inFlightShorts;
  }
  inFlightShorts = fetchLiveYouTubeShortsInternal().finally(() => {
    inFlightShorts = null;
  });
  return inFlightShorts;
}

export const SOUNDCLOUD_PROFILE_URL = 'https://soundcloud.com/quranandsunnah_channel';
export const SOUNDCLOUD_USER_ID = '1671694454';
export const SC_CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes live cache
const SC_FORCE_COOLDOWN_MS = 5 * 60 * 1000; // 5 minutes per IP
const SC_GLOBAL_COOLDOWN_MS = 60 * 1000; // 1 minute global floor
const MAX_TRACKED_IPS = 2000;

export type TahajjudTrack = {
  id: number;
  title: string;
  nightNumber: number | null;
  hijriYear: string | null;
  durationSeconds: number;
  createdAt: string;
  permalinkUrl: string;
  artworkUrl: string | null;
  playbackCount: number;
  likesCount: number;
};

export type TahajjudCachePayload = {
  updatedAt: string;
  profileUrl: string;
  tracks: TahajjudTrack[];
};

let cachedClientId: string | null = null;
let cachedTahajjud: TahajjudCachePayload | null = null;
let cacheTimestamp = 0;
let inFlightTahajjud: Promise<TahajjudCachePayload | null> | null = null;
let lastGlobalForceRefresh = 0;
const lastIpForceRefresh = new Map<string, number>();

const SC_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  Accept: 'application/json, text/html;q=0.9',
};

export function checkSoundCloudRefreshLimit(ip: string): {
  allowed: boolean;
  retryAfterSec: number;
} {
  const now = Date.now();
  const safeIp = (ip || 'unknown').slice(0, 128);

  if (lastIpForceRefresh.size > MAX_TRACKED_IPS) {
    for (const [k, ts] of lastIpForceRefresh.entries()) {
      if (now - ts >= SC_FORCE_COOLDOWN_MS) lastIpForceRefresh.delete(k);
    }
    if (lastIpForceRefresh.size > MAX_TRACKED_IPS) lastIpForceRefresh.clear();
  }

  const globalElapsed = now - lastGlobalForceRefresh;
  if (lastGlobalForceRefresh > 0 && globalElapsed < SC_GLOBAL_COOLDOWN_MS) {
    return {
      allowed: false,
      retryAfterSec: Math.ceil((SC_GLOBAL_COOLDOWN_MS - globalElapsed) / 1000),
    };
  }

  const prev = lastIpForceRefresh.get(safeIp);
  if (prev !== undefined) {
    const elapsed = now - prev;
    if (elapsed < SC_FORCE_COOLDOWN_MS) {
      return {
        allowed: false,
        retryAfterSec: Math.ceil((SC_FORCE_COOLDOWN_MS - elapsed) / 1000),
      };
    }
  }

  lastGlobalForceRefresh = now;
  lastIpForceRefresh.set(safeIp, now);
  return { allowed: true, retryAfterSec: 0 };
}

async function fetchWithTimeout(url: string, timeoutMs = 9000): Promise<Response | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal, headers: SC_HEADERS });
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function discoverClientId(force = false): Promise<string | null> {
  if (!force && cachedClientId) return cachedClientId;

  const pageRes = await fetchWithTimeout(SOUNDCLOUD_PROFILE_URL, 10000);
  if (!pageRes || !pageRes.ok) return null;
  const html = await pageRes.text();

  const matches = Array.from(
    html.matchAll(/src="(https:\/\/a-v2\.sndcdn\.com\/assets\/[^"]+\.js)"/g),
  ).map((m) => m[1]);

  // Check newest/last bundles first — SoundCloud places client_id near the tail
  const candidates = matches.slice(-6).reverse();
  for (const scriptUrl of candidates) {
    const jsRes = await fetchWithTimeout(scriptUrl, 8000);
    if (!jsRes || !jsRes.ok) continue;
    const js = await jsRes.text();
    const idMatch = js.match(/client_id:"([a-zA-Z0-9]{32})"/);
    if (idMatch) {
      cachedClientId = idMatch[1];
      return cachedClientId;
    }
  }
  return null;
}

function normalizeDigits(input: string): string {
  return input.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
}

function extractNightNumber(title: string): number | null {
  const normalized = normalizeDigits(title);
  const m = normalized.match(/(?:ليلة|الليلة)\s*(\d{1,2})/);
  if (m) {
    const n = parseInt(m[1], 10);
    if (Number.isFinite(n) && n >= 1 && n <= 30) return n;
  }
  return null;
}

function extractHijriYear(title: string): string | null {
  const normalized = normalizeDigits(title);
  const m = normalized.match(/(14\d{2})/);
  return m ? m[1] : null;
}

function upgradeArtwork(url: unknown): string | null {
  if (typeof url !== 'string' || !url.startsWith('https://')) return null;
  return url.replace('-large.', '-t500x500.');
}

function isTahajjudTitle(title: string): boolean {
  const cleaned = title.replace(/[\u064B-\u0652]/g, '');
  return /تهجد|التهجد/.test(cleaned);
}

interface RawScTrack {
  id?: unknown;
  title?: unknown;
  duration?: unknown;
  created_at?: unknown;
  permalink_url?: unknown;
  artwork_url?: unknown;
  playback_count?: unknown;
  likes_count?: unknown;
  user?: { avatar_url?: unknown };
  streamable?: unknown;
  policy?: unknown;
}

async function fetchTracksWithClientId(clientId: string): Promise<{ status: number; items: RawScTrack[] }> {
  const collected: RawScTrack[] = [];
  let nextUrl: string | null =
    `https://api-v2.soundcloud.com/users/${SOUNDCLOUD_USER_ID}/tracks?client_id=${encodeURIComponent(clientId)}&limit=100`;
  let pages = 0;

  while (nextUrl && pages < 3) {
    const res = await fetchWithTimeout(nextUrl, 10000);
    if (!res) return { status: 0, items: collected };
    if (!res.ok) return { status: res.status, items: collected };
    const data = (await res.json()) as { collection?: RawScTrack[]; next_href?: string | null };
    if (Array.isArray(data.collection)) {
      collected.push(...data.collection);
    }
    if (data.next_href && data.next_href.startsWith('https://api-v2.soundcloud.com/')) {
      nextUrl = data.next_href.includes('client_id=')
        ? data.next_href
        : `${data.next_href}&client_id=${encodeURIComponent(clientId)}`;
    } else {
      nextUrl = null;
    }
    pages += 1;
  }

  return { status: 200, items: collected };
}

async function fetchLiveTahajjudTracksInternal(): Promise<TahajjudCachePayload | null> {
  const now = Date.now();
  let clientId = await discoverClientId(false);
  if (!clientId) return cachedTahajjud;

  let result = await fetchTracksWithClientId(clientId);
  if (result.status === 401 || result.status === 403) {
    clientId = await discoverClientId(true);
    if (clientId) {
      result = await fetchTracksWithClientId(clientId);
    }
  }

  if (result.status !== 200 || result.items.length === 0) {
    return cachedTahajjud;
  }

  const tracks: TahajjudTrack[] = [];
  for (const item of result.items) {
    const id = Number(item.id);
    const title = typeof item.title === 'string' ? item.title.trim() : '';
    const permalinkUrl = typeof item.permalink_url === 'string' ? item.permalink_url.trim() : '';
    if (!Number.isFinite(id) || id <= 0 || !title || !permalinkUrl.startsWith('https://soundcloud.com/')) {
      continue;
    }
    if (item.policy === 'BLOCK') continue;
    if (!isTahajjudTitle(title)) continue;

    const durationMs = typeof item.duration === 'number' && Number.isFinite(item.duration) ? item.duration : 0;
    tracks.push({
      id,
      title,
      nightNumber: extractNightNumber(title),
      hijriYear: extractHijriYear(title),
      durationSeconds: Math.max(0, Math.round(durationMs / 1000)),
      createdAt: typeof item.created_at === 'string' ? item.created_at : new Date().toISOString(),
      permalinkUrl,
      artworkUrl: upgradeArtwork(item.artwork_url) ?? upgradeArtwork(item.user?.avatar_url),
      playbackCount: typeof item.playback_count === 'number' ? item.playback_count : 0,
      likesCount: typeof item.likes_count === 'number' ? item.likes_count : 0,
    });
  }

  // Sort newest Hijri year first, then newest upload / night
  tracks.sort((a, b) => {
    const yDiff = Number(b.hijriYear ?? 0) - Number(a.hijriYear ?? 0);
    if (yDiff !== 0) return yDiff;
    const tDiff = new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    if (tDiff !== 0) return tDiff;
    return (b.nightNumber ?? -1) - (a.nightNumber ?? -1);
  });

  cachedTahajjud = {
    updatedAt: new Date().toISOString(),
    profileUrl: SOUNDCLOUD_PROFILE_URL,
    tracks,
  };
  cacheTimestamp = now;
  return cachedTahajjud;
}

export async function loadLiveTahajjudTracks(
  forceRefresh = false,
): Promise<TahajjudCachePayload | null> {
  const now = Date.now();
  if (!forceRefresh && cachedTahajjud && now - cacheTimestamp < SC_CACHE_TTL_MS) {
    return cachedTahajjud;
  }
  if (inFlightTahajjud) {
    return inFlightTahajjud;
  }
  inFlightTahajjud = fetchLiveTahajjudTracksInternal().finally(() => {
    inFlightTahajjud = null;
  });
  return inFlightTahajjud;
}

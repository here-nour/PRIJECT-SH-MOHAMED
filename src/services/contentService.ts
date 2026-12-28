import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
} from 'firebase/firestore';
import { DEFAULT_SITE_SETTINGS } from '../config/defaults';
import {
  OFFICIAL_LATEST_STANDALONE_VIDEOS,
  OFFICIAL_YOUTUBE_CATALOG,
} from '../data/officialYouTubeCatalog';
import {
  BLUEPRINT_LIMITS,
  type AdminRecord,
  type SeriesInput,
  type SeriesRecord,
  type SiteSettings,
  type VideoCategory,
  type VideoInput,
  type VideoRecord,
} from '../types/content';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { buildSearchTokens, createDocumentId, createSlug } from '../lib/text';

function toDate(value: unknown): Date | null {
  if (value instanceof Timestamp) return value.toDate();
  if (value instanceof Date) return value;
  return null;
}

function mapVideo(id: string, data: DocumentData): VideoRecord {
  return {
    id,
    title: String(data.title ?? ''),
    slug: String(data.slug ?? id),
    description: String(data.description ?? ''),
    keywords: String(data.keywords ?? ''),
    youtubeUrl: String(data.youtubeUrl ?? ''),
    youtubeVideoId: String(data.youtubeVideoId ?? ''),
    thumbnailUrl: String(data.thumbnailUrl ?? ''),
    category: (['lesson', 'lecture', 'sermon'].includes(data.category)
      ? data.category
      : 'lesson') as VideoCategory,
    seriesId: String(data.seriesId ?? ''),
    episodeOrder: typeof data.episodeOrder === 'number' ? data.episodeOrder : 0,
    publicationDate: String(data.publicationDate ?? ''),
    status: data.status === 'draft' ? 'draft' : 'published',
    featured: Boolean(data.featured),
    searchTokens: Array.isArray(data.searchTokens) ? data.searchTokens.map(String) : [],
    authorId: String(data.authorId ?? ''),
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

function mapSeries(id: string, data: DocumentData): SeriesRecord {
  return {
    id,
    title: String(data.title ?? ''),
    slug: String(data.slug ?? id),
    description: String(data.description ?? ''),
    coverUrl: String(data.coverUrl ?? ''),
    category: (['lesson', 'lecture', 'sermon', 'series'].includes(data.category)
      ? data.category
      : 'series') as SeriesRecord['category'],
    status: data.status === 'draft' ? 'draft' : 'published',
    featured: Boolean(data.featured),
    order: typeof data.order === 'number' ? data.order : 0,
    authorId: String(data.authorId ?? ''),
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

function mapSettings(data: DocumentData): SiteSettings {
  return {
    siteName: String(data.siteName || DEFAULT_SITE_SETTINGS.siteName),
    brandTagline: String(data.brandTagline ?? DEFAULT_SITE_SETTINGS.brandTagline),
    sheikhName: String(data.sheikhName || DEFAULT_SITE_SETTINGS.sheikhName),
    heroSubtitle: String(data.heroSubtitle ?? DEFAULT_SITE_SETTINGS.heroSubtitle),
    platformIntroTitle: String(data.platformIntroTitle ?? DEFAULT_SITE_SETTINGS.platformIntroTitle),
    platformIntroBody: String(data.platformIntroBody ?? DEFAULT_SITE_SETTINGS.platformIntroBody),
    biographyText: String(data.biographyText ?? ''),
    featuredVideoId: String(data.featuredVideoId ?? ''),
    facebookUrl: String(data.facebookUrl ?? DEFAULT_SITE_SETTINGS.facebookUrl),
    instagramUrl: (() => {
      const raw = String(data.instagramUrl ?? '').trim();
      if (!raw) return DEFAULT_SITE_SETTINGS.instagramUrl;
      if (/^https?:\/\/(www\.)?instagram\.com\/mohamedgazi\/?$/i.test(raw)) {
        return DEFAULT_SITE_SETTINGS.instagramUrl;
      }
      return raw;
    })(),
    telegramUrl: String(data.telegramUrl ?? DEFAULT_SITE_SETTINGS.telegramUrl),
    whatsappUrl: String(data.whatsappUrl ?? DEFAULT_SITE_SETTINGS.whatsappUrl),
    youtubeUrl: String(data.youtubeUrl ?? DEFAULT_SITE_SETTINGS.youtubeUrl),
    tiktokUrl: String(data.tiktokUrl ?? DEFAULT_SITE_SETTINGS.tiktokUrl),
    footerNote: String(data.footerNote ?? DEFAULT_SITE_SETTINGS.footerNote),
    updatedBy: data.updatedBy ? String(data.updatedBy) : undefined,
    updatedAt: toDate(data.updatedAt),
  };
}

function clampStr(value: string, max: number): string {
  return value.trim().slice(0, max);
}

function sanitizeOptionalUrl(value: string, max: number): string {
  const trimmed = clampStr(value, max);
  if (!trimmed) return '';
  return /^https?:\/\/.+/i.test(trimmed) ? trimmed : '';
}

function sanitizeOrder(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(BLUEPRINT_LIMITS.ORDER_MAX, Math.round(value)));
}

function sortVideosDesc(list: VideoRecord[]): VideoRecord[] {
  return [...list].sort((a, b) => {
    const dateCmp = b.publicationDate.localeCompare(a.publicationDate);
    if (dateCmp !== 0) return dateCmp;
    return (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0);
  });
}

function sortSeriesAsc(list: SeriesRecord[]): SeriesRecord[] {
  return [...list].sort((a, b) => {
    if (a.order !== b.order) return a.order - b.order;
    return (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0);
  });
}

// ---------------------------------------------------------------------------
// Public Reads (strictly filtered to status == 'published' to satisfy rules)
// ---------------------------------------------------------------------------

export async function fetchPublishedVideos(maxItems = 400): Promise<VideoRecord[]> {
  const path = 'videos';
  try {
    const q = query(
      collection(db, path),
      where('status', '==', 'published'),
      limit(Math.min(maxItems, 500)),
    );
    const snap = await getDocs(q);
    return sortVideosDesc(snap.docs.map((d) => mapVideo(d.id, d.data())));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchPublishedVideoById(videoId: string): Promise<VideoRecord | null> {
  const path = `videos/${videoId}`;
  try {
    const snap = await getDoc(doc(db, 'videos', videoId));
    if (!snap.exists()) return null;
    const video = mapVideo(snap.id, snap.data());
    return video.status === 'published' ? video : null;
  } catch (error) {
    // Expected permission-denied when visitor attempts to view a draft ID
    if (error instanceof Error && error.message.toLowerCase().includes('permission')) {
      return null;
    }
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchPublishedVideosBySeries(seriesId: string): Promise<VideoRecord[]> {
  const path = 'videos';
  try {
    const q = query(
      collection(db, path),
      where('status', '==', 'published'),
      where('seriesId', '==', seriesId),
      limit(200),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapVideo(d.id, d.data()))
      .sort((a, b) => a.episodeOrder - b.episodeOrder || a.publicationDate.localeCompare(b.publicationDate));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchPublishedSeries(maxItems = 100): Promise<SeriesRecord[]> {
  const path = 'series';
  try {
    const q = query(
      collection(db, path),
      where('status', '==', 'published'),
      limit(Math.min(maxItems, 200)),
    );
    const snap = await getDocs(q);
    return sortSeriesAsc(snap.docs.map((d) => mapSeries(d.id, d.data())));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchPublishedSeriesById(seriesId: string): Promise<SeriesRecord | null> {
  const path = `series/${seriesId}`;
  try {
    const snap = await getDoc(doc(db, 'series', seriesId));
    if (!snap.exists()) return null;
    const series = mapSeries(snap.id, snap.data());
    return series.status === 'published' ? series : null;
  } catch (error) {
    if (error instanceof Error && error.message.toLowerCase().includes('permission')) {
      return null;
    }
    handleFirestoreError(error, OperationType.GET, path);
  }
}

interface LiveYouTubeFeedResponse {
  updatedAt: string;
  latestVideos: { youtubeVideoId: string; title: string; publicationDate: string }[];
  playlists: {
    playlistId: string;
    title: string;
    videos: { youtubeVideoId: string; title: string; publicationDate: string }[];
  }[];
}

const LIVE_FEED_STORAGE_KEY = 'yt_live_feed_v1';
const CLIENT_FEED_TTL_MS = 5 * 60 * 1000;

let liveFeedMemoryCache: { data: LiveYouTubeFeedResponse; fetchedAt: number } | null = null;
let liveFeedInFlight: Promise<{ data: LiveYouTubeFeedResponse | null; refreshLimited: boolean }> | null = null;

function readStoredLiveFeed(): LiveYouTubeFeedResponse | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(LIVE_FEED_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LiveYouTubeFeedResponse;
    if (!parsed || typeof parsed.updatedAt !== 'string' || !Array.isArray(parsed.playlists)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeStoredLiveFeed(data: LiveYouTubeFeedResponse): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LIVE_FEED_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage quota or private mode restrictions
  }
}

function autoClassifyCategory(title: string): VideoCategory {
  const t = title.toLowerCase();
  if (/(خطب|خطبة|الجمعة|منبر|منبرية)/.test(t)) return 'sermon';
  if (/(محاضرة|دورة|لقاء|فضفضة|ندوة)/.test(t)) return 'lecture';
  return 'lesson';
}

function autoClassifySeriesCategory(title: string): SeriesRecord['category'] {
  const t = title.toLowerCase();
  if (/(خطب|خطبة|منبر)/.test(t)) return 'sermon';
  if (/(محاضرة|دورة|ندوة)/.test(t)) return 'lecture';
  if (/(سلسلة|برنامج|السيرة|تأملات)/.test(t)) return 'series';
  return 'lesson';
}

async function fetchLiveYouTubeFeedClient(
  forceRefresh = false,
): Promise<{ data: LiveYouTubeFeedResponse | null; refreshLimited: boolean }> {
  if (
    !forceRefresh &&
    liveFeedMemoryCache &&
    Date.now() - liveFeedMemoryCache.fetchedAt < CLIENT_FEED_TTL_MS
  ) {
    return { data: liveFeedMemoryCache.data, refreshLimited: false };
  }

  if (!forceRefresh && liveFeedInFlight) {
    return liveFeedInFlight;
  }

  const run = async (): Promise<{ data: LiveYouTubeFeedResponse | null; refreshLimited: boolean }> => {
    try {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 18000);
      try {
        const res = await fetch(`/api/youtube/feed${forceRefresh ? '?refresh=1' : ''}`, {
          signal: controller.signal,
        });
        const refreshLimited = forceRefresh && res.headers.get('X-Refresh-Limited') === '1';
        if (!res.ok) {
          const fallback = liveFeedMemoryCache?.data ?? readStoredLiveFeed();
          return { data: fallback, refreshLimited };
        }
        const data = (await res.json()) as LiveYouTubeFeedResponse;
        liveFeedMemoryCache = { data, fetchedAt: Date.now() };
        writeStoredLiveFeed(data);
        return { data, refreshLimited };
      } finally {
        window.clearTimeout(timer);
      }
    } catch {
      const fallback = liveFeedMemoryCache?.data ?? readStoredLiveFeed();
      return { data: fallback, refreshLimited: false };
    }
  };

  if (forceRefresh) {
    return run();
  }

  liveFeedInFlight = run().finally(() => {
    liveFeedInFlight = null;
  });
  return liveFeedInFlight;
}

function normalizeIsoDateOrFallback(raw: string, fallback = '2025-01-01'): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : fallback;
}

function buildBaselineFromYouTube(
  liveFeed: LiveYouTubeFeedResponse | null,
): { videos: VideoRecord[]; series: SeriesRecord[] } {
  const livePlaylistMap = new Map<string, LiveYouTubeFeedResponse['playlists'][number]>();
  liveFeed?.playlists.forEach((pl) => livePlaylistMap.set(pl.playlistId, pl));

  const officialPlaylistIds = new Set<string>(OFFICIAL_YOUTUBE_CATALOG.map((item) => item.playlistId));

  const seriesList: SeriesRecord[] = OFFICIAL_YOUTUBE_CATALOG.map((item, idx) => ({
    id: item.id,
    title: item.title,
    slug: createSlug(item.title),
    description: item.description,
    coverUrl: '',
    category: item.seriesCategory,
    status: 'published',
    featured: idx < 3,
    order: idx + 1,
    authorId: 'youtube-official',
    createdAt: null,
    updatedAt: null,
  }));

  const seenVideoIds = new Set<string>();
  const videos: VideoRecord[] = [];

  OFFICIAL_YOUTUBE_CATALOG.forEach((item, sIdx) => {
    const livePl = livePlaylistMap.get(item.playlistId);
    // Always UNION full baseline catalog + live feed (RSS + HTML) so no older episodes drop
    // while newly uploaded episodes beyond the catalog snapshot append automatically.
    const mergedList = [...item.videos];
    const indexByYtId = new Map<string, number>();
    mergedList.forEach((mv, idx) => indexByYtId.set(mv.youtubeVideoId, idx));
    if (livePl) {
      livePl.videos.forEach((lv) => {
        const existingIdx = indexByYtId.get(lv.youtubeVideoId);
        if (existingIdx !== undefined) {
          // Prefer live RSS exact publicationDate & title when valid
          if (/^\d{4}-\d{2}-\d{2}$/.test(lv.publicationDate)) {
            mergedList[existingIdx] = {
              youtubeVideoId: lv.youtubeVideoId,
              title: lv.title || mergedList[existingIdx].title,
              publicationDate: lv.publicationDate,
            };
          } else if (lv.title && !mergedList[existingIdx].title) {
            mergedList[existingIdx] = {
              ...mergedList[existingIdx],
              title: lv.title,
            };
          }
        } else {
          indexByYtId.set(lv.youtubeVideoId, mergedList.length);
          mergedList.push({
            ...lv,
            publicationDate: normalizeIsoDateOrFallback(lv.publicationDate),
          });
        }
      });
    }

    mergedList.forEach((v, epIdx) => {
      if (seenVideoIds.has(v.youtubeVideoId)) return;
      seenVideoIds.add(v.youtubeVideoId);
      const id = `yt-${v.youtubeVideoId}`;
      videos.push({
        id,
        title: v.title,
        slug: createSlug(v.title),
        description: `من سلسلة «${item.title}» — قناة الشيخ محمد حامد جازية الرسمية على يوتيوب.`,
        keywords: `${item.title} محمد جازية القرآن والسنة`,
        youtubeUrl: `https://www.youtube.com/watch?v=${v.youtubeVideoId}`,
        youtubeVideoId: v.youtubeVideoId,
        thumbnailUrl: `https://i.ytimg.com/vi/${v.youtubeVideoId}/hqdefault.jpg`,
        category: item.category,
        seriesId: item.id,
        episodeOrder: epIdx + 1,
        publicationDate: normalizeIsoDateOrFallback(v.publicationDate),
        status: 'published',
        featured: sIdx === 0 && epIdx < 3,
        searchTokens: buildSearchTokens([v.title, item.title]),
        authorId: 'youtube-official',
        createdAt: null,
        updatedAt: null,
      });
    });
  });

  // Dynamically include ANY newly created official YouTube playlists not yet in static catalog
  let nextSeriesOrder = seriesList.length + 1;
  (liveFeed?.playlists ?? []).forEach((livePl) => {
    if (officialPlaylistIds.has(livePl.playlistId)) return;
    if (!livePl.title || livePl.videos.length === 0) return;
    const safeSuffix = livePl.playlistId.toLowerCase().replace(/[^a-z0-9]/g, '').slice(-10);
    if (!safeSuffix) return;
    const dynamicId = `ser-${safeSuffix}`;
    const seriesCategory = autoClassifySeriesCategory(livePl.title);
    const episodeCategory = autoClassifyCategory(livePl.title);

    seriesList.push({
      id: dynamicId,
      title: livePl.title,
      slug: createSlug(livePl.title),
      description: `سلسلة مضافة تلقائيًا من قناة الشيخ محمد حامد جازية الرسمية على يوتيوب.`,
      coverUrl: '',
      category: seriesCategory,
      status: 'published',
      featured: false,
      order: nextSeriesOrder++,
      authorId: 'youtube-official',
      createdAt: null,
      updatedAt: null,
    });

    livePl.videos.forEach((v, epIdx) => {
      if (seenVideoIds.has(v.youtubeVideoId)) return;
      seenVideoIds.add(v.youtubeVideoId);
      videos.push({
        id: `yt-${v.youtubeVideoId}`,
        title: v.title,
        slug: createSlug(v.title),
        description: `من سلسلة «${livePl.title}» — قناة الشيخ محمد حامد جازية الرسمية على يوتيوب.`,
        keywords: `${livePl.title} محمد جازية القرآن والسنة`,
        youtubeUrl: `https://www.youtube.com/watch?v=${v.youtubeVideoId}`,
        youtubeVideoId: v.youtubeVideoId,
        thumbnailUrl: `https://i.ytimg.com/vi/${v.youtubeVideoId}/hqdefault.jpg`,
        category: episodeCategory,
        seriesId: dynamicId,
        episodeOrder: epIdx + 1,
        publicationDate: normalizeIsoDateOrFallback(v.publicationDate),
        status: 'published',
        featured: false,
        searchTokens: buildSearchTokens([v.title, livePl.title]),
        authorId: 'youtube-official',
        createdAt: null,
        updatedAt: null,
      });
    });
  });

  // Add latest newly uploaded full videos from live channel feed + verified standalone videos
  const latestPool = [
    ...(liveFeed?.latestVideos ?? []),
    ...OFFICIAL_LATEST_STANDALONE_VIDEOS,
  ];
  latestPool.forEach((v) => {
    if (seenVideoIds.has(v.youtubeVideoId)) return;
    seenVideoIds.add(v.youtubeVideoId);
    videos.push({
      id: `yt-${v.youtubeVideoId}`,
      title: v.title,
      slug: createSlug(v.title),
      description: 'مادة مرئية جديدة من قناة الشيخ محمد حامد جازية الرسمية على يوتيوب.',
      keywords: 'محمد جازية القرآن والسنة',
      youtubeUrl: `https://www.youtube.com/watch?v=${v.youtubeVideoId}`,
      youtubeVideoId: v.youtubeVideoId,
      thumbnailUrl: `https://i.ytimg.com/vi/${v.youtubeVideoId}/hqdefault.jpg`,
      category: autoClassifyCategory(v.title),
      seriesId: '',
      episodeOrder: 0,
      publicationDate: normalizeIsoDateOrFallback(v.publicationDate),
      status: 'published',
      featured: false,
      searchTokens: buildSearchTokens([v.title]),
      authorId: 'youtube-official',
      createdAt: null,
      updatedAt: null,
    });
  });

  return { videos: sortVideosDesc(videos), series: sortSeriesAsc(seriesList) };
}

/**
 * Loads the complete public library by combining:
 * 1) Published records saved in Firestore (admin edits take highest priority).
 * 2) Live YouTube channel auto-sync via /api/youtube/feed (new videos & playlists appear automatically).
 * 3) Verified official channel catalog snapshot as instant zero-latency fallback.
 */
export async function fetchPublicLibrary(options?: { forceRefresh?: boolean }): Promise<{
  videos: VideoRecord[];
  series: SeriesRecord[];
  updatedAt: string | null;
  refreshLimited: boolean;
}> {
  const forceRefresh = Boolean(options?.forceRefresh);
  const [fsVideosResult, fsSeriesResult, liveRes] = await Promise.all([
    fetchPublishedVideos(400).catch(() => [] as VideoRecord[]),
    fetchPublishedSeries(100).catch(() => [] as SeriesRecord[]),
    fetchLiveYouTubeFeedClient(forceRefresh),
  ]);

  const baseline = buildBaselineFromYouTube(liveRes.data);

  // Merge Series (Firestore overrides by id)
  const seriesById = new Map<string, SeriesRecord>();
  baseline.series.forEach((s) => seriesById.set(s.id, s));
  fsSeriesResult.forEach((s) => seriesById.set(s.id, s));

  // Merge Videos (Firestore overrides by youtubeVideoId)
  const videoByYtId = new Map<string, VideoRecord>();
  baseline.videos.forEach((v) => videoByYtId.set(v.youtubeVideoId, v));
  fsVideosResult.forEach((v) => videoByYtId.set(v.youtubeVideoId, v));

  return {
    videos: sortVideosDesc(Array.from(videoByYtId.values())),
    series: sortSeriesAsc(Array.from(seriesById.values())),
    updatedAt: liveRes.data?.updatedAt ?? null,
    refreshLimited: liveRes.refreshLimited,
  };
}

export async function fetchVideoDetailPublic(videoId: string): Promise<VideoRecord | null> {
  const fsVideo = await fetchPublishedVideoById(videoId).catch(() => null);
  if (fsVideo) return fsVideo;
  const lib = await fetchPublicLibrary();
  return lib.videos.find((v) => v.id === videoId || `yt-${v.youtubeVideoId}` === videoId) ?? null;
}

export async function fetchSeriesDetailPublic(
  seriesId: string,
  options?: { forceRefresh?: boolean },
): Promise<{
  series: SeriesRecord | null;
  episodes: VideoRecord[];
  updatedAt: string | null;
  refreshLimited: boolean;
}> {
  const lib = await fetchPublicLibrary(options);
  const series = lib.series.find((s) => s.id === seriesId) ?? null;
  if (!series) {
    return {
      series: null,
      episodes: [],
      updatedAt: lib.updatedAt,
      refreshLimited: lib.refreshLimited,
    };
  }
  const episodes = lib.videos
    .filter((v) => v.seriesId === series.id)
    .sort((a, b) => a.episodeOrder - b.episodeOrder || a.publicationDate.localeCompare(b.publicationDate));
  return {
    series,
    episodes,
    updatedAt: lib.updatedAt,
    refreshLimited: lib.refreshLimited,
  };
}

function isTransientOfflineError(error: unknown): boolean {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';
  if (code === 'unavailable') return true;
  const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  return msg.includes('the client is offline') || msg.includes('could not reach cloud firestore');
}

export async function fetchSiteSettings(): Promise<SiteSettings> {
  const path = 'siteSettings/platform';
  try {
    const snap = await getDoc(doc(db, 'siteSettings', 'platform'));
    if (!snap.exists()) return DEFAULT_SITE_SETTINGS;
    return mapSettings(snap.data());
  } catch (error) {
    if (isTransientOfflineError(error)) {
      return DEFAULT_SITE_SETTINGS;
    }
    handleFirestoreError(error, OperationType.GET, path);
  }
}

// ---------------------------------------------------------------------------
// Admin Reads & Writes (authorized verified admin only)
// ---------------------------------------------------------------------------

export async function checkIsRegisteredAdmin(uid: string): Promise<boolean> {
  const path = `admins/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function fetchAllVideosAdmin(): Promise<VideoRecord[]> {
  const path = 'videos';
  try {
    const q = query(collection(db, path), limit(500));
    const snap = await getDocs(q);
    return sortVideosDesc(snap.docs.map((d) => mapVideo(d.id, d.data())));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllSeriesAdmin(): Promise<SeriesRecord[]> {
  const path = 'series';
  try {
    const q = query(collection(db, path), limit(200));
    const snap = await getDocs(q);
    return sortSeriesAsc(snap.docs.map((d) => mapSeries(d.id, d.data())));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createVideoAdmin(input: VideoInput): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('يجب تسجيل الدخول كمسؤول أولاً.');

  const id = createDocumentId('vid');
  const path = `videos/${id}`;
  const title = clampStr(input.title, BLUEPRINT_LIMITS.TITLE_MAX);
  const description = clampStr(input.description, BLUEPRINT_LIMITS.DESCRIPTION_MAX);
  const keywords = clampStr(input.keywords, BLUEPRINT_LIMITS.KEYWORDS_MAX);
  const slug = clampStr(input.slug || createSlug(title), BLUEPRINT_LIMITS.SLUG_MAX);

  try {
    await setDoc(doc(db, 'videos', id), {
      title,
      slug,
      description,
      keywords,
      youtubeUrl: clampStr(input.youtubeUrl, BLUEPRINT_LIMITS.URL_MAX),
      youtubeVideoId: clampStr(input.youtubeVideoId, 11),
      thumbnailUrl: clampStr(input.thumbnailUrl, BLUEPRINT_LIMITS.THUMB_URL_MAX),
      category: input.category,
      seriesId: clampStr(input.seriesId, 128),
      episodeOrder: sanitizeOrder(input.episodeOrder),
      publicationDate: input.publicationDate,
      status: input.status,
      featured: Boolean(input.featured),
      searchTokens: buildSearchTokens([title, description, keywords]),
      authorId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateVideoAdmin(videoId: string, input: VideoInput): Promise<void> {
  const path = `videos/${videoId}`;
  const title = clampStr(input.title, BLUEPRINT_LIMITS.TITLE_MAX);
  const description = clampStr(input.description, BLUEPRINT_LIMITS.DESCRIPTION_MAX);
  const keywords = clampStr(input.keywords, BLUEPRINT_LIMITS.KEYWORDS_MAX);
  const slug = clampStr(input.slug || createSlug(title), BLUEPRINT_LIMITS.SLUG_MAX);

  try {
    await updateDoc(doc(db, 'videos', videoId), {
      title,
      slug,
      description,
      keywords,
      youtubeUrl: clampStr(input.youtubeUrl, BLUEPRINT_LIMITS.URL_MAX),
      youtubeVideoId: clampStr(input.youtubeVideoId, 11),
      thumbnailUrl: clampStr(input.thumbnailUrl, BLUEPRINT_LIMITS.THUMB_URL_MAX),
      category: input.category,
      seriesId: clampStr(input.seriesId, 128),
      episodeOrder: sanitizeOrder(input.episodeOrder),
      publicationDate: input.publicationDate,
      status: input.status,
      featured: Boolean(input.featured),
      searchTokens: buildSearchTokens([title, description, keywords]),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteVideoAdmin(videoId: string): Promise<void> {
  const path = `videos/${videoId}`;
  try {
    await deleteDoc(doc(db, 'videos', videoId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createSeriesAdmin(input: SeriesInput): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('يجب تسجيل الدخول كمسؤول أولاً.');

  const id = createDocumentId('ser');
  const path = `series/${id}`;
  const title = clampStr(input.title, BLUEPRINT_LIMITS.TITLE_MAX);
  const description = clampStr(input.description, BLUEPRINT_LIMITS.DESCRIPTION_MAX);
  const slug = clampStr(input.slug || createSlug(title), BLUEPRINT_LIMITS.SLUG_MAX);

  try {
    await setDoc(doc(db, 'series', id), {
      title,
      slug,
      description,
      coverUrl: sanitizeOptionalUrl(input.coverUrl, BLUEPRINT_LIMITS.THUMB_URL_MAX),
      category: input.category,
      status: input.status,
      featured: Boolean(input.featured),
      order: sanitizeOrder(input.order),
      authorId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateSeriesAdmin(seriesId: string, input: SeriesInput): Promise<void> {
  const path = `series/${seriesId}`;
  const title = clampStr(input.title, BLUEPRINT_LIMITS.TITLE_MAX);
  const description = clampStr(input.description, BLUEPRINT_LIMITS.DESCRIPTION_MAX);
  const slug = clampStr(input.slug || createSlug(title), BLUEPRINT_LIMITS.SLUG_MAX);

  try {
    await updateDoc(doc(db, 'series', seriesId), {
      title,
      slug,
      description,
      coverUrl: sanitizeOptionalUrl(input.coverUrl, BLUEPRINT_LIMITS.THUMB_URL_MAX),
      category: input.category,
      status: input.status,
      featured: Boolean(input.featured),
      order: sanitizeOrder(input.order),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteSeriesAdmin(seriesId: string): Promise<void> {
  const path = `series/${seriesId}`;
  try {
    // Detach any videos referencing this series first to avoid orphaned references.
    const linked = await getDocs(
      query(collection(db, 'videos'), where('seriesId', '==', seriesId), limit(200)),
    );
    const batch = writeBatch(db);
    linked.docs.forEach((d) => {
      batch.update(d.ref, { seriesId: '', episodeOrder: 0, updatedAt: serverTimestamp() });
    });
    batch.delete(doc(db, 'series', seriesId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function reorderSeriesEpisodesAdmin(
  orderedVideoIds: string[],
): Promise<void> {
  const path = 'videos';
  try {
    const batch = writeBatch(db);
    orderedVideoIds.forEach((videoId, index) => {
      batch.update(doc(db, 'videos', videoId), {
        episodeOrder: index + 1,
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveSiteSettingsAdmin(settings: SiteSettings): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('يجب تسجيل الدخول كمسؤول أولاً.');

  const path = 'siteSettings/platform';
  try {
    await setDoc(doc(db, 'siteSettings', 'platform'), {
      siteName: clampStr(settings.siteName || DEFAULT_SITE_SETTINGS.siteName, BLUEPRINT_LIMITS.SITE_NAME_MAX),
      brandTagline: clampStr(settings.brandTagline, BLUEPRINT_LIMITS.TAGLINE_MAX),
      sheikhName: clampStr(settings.sheikhName || DEFAULT_SITE_SETTINGS.sheikhName, BLUEPRINT_LIMITS.SITE_NAME_MAX),
      heroSubtitle: clampStr(settings.heroSubtitle, BLUEPRINT_LIMITS.HERO_SUBTITLE_MAX),
      platformIntroTitle: clampStr(settings.platformIntroTitle, BLUEPRINT_LIMITS.INTRO_TITLE_MAX),
      platformIntroBody: clampStr(settings.platformIntroBody, BLUEPRINT_LIMITS.INTRO_BODY_MAX),
      biographyText: clampStr(settings.biographyText, BLUEPRINT_LIMITS.BIOGRAPHY_MAX),
      featuredVideoId: clampStr(settings.featuredVideoId, 128),
      facebookUrl: sanitizeOptionalUrl(settings.facebookUrl, BLUEPRINT_LIMITS.SOCIAL_URL_MAX),
      instagramUrl: sanitizeOptionalUrl(settings.instagramUrl, BLUEPRINT_LIMITS.SOCIAL_URL_MAX),
      telegramUrl: sanitizeOptionalUrl(settings.telegramUrl, BLUEPRINT_LIMITS.SOCIAL_URL_MAX),
      whatsappUrl: sanitizeOptionalUrl(settings.whatsappUrl, BLUEPRINT_LIMITS.SOCIAL_URL_MAX),
      youtubeUrl: sanitizeOptionalUrl(settings.youtubeUrl, BLUEPRINT_LIMITS.SOCIAL_URL_MAX),
      tiktokUrl: sanitizeOptionalUrl(settings.tiktokUrl, BLUEPRINT_LIMITS.SOCIAL_URL_MAX),
      footerNote: clampStr(settings.footerNote, BLUEPRINT_LIMITS.FOOTER_NOTE_MAX),
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchAdminsList(): Promise<AdminRecord[]> {
  const path = 'admins';
  try {
    const snap = await getDocs(query(collection(db, path), limit(50)));
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: d.id,
        email: String(data.email ?? ''),
        displayName: String(data.displayName ?? ''),
        addedBy: String(data.addedBy ?? ''),
        createdAt: toDate(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function importOfficialSeriesAdmin(
  item: {
    id: string;
    title: string;
    category: VideoCategory;
    seriesCategory: SeriesRecord['category'];
    description: string;
    videos: { youtubeVideoId: string; title: string; publicationDate: string }[];
  },
  orderIndex: number,
  existingVideoIds: Set<string>,
  existingSeriesIds: Set<string>,
  existingDocIds: Set<string> = new Set(),
): Promise<{ seriesCreated: number; videosCreated: number; skippedDuplicates: number }> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('يجب تسجيل الدخول كمسؤول أولاً.');

  let seriesCreated = 0;
  let videosCreated = 0;
  let skippedDuplicates = 0;

  // Step 1: Ensure parent series exists before creating any child videos (satisfies rules `exists()` check).
  if (!existingSeriesIds.has(item.id)) {
    const seriesPath = `series/${item.id}`;
    try {
      await setDoc(doc(db, 'series', item.id), {
        title: clampStr(item.title, BLUEPRINT_LIMITS.TITLE_MAX),
        slug: clampStr(createSlug(item.title), BLUEPRINT_LIMITS.SLUG_MAX),
        description: clampStr(item.description, BLUEPRINT_LIMITS.DESCRIPTION_MAX),
        coverUrl: '',
        category: item.seriesCategory,
        status: 'published',
        featured: orderIndex <= 3,
        order: sanitizeOrder(orderIndex),
        authorId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      existingSeriesIds.add(item.id);
      seriesCreated = 1;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, seriesPath);
    }
  }

  // Step 2: Preserve original episode order and skip any video already present by youtubeVideoId OR docId.
  const toInsert: {
    video: { youtubeVideoId: string; title: string; publicationDate: string };
    episodeOrder: number;
  }[] = [];

  item.videos.forEach((v, originalIdx) => {
    const ytId = v.youtubeVideoId.trim();
    const docId = `yt-${ytId}`;
    if (!/^[a-zA-Z0-9_-]{11}$/.test(ytId)) {
      skippedDuplicates += 1;
      return;
    }
    if (existingVideoIds.has(ytId) || existingDocIds.has(docId)) {
      skippedDuplicates += 1;
      return;
    }
    // Mark immediately to prevent cross-playlist or intra-playlist duplicates in the same run
    existingVideoIds.add(ytId);
    existingDocIds.add(docId);
    toInsert.push({ video: v, episodeOrder: originalIdx + 1 });
  });

  if (toInsert.length === 0) {
    return { seriesCreated, videosCreated, skippedDuplicates };
  }

  const CHUNK_SIZE = 200;
  for (let start = 0; start < toInsert.length; start += CHUNK_SIZE) {
    const chunk = toInsert.slice(start, start + CHUNK_SIZE);
    const batch = writeBatch(db);
    chunk.forEach(({ video: v, episodeOrder }) => {
      const ytId = v.youtubeVideoId.trim();
      const docId = `yt-${ytId}`;
      const title = clampStr(v.title, BLUEPRINT_LIMITS.TITLE_MAX);
      const description = clampStr(
        `من سلسلة «${item.title}» — قناة الشيخ محمد حامد جازية الرسمية على يوتيوب.`,
        BLUEPRINT_LIMITS.DESCRIPTION_MAX,
      );
      const keywords = clampStr(`${item.title} محمد جازية القرآن والسنة`, BLUEPRINT_LIMITS.KEYWORDS_MAX);
      batch.set(doc(db, 'videos', docId), {
        title,
        slug: clampStr(createSlug(title), BLUEPRINT_LIMITS.SLUG_MAX),
        description,
        keywords,
        youtubeUrl: `https://www.youtube.com/watch?v=${ytId}`,
        youtubeVideoId: ytId,
        thumbnailUrl: `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`,
        category: item.category,
        seriesId: item.id,
        episodeOrder,
        publicationDate: /^\d{4}-\d{2}-\d{2}$/.test(v.publicationDate)
          ? v.publicationDate
          : '2026-01-01',
        status: 'published',
        featured: orderIndex === 1 && episodeOrder <= 2,
        searchTokens: buildSearchTokens([title, item.title, keywords]),
        authorId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      videosCreated += 1;
    });

    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'videos');
    }
  }

  return { seriesCreated, videosCreated, skippedDuplicates };
}

export async function importOfficialStandaloneVideosAdmin(
  existingVideoIds: Set<string>,
  existingDocIds: Set<string> = new Set(),
): Promise<{ videosCreated: number; skippedDuplicates: number }> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('يجب تسجيل الدخول كمسؤول أولاً.');

  let videosCreated = 0;
  let skippedDuplicates = 0;

  const toInsert = OFFICIAL_LATEST_STANDALONE_VIDEOS.filter((v) => {
    const ytId = v.youtubeVideoId.trim();
    const docId = `yt-${ytId}`;
    if (!/^[a-zA-Z0-9_-]{11}$/.test(ytId)) {
      skippedDuplicates += 1;
      return false;
    }
    if (existingVideoIds.has(ytId) || existingDocIds.has(docId)) {
      skippedDuplicates += 1;
      return false;
    }
    existingVideoIds.add(ytId);
    existingDocIds.add(docId);
    return true;
  });

  if (toInsert.length === 0) {
    return { videosCreated, skippedDuplicates };
  }

  const batch = writeBatch(db);
  toInsert.forEach((v) => {
    const ytId = v.youtubeVideoId.trim();
    const docId = `yt-${ytId}`;
    const title = clampStr(v.title, BLUEPRINT_LIMITS.TITLE_MAX);
    const description = clampStr(
      'مادة مرئية جديدة من قناة الشيخ محمد حامد جازية الرسمية على يوتيوب.',
      BLUEPRINT_LIMITS.DESCRIPTION_MAX,
    );
    const keywords = 'محمد جازية القرآن والسنة';
    batch.set(doc(db, 'videos', docId), {
      title,
      slug: clampStr(createSlug(title), BLUEPRINT_LIMITS.SLUG_MAX),
      description,
      keywords,
      youtubeUrl: `https://www.youtube.com/watch?v=${ytId}`,
      youtubeVideoId: ytId,
      thumbnailUrl: `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`,
      category: autoClassifyCategory(title),
      seriesId: '',
      episodeOrder: 0,
      publicationDate: /^\d{4}-\d{2}-\d{2}$/.test(v.publicationDate)
        ? v.publicationDate
        : '2026-01-01',
      status: 'published',
      featured: false,
      searchTokens: buildSearchTokens([title, keywords]),
      authorId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    videosCreated += 1;
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'videos');
  }

  return { videosCreated, skippedDuplicates };
}



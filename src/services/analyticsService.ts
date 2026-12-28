import {
  collection,
  doc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type { QuranSurah } from '../data/quranSurahs';
import { QURAN_UNDER_REVISION } from '../config/defaults';

export type AnalyticsCounterId =
  | 'videoPlays'
  | 'surahPlays'
  | 'surahDownloads'
  | 'khatmahDownloads'
  | 'tahajjudPlays';

export type AnalyticsKind = 'video' | 'surah' | 'khatmah' | 'tahajjud';
export type AnalyticsMetric = 'play' | 'download';

export interface AnalyticsTotals {
  videoPlays: number;
  surahPlays: number;
  surahDownloads: number;
  khatmahDownloads: number;
  tahajjudPlays: number;
}

export interface AnalyticsItemRecord {
  id: string;
  kind: AnalyticsKind;
  metric: AnalyticsMetric;
  refId: string;
  title: string;
  count: number;
  updatedAt: number | null;
}

export interface AnalyticsDashboardData {
  totals: AnalyticsTotals;
  items: AnalyticsItemRecord[];
  loadedAt: number;
  truncated: boolean;
}

const TOTALS_COLLECTION = 'analyticsTotals';
const ITEMS_COLLECTION = 'analyticsItems';
const MAX_ITEMS_FETCH = 500;
const SESSION_PREFIX = 'mg_analytics_seen_v1:';
const DOWNLOAD_DEBOUNCE_MS = 4000;

const recentDownloads = new Map<string, number>();

function sanitizeRefId(raw: string): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 100);
  return cleaned;
}

function sanitizeTitle(raw: string, fallback: string): string {
  const cleaned = String(raw || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 180);
  return cleaned || fallback;
}

function padSurahNumber(num: number): string {
  return String(Math.max(1, Math.min(114, Math.floor(num)))).padStart(3, '0');
}

function markSeenInSession(key: string): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const fullKey = `${SESSION_PREFIX}${key}`;
    if (window.sessionStorage.getItem(fullKey) === '1') {
      return false;
    }
    window.sessionStorage.setItem(fullKey, '1');
    return true;
  } catch {
    return true;
  }
}

function canTrackDownload(key: string): boolean {
  const now = Date.now();
  const prev = recentDownloads.get(key) ?? 0;
  if (now - prev < DOWNLOAD_DEBOUNCE_MS) {
    return false;
  }
  recentDownloads.set(key, now);
  return true;
}

async function commitIncrement(
  counterId: AnalyticsCounterId,
  itemDocId: string,
  payload: {
    kind: AnalyticsKind;
    metric: AnalyticsMetric;
    refId: string;
    title: string;
  },
): Promise<void> {
  if (!payload.refId) return;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;

  const totalRef = doc(db, TOTALS_COLLECTION, counterId);
  const itemRef = doc(db, ITEMS_COLLECTION, itemDocId);

  try {
    // Update-first keeps existing item title immutable in Firestore rules.
    const updateBatch = writeBatch(db);
    updateBatch.set(
      totalRef,
      {
        count: increment(1),
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
    updateBatch.update(itemRef, {
      count: increment(1),
      updatedAt: serverTimestamp(),
    });
    await updateBatch.commit();
  } catch (error) {
    const code = (error as { code?: string })?.code;
    if (code === 'not-found' || code === 'permission-denied') {
      try {
        const createBatch = writeBatch(db);
        createBatch.set(
          totalRef,
          {
            count: increment(1),
            updatedAt: serverTimestamp(),
          },
          { merge: true },
        );
        createBatch.set(itemRef, {
          kind: payload.kind,
          metric: payload.metric,
          refId: payload.refId,
          title: payload.title,
          count: 1,
          updatedAt: serverTimestamp(),
        });
        await createBatch.commit();
        return;
      } catch (createError) {
        console.warn('[analytics] failed to create event:', counterId, itemDocId, createError);
        return;
      }
    }
    // Analytics must never interrupt playback or downloads.
    console.warn('[analytics] failed to record event:', counterId, itemDocId, error);
  }
}

export function trackVideoPlay(video: { id: string; title: string }): void {
  const refId = sanitizeRefId(video.id);
  if (!refId) return;
  if (!markSeenInSession(`vid_play_${refId}`)) return;
  const title = sanitizeTitle(video.title, 'درس مرئي');
  void commitIncrement('videoPlays', `vid_play_${refId}`, {
    kind: 'video',
    metric: 'play',
    refId,
    title,
  });
}

export function trackSurahPlay(surah: Pick<QuranSurah, 'number' | 'name'>): void {
  if (QURAN_UNDER_REVISION) return;
  if (!Number.isInteger(surah.number) || surah.number < 1 || surah.number > 114) return;
  const refId = padSurahNumber(surah.number);
  if (!markSeenInSession(`surah_play_${refId}`)) return;
  const title = sanitizeTitle(surah.name, `سورة رقم ${surah.number}`);
  void commitIncrement('surahPlays', `surah_play_${refId}`, {
    kind: 'surah',
    metric: 'play',
    refId,
    title,
  });
}

export function trackSurahDownload(
  surah: Pick<QuranSurah, 'number' | 'name'>,
  opts?: { skipIfBatch?: boolean },
): void {
  if (QURAN_UNDER_REVISION) return;
  if (opts?.skipIfBatch) return;
  if (!Number.isInteger(surah.number) || surah.number < 1 || surah.number > 114) return;
  const refId = padSurahNumber(surah.number);
  if (!canTrackDownload(`surah_dl_${refId}`)) return;
  const title = sanitizeTitle(surah.name, `سورة رقم ${surah.number}`);
  void commitIncrement('surahDownloads', `surah_dl_${refId}`, {
    kind: 'surah',
    metric: 'download',
    refId,
    title,
  });
}

export function trackKhatmahDownload(): void {
  if (QURAN_UNDER_REVISION) return;
  if (!canTrackDownload('khatmah_dl_full')) return;
  void commitIncrement('khatmahDownloads', 'khatmah_dl_full', {
    kind: 'khatmah',
    metric: 'download',
    refId: 'full',
    title: 'ختمة المصحف المرتل كاملة',
  });
}

export function trackTahajjudPlay(track: { id: number | string; title: string }): void {
  const refId = sanitizeRefId(String(track.id));
  if (!refId) return;
  if (!markSeenInSession(`tahajjud_play_${refId}`)) return;
  const title = sanitizeTitle(track.title, 'تلاوة تهجد');
  void commitIncrement('tahajjudPlays', `tahajjud_play_${refId}`, {
    kind: 'tahajjud',
    metric: 'play',
    refId,
    title,
  });
}

function toMillis(val: unknown): number | null {
  if (val instanceof Timestamp) {
    return val.toMillis();
  }
  return null;
}

export async function fetchAnalyticsDashboardAdmin(): Promise<AnalyticsDashboardData> {
  try {
    const [totalsSnap, itemsSnap] = await Promise.all([
      getDocs(query(collection(db, TOTALS_COLLECTION), limit(20))),
      getDocs(
        query(collection(db, ITEMS_COLLECTION), orderBy('count', 'desc'), limit(MAX_ITEMS_FETCH)),
      ),
    ]);

    const totals: AnalyticsTotals = {
      videoPlays: 0,
      surahPlays: 0,
      surahDownloads: 0,
      khatmahDownloads: 0,
      tahajjudPlays: 0,
    };

    totalsSnap.forEach((docSnap) => {
      const data = docSnap.data();
      const count = typeof data.count === 'number' && Number.isFinite(data.count) ? data.count : 0;
      if (docSnap.id === 'videoPlays') totals.videoPlays = count;
      else if (docSnap.id === 'surahPlays') totals.surahPlays = count;
      else if (docSnap.id === 'surahDownloads') totals.surahDownloads = count;
      else if (docSnap.id === 'khatmahDownloads') totals.khatmahDownloads = count;
      else if (docSnap.id === 'tahajjudPlays') totals.tahajjudPlays = count;
    });

    const items: AnalyticsItemRecord[] = [];
    itemsSnap.forEach((docSnap) => {
      const data = docSnap.data();
      if (
        typeof data.kind === 'string' &&
        typeof data.metric === 'string' &&
        typeof data.refId === 'string' &&
        typeof data.title === 'string' &&
        typeof data.count === 'number'
      ) {
        items.push({
          id: docSnap.id,
          kind: data.kind as AnalyticsKind,
          metric: data.metric as AnalyticsMetric,
          refId: data.refId,
          title: data.title,
          count: data.count,
          updatedAt: toMillis(data.updatedAt),
        });
      }
    });

    return {
      totals,
      items,
      loadedAt: Date.now(),
      truncated: itemsSnap.size >= MAX_ITEMS_FETCH,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `${TOTALS_COLLECTION}/${ITEMS_COLLECTION}`);
  }
}

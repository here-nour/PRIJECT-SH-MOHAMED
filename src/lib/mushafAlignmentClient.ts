import { getSurahPositionKey, type RecitationVariantId } from '../data/quranSurahs';
import { PRECOMPUTED_MUSHAF_TIMINGS } from '../data/mushafPrecomputed';
import type { TimingRange } from './mushafSync';

export interface StoredAcousticAlignment {
  surahNumber: number;
  duration: number;
  leadSec: number;
  source: 'acoustic' | 'reciter-prior' | 'tajweed-estimate';
  confidence: 'high' | 'medium' | 'estimated';
  timings: TimingRange[];
}

const ACOUSTIC_CACHE_PREFIX = 'mushaf_acoustic_v2:';
const LEGACY_PREFIX = 'mushaf_acoustic_v1:';
const memoryCache = new Map<string, StoredAcousticAlignment>();
const inFlight = new Map<string, Promise<StoredAcousticAlignment | null>>();
let cleanedLegacy = false;

function cleanupLegacyCache() {
  if (cleanedLegacy || typeof window === 'undefined') return;
  cleanedLegacy = true;
  try {
    const toRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith(LEGACY_PREFIX)) toRemove.push(k);
    }
    for (const k of toRemove) window.localStorage.removeItem(k);
  } catch {
    // ignore storage errors
  }
}

export function getCachedMushafAlignment(key: string): StoredAcousticAlignment | null {
  cleanupLegacyCache();
  const mem = memoryCache.get(key);
  if (mem) return mem;

  const pre = PRECOMPUTED_MUSHAF_TIMINGS[key];
  if (pre && Array.isArray(pre.timings) && pre.timings.length > 0) {
    memoryCache.set(key, pre);
    return pre;
  }

  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(ACOUSTIC_CACHE_PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredAcousticAlignment;
    if (
      parsed &&
      typeof parsed.duration === 'number' &&
      Array.isArray(parsed.timings) &&
      parsed.timings.length > 0
    ) {
      memoryCache.set(key, parsed);
      return parsed;
    }
  } catch {
    // ignore
  }
  return null;
}

function saveCachedMushafAlignment(key: string, value: StoredAcousticAlignment) {
  memoryCache.set(key, value);
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ACOUSTIC_CACHE_PREFIX + key, JSON.stringify(value));
  } catch {
    // ignore quota errors
  }
}

export function fetchMushafAlignment(
  surahNumber: number,
  variantId?: RecitationVariantId | null,
): Promise<StoredAcousticAlignment | null> {
  const key = getSurahPositionKey(surahNumber, variantId);
  const cached = getCachedMushafAlignment(key);
  if (cached) return Promise.resolve(cached);

  const existing = inFlight.get(key);
  if (existing) return existing;

  const query = variantId ? `?variant=${encodeURIComponent(variantId)}` : '';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 35_000);

  const task = fetch(`/api/mushaf/timings/${surahNumber}${query}`, {
    signal: controller.signal,
  })
    .then(async (res) => {
      if (!res.ok) return null;
      const json = (await res.json()) as StoredAcousticAlignment;
      if (
        json &&
        typeof json.duration === 'number' &&
        Array.isArray(json.timings) &&
        json.timings.length > 0
      ) {
        saveCachedMushafAlignment(key, json);
        return json;
      }
      return null;
    })
    .catch(() => null)
    .finally(() => {
      clearTimeout(timer);
      inFlight.delete(key);
    });

  inFlight.set(key, task);
  return task;
}

/**
 * Warms the exact acoustic ayah timings silently in the background as soon as
 * a surah starts playing so opening the Mushaf is instant and exact from frame 1.
 */
export function prefetchMushafAlignment(
  surahNumber: number,
  variantId?: RecitationVariantId | null,
): void {
  if (typeof window === 'undefined') return;
  void fetchMushafAlignment(surahNumber, variantId);
}

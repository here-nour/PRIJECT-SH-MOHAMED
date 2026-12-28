const POSITIONS_KEY = 'mohamedgazia-playback-positions';
const RATE_KEY = 'mohamedgazia-playback-rate';
const MAX_SAVED_VIDEOS = 150;
const MIN_SAVE_SECONDS = 10;
const COMPLETION_BUFFER_SECONDS = 15;
export const PLAYBACK_POSITIONS_CHANGE_EVENT = 'mohamedgazia-positions-change';

export interface SavedPlaybackPosition {
  time: number;
  duration: number;
  updatedAt: number;
}

type PositionsMap = Record<string, SavedPlaybackPosition>;

export const DEFAULT_PLAYBACK_RATES = [0.75, 1, 1.25, 1.5, 2] as const;

function readPositionsMap(): PositionsMap {
  try {
    const raw = window.localStorage.getItem(POSITIONS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as PositionsMap;
  } catch {
    return {};
  }
}

function writePositionsMap(map: PositionsMap): void {
  try {
    const entries = Object.entries(map);
    if (entries.length > MAX_SAVED_VIDEOS) {
      entries.sort((a, b) => (b[1]?.updatedAt ?? 0) - (a[1]?.updatedAt ?? 0));
      const trimmed: PositionsMap = {};
      for (const [k, v] of entries.slice(0, MAX_SAVED_VIDEOS)) {
        trimmed[k] = v;
      }
      window.localStorage.setItem(POSITIONS_KEY, JSON.stringify(trimmed));
      window.dispatchEvent(new CustomEvent(PLAYBACK_POSITIONS_CHANGE_EVENT));
      return;
    }
    window.localStorage.setItem(POSITIONS_KEY, JSON.stringify(map));
    window.dispatchEvent(new CustomEvent(PLAYBACK_POSITIONS_CHANGE_EVENT));
  } catch {
    // localStorage unavailable (private browsing / quota exceeded) — fail gracefully
  }
}

export function getSavedPlaybackPosition(youtubeVideoId: string): SavedPlaybackPosition | null {
  if (!youtubeVideoId || typeof window === 'undefined') return null;
  const map = readPositionsMap();
  const entry = map[youtubeVideoId];
  if (!entry || typeof entry.time !== 'number' || entry.time < MIN_SAVE_SECONDS) {
    return null;
  }
  if (
    typeof entry.duration === 'number' &&
    entry.duration > 0 &&
    entry.time >= entry.duration - COMPLETION_BUFFER_SECONDS
  ) {
    return null;
  }
  return entry;
}

const WATCHED_KEY = 'mohamedgazia-watched-videos';
const MAX_WATCHED_VIDEOS = 500;
export const WATCHED_CHANGE_EVENT = 'mohamedgazia-watched-change';

type WatchedMap = Record<string, number>;

function readWatchedMap(): WatchedMap {
  try {
    const raw = window.localStorage.getItem(WATCHED_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as WatchedMap;
  } catch {
    return {};
  }
}

function writeWatchedMap(map: WatchedMap): void {
  try {
    const entries = Object.entries(map);
    if (entries.length > MAX_WATCHED_VIDEOS) {
      entries.sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0));
      const trimmed: WatchedMap = {};
      for (const [k, v] of entries.slice(0, MAX_WATCHED_VIDEOS)) {
        trimmed[k] = v;
      }
      window.localStorage.setItem(WATCHED_KEY, JSON.stringify(trimmed));
    } else {
      window.localStorage.setItem(WATCHED_KEY, JSON.stringify(map));
    }
    window.dispatchEvent(new CustomEvent(WATCHED_CHANGE_EVENT));
  } catch {
    // localStorage unavailable (private browsing / quota exceeded)
  }
}

export function getWatchedVideoIds(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  return new Set(Object.keys(readWatchedMap()));
}

export function getWatchedVideosMap(): WatchedMap {
  if (typeof window === 'undefined') return {};
  return readWatchedMap();
}

export function getAllSavedPlaybackPositions(): PositionsMap {
  if (typeof window === 'undefined') return {};
  return readPositionsMap();
}

export function isVideoWatched(youtubeVideoId: string): boolean {
  if (!youtubeVideoId || typeof window === 'undefined') return false;
  return Boolean(readWatchedMap()[youtubeVideoId]);
}

export function markVideoWatched(youtubeVideoId: string, watched = true): void {
  if (!youtubeVideoId || typeof window === 'undefined') return;
  const map = readWatchedMap();
  if (watched) {
    if (map[youtubeVideoId]) return;
    map[youtubeVideoId] = Date.now();
  } else {
    if (!map[youtubeVideoId]) return;
    delete map[youtubeVideoId];
  }
  writeWatchedMap(map);
}

export function toggleVideoWatched(youtubeVideoId: string): boolean {
  if (!youtubeVideoId || typeof window === 'undefined') return false;
  const next = !isVideoWatched(youtubeVideoId);
  markVideoWatched(youtubeVideoId, next);
  return next;
}

export function savePlaybackPosition(
  youtubeVideoId: string,
  time: number,
  duration: number,
): void {
  if (!youtubeVideoId || typeof window === 'undefined') return;
  if (!Number.isFinite(time) || time < 0) return;

  const map = readPositionsMap();
  const isFinished =
    Number.isFinite(duration) &&
    duration > 0 &&
    (time >= duration - COMPLETION_BUFFER_SECONDS || time / duration >= 0.96);

  if (isFinished) {
    if (map[youtubeVideoId]) {
      delete map[youtubeVideoId];
      writePositionsMap(map);
    }
    return;
  }

  if (time < MIN_SAVE_SECONDS) return;

  map[youtubeVideoId] = {
    time: Math.floor(time),
    duration: Number.isFinite(duration) && duration > 0 ? Math.floor(duration) : 0,
    updatedAt: Date.now(),
  };
  writePositionsMap(map);
}

export function clearPlaybackPosition(youtubeVideoId: string): void {
  if (!youtubeVideoId || typeof window === 'undefined') return;
  const map = readPositionsMap();
  if (map[youtubeVideoId]) {
    delete map[youtubeVideoId];
    writePositionsMap(map);
  }
}

export function clearSingleVideoHistory(youtubeVideoId: string): void {
  if (!youtubeVideoId || typeof window === 'undefined') return;
  clearPlaybackPosition(youtubeVideoId);
  markVideoWatched(youtubeVideoId, false);
}

export function clearAllVideoHistory(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(POSITIONS_KEY);
    window.localStorage.removeItem(WATCHED_KEY);
  } catch {
    // ignore storage errors
  }
  window.dispatchEvent(new CustomEvent(PLAYBACK_POSITIONS_CHANGE_EVENT));
  window.dispatchEvent(new CustomEvent(WATCHED_CHANGE_EVENT));
}

export interface RecentSavedPlayback extends SavedPlaybackPosition {
  youtubeVideoId: string;
}

export function getMostRecentSavedPosition(
  allowedYoutubeIds?: Set<string>,
): RecentSavedPlayback | null {
  if (typeof window === 'undefined') return null;
  const map = readPositionsMap();
  let best: RecentSavedPlayback | null = null;

  for (const [youtubeVideoId, entry] of Object.entries(map)) {
    if (allowedYoutubeIds && !allowedYoutubeIds.has(youtubeVideoId)) continue;
    if (!entry || typeof entry.time !== 'number' || entry.time < MIN_SAVE_SECONDS) continue;
    if (
      typeof entry.duration === 'number' &&
      entry.duration > 0 &&
      (entry.time >= entry.duration - COMPLETION_BUFFER_SECONDS ||
        entry.time / entry.duration >= 0.96)
    ) {
      continue;
    }
    const updatedAt = typeof entry.updatedAt === 'number' ? entry.updatedAt : 0;
    if (!best || updatedAt > best.updatedAt) {
      best = {
        youtubeVideoId,
        time: entry.time,
        duration: typeof entry.duration === 'number' ? entry.duration : 0,
        updatedAt,
      };
    }
  }

  return best;
}

export function loadSavedPlaybackRate(): number {
  if (typeof window === 'undefined') return 1;
  try {
    const raw = window.localStorage.getItem(RATE_KEY);
    const num = raw ? Number(raw) : 1;
    if (DEFAULT_PLAYBACK_RATES.includes(num as (typeof DEFAULT_PLAYBACK_RATES)[number])) {
      return num;
    }
  } catch {
    // ignore
  }
  return 1;
}

export function savePlaybackRate(rate: number): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(RATE_KEY, String(rate));
  } catch {
    // ignore
  }
}

export function formatPlaybackTime(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

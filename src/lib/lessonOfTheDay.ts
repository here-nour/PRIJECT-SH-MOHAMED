import {
  QURAN_PLAYLIST_SERIES_ID,
  SHORT_RECITATIONS_SERIES_ID,
} from '../config/defaults';
import type { SeriesRecord, VideoRecord } from '../types/content';

export interface ParsedFeaturedOverride {
  date: string; // '' if persistent (no date scope), or 'YYYY-MM-DD'
  videoId: string;
}

/**
 * Encodes an optional date-scoped Lesson of the Day override into the existing
 * `siteSettings.featuredVideoId` field (which allows `^[a-zA-Z0-9_-]{1,128}$`),
 * requiring zero Firestore schema or rules changes.
 */
export function encodeLessonOfDayOverride(videoId: string, date: string): string {
  const cleanId = videoId.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 110);
  if (!cleanId) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(date.trim())) {
    return `${date.trim()}__${cleanId}`;
  }
  return cleanId;
}

export function parseLessonOfDayOverride(raw: string): ParsedFeaturedOverride | null {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) return null;
  const scoped = trimmed.match(/^(\d{4}-\d{2}-\d{2})__([a-zA-Z0-9_-]+)$/);
  if (scoped) {
    return { date: scoped[1], videoId: scoped[2] };
  }
  if (/^[a-zA-Z0-9_-]+$/.test(trimmed)) {
    return { date: '', videoId: trimmed };
  }
  return null;
}

export function getLocalDateKey(date: Date = new Date()): string {
  const yyyy = String(date.getFullYear());
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export interface LessonOfTheDayResult {
  video: VideoRecord | null;
  isManualOverride: boolean;
  overrideDate: string;
  dateKey: string;
}

export function selectLessonOfTheDay(
  allVideos: VideoRecord[],
  featuredVideoIdRaw: string,
  now: Date = new Date(),
  seriesList: SeriesRecord[] = [],
): LessonOfTheDayResult {
  const dateKey = getLocalDateKey(now);
  if (allVideos.length === 0) {
    return { video: null, isManualOverride: false, overrideDate: '', dateKey };
  }

  // 1) Check optional admin manual override
  const parsed = parseLessonOfDayOverride(featuredVideoIdRaw);
  if (parsed && (!parsed.date || parsed.date === dateKey)) {
    const manualVideo = allVideos.find(
      (v) => v.id === parsed.videoId || `yt-${v.youtubeVideoId}` === parsed.videoId,
    );
    if (manualVideo) {
      return {
        video: manualVideo,
        isManualOverride: true,
        overrideDate: parsed.date,
        dateKey,
      };
    }
  }

  // 2) Deterministic daily pick from published lessons/lectures/sermons
  //    excluding the Quran playlist and short recitations (تلاوات قصيرة)
  const excludedSeriesIds = new Set<string>([
    QURAN_PLAYLIST_SERIES_ID,
    SHORT_RECITATIONS_SERIES_ID,
  ]);
  for (const s of seriesList) {
    if (s.title && s.title.includes('تلاوات قصيرة')) {
      excludedSeriesIds.add(s.id);
    }
  }

  const pool = allVideos.filter((v) => !excludedSeriesIds.has(v.seriesId));
  const fallbackPool = allVideos.filter((v) => v.seriesId !== QURAN_PLAYLIST_SERIES_ID);
  const candidates = (pool.length > 0 ? pool : fallbackPool.length > 0 ? fallbackPool : allVideos)
    .slice()
    .sort((a, b) => a.id.localeCompare(b.id));

  const index = hashString(`lesson-of-day:${dateKey}`) % candidates.length;
  return {
    video: candidates[index],
    isManualOverride: false,
    overrideDate: '',
    dateKey,
  };
}

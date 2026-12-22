import type { SeriesCategory, VideoCategory } from '../types/content';
import { BLUEPRINT_LIMITS } from '../types/content';

export const CATEGORY_LABELS: Record<VideoCategory, string> = {
  lesson: 'درس علمي',
  lecture: 'محاضرة',
  sermon: 'خطبة جمعة',
};

export const CATEGORY_PLURAL_LABELS: Record<VideoCategory, string> = {
  lesson: 'الدروس',
  lecture: 'المحاضرات',
  sermon: 'خطب الجمعة',
};

export const SERIES_CATEGORY_LABELS: Record<SeriesCategory, string> = {
  series: 'سلسلة علمية',
  lesson: 'سلسلة دروس',
  lecture: 'سلسلة محاضرات',
  sermon: 'سلسلة خطب',
};

/**
 * Strips Arabic diacritics (tashkeel) and normalizes Alef/Ya/Ta Marbuta forms
 * for forgiving, accurate Arabic client-side & token search.
 */
export function normalizeArabic(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function buildSearchTokens(fields: string[]): string[] {
  const seen = new Set<string>();
  const tokens: string[] = [];

  for (const field of fields) {
    const normalized = normalizeArabic(field);
    if (!normalized) continue;
    const words = normalized.split(' ');
    for (const word of words) {
      if (word.length < 2) continue;
      const capped = word.slice(0, BLUEPRINT_LIMITS.SEARCH_TOKEN_LEN_MAX);
      if (!seen.has(capped)) {
        seen.add(capped);
        tokens.push(capped);
        if (tokens.length >= BLUEPRINT_LIMITS.SEARCH_TOKENS_MAX) {
          return tokens;
        }
      }
    }
  }
  return tokens;
}

export function createSlug(title: string): string {
  const cleaned = title
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]+/gu, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 120);

  return cleaned || `item-${Date.now().toString(36)}`;
}

export function createDocumentId(prefix: 'vid' | 'ser'): string {
  const time = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${time}-${rand}`;
}

export function formatArabicDate(isoDate: string): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate;
  try {
    const [year, month, day] = isoDate.split('-').map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    return new Intl.DateTimeFormat('ar-EG', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      timeZone: 'UTC',
    }).format(date);
  } catch {
    return isoDate;
  }
}

export function todayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isSafeHttpUrl(url: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

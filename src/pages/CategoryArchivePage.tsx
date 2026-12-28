import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RefreshCw, Search } from 'lucide-react';
import { useSettings } from '../context/SettingsContext';
import { useSeoMeta } from '../hooks/useSeoMeta';
import { fetchPublicLibrary } from '../services/contentService';
import type { SeriesRecord, VideoCategory, VideoRecord } from '../types/content';
import { normalizeArabic } from '../lib/text';
import { VideoCard } from '../components/VideoCard';
import { EmptyState } from '../components/EmptyState';

interface CategoryArchivePageProps {
  category: VideoCategory | VideoCategory[];
  excludeSeriesId?: string;
  title: string;
  subtitle: string;
  emptyTitle: string;
  emptyDescription: string;
}

const PAGE_SIZE = 12;
const AUTO_REFRESH_INTERVAL_MS = 10 * 60 * 1000;
const STALE_FOCUS_MS = 5 * 60 * 1000;

export function CategoryArchivePage({
  category,
  excludeSeriesId,
  title,
  subtitle,
  emptyTitle,
  emptyDescription,
}: CategoryArchivePageProps) {
  const { settings } = useSettings();
  const [videos, setVideos] = useState<VideoRecord[]>([]);
  const [seriesList, setSeriesList] = useState<SeriesRecord[]>([]);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refreshNotice, setRefreshNotice] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSeriesId, setSelectedSeriesId] = useState<string>('all');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const lastLoadedAtRef = useRef(0);

  useSeoMeta({
    title: `${title} — ${settings.siteName}`,
    description: subtitle,
    canonicalPath: '/lessons',
  });

  const categoryKey = Array.isArray(category) ? category.join(',') : category;

  const loadArchive = useCallback(
    async (opts?: { forceRefresh?: boolean; silent?: boolean }) => {
      const forceRefresh = Boolean(opts?.forceRefresh);
      const silent = Boolean(opts?.silent);
      const allowed = categoryKey.split(',') as VideoCategory[];

      if (forceRefresh) {
        setRefreshing(true);
        setRefreshNotice(null);
      } else if (!silent) {
        setLoading(true);
      }

      try {
        const {
          videos: vids,
          series: sers,
          updatedAt: nextUpdated,
          refreshLimited,
        } = await fetchPublicLibrary({ forceRefresh });
        setVideos(
          vids.filter(
            (v) =>
              allowed.includes(v.category) &&
              (!excludeSeriesId || v.seriesId !== excludeSeriesId),
          ),
        );
        setSeriesList(sers);
        if (nextUpdated) setUpdatedAt(nextUpdated);
        lastLoadedAtRef.current = Date.now();
        setError(null);
        if (refreshLimited) {
          setRefreshNotice('تم عرض آخر تحديث محفوظ؛ يمكنك التحديث مجددًا بعد قليل.');
        }
      } catch {
        if (!silent) {
          setError('تعذّر تحميل المواد حاليًا. يرجى إعادة المحاولة.');
        }
      } finally {
        if (!silent) setLoading(false);
        setRefreshing(false);
      }
    },
    [categoryKey, excludeSeriesId],
  );

  useEffect(() => {
    setSelectedSeriesId('all');
    setSearchQuery('');
    setVisibleCount(PAGE_SIZE);
    void loadArchive();
  }, [loadArchive]);

  // Automatic background refresh while tab is open or when user returns to it
  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadArchive({ silent: true });
      }
    }, AUTO_REFRESH_INTERVAL_MS);

    const onVisibility = () => {
      if (
        document.visibilityState === 'visible' &&
        Date.now() - lastLoadedAtRef.current > STALE_FOCUS_MS
      ) {
        void loadArchive({ silent: true });
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [loadArchive]);

  const seriesMap = useMemo(() => {
    const map = new Map<string, string>();
    seriesList.forEach((s) => map.set(s.id, s.title));
    return map;
  }, [seriesList]);

  const availableSeriesIds = useMemo(() => {
    const set = new Set<string>();
    videos.forEach((v) => {
      if (v.seriesId && seriesMap.has(v.seriesId)) set.add(v.seriesId);
    });
    return Array.from(set);
  }, [videos, seriesMap]);

  const filtered = useMemo(() => {
    const q = normalizeArabic(searchQuery);
    return videos.filter((v) => {
      if (selectedSeriesId !== 'all' && v.seriesId !== selectedSeriesId) return false;
      if (!q) return true;
      const haystack = normalizeArabic(
        `${v.title} ${v.description} ${v.keywords} ${seriesMap.get(v.seriesId) ?? ''}`,
      );
      return haystack.includes(q);
    });
  }, [videos, searchQuery, selectedSeriesId, seriesMap]);

  const formattedUpdatedAt = useMemo(() => {
    if (!updatedAt) return null;
    try {
      return new Intl.DateTimeFormat('ar-EG', {
        hour: '2-digit',
        minute: '2-digit',
        day: 'numeric',
        month: 'short',
      }).format(new Date(updatedAt));
    } catch {
      return null;
    }
  }, [updatedAt]);

  const visibleItems = filtered.slice(0, visibleCount);
  const hasMore = filtered.length > visibleCount;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8 lg:py-16">
      <header className="border-b border-[#E5E0D6] pb-6 sm:pb-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold text-[#935649]">
              {settings.brandTagline} · تحديث تلقائي من YouTube
            </p>
            <h1 className="mt-2 font-display text-3xl font-bold text-[#11241B] sm:text-5xl">
              {title}
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#526058] sm:mt-3 sm:text-base">
              {subtitle}
            </p>
          </div>

          <button
            type="button"
            onClick={() => void loadArchive({ forceRefresh: true })}
            disabled={refreshing}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-2 self-start rounded-xl border border-[#D4CCC0] bg-white px-4 text-xs font-bold text-[#11241B] transition-colors hover:border-[#355442] hover:bg-[#F2EFE9] disabled:opacity-60 sm:self-auto"
          >
            <RefreshCw className={`h-3.5 w-3.5 text-[#355442] ${refreshing ? 'animate-spin' : ''}`} />
            <span>{refreshing ? 'جارٍ التحديث...' : 'تحديث القائمة'}</span>
          </button>
        </div>

        {/* Search & Series Filter Controls */}
        <div className="mt-6 flex flex-col gap-3 sm:mt-8 sm:flex-row sm:items-center sm:gap-4">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#717D76]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setVisibleCount(PAGE_SIZE);
              }}
              placeholder={`ابحث في ${title} بالعنوان أو الموضوع...`}
              aria-label={`البحث في ${title}`}
              className="h-11 min-h-[44px] w-full rounded-xl border border-[#D4CCC0] bg-white pl-4 pr-10 text-sm text-[#171C19] placeholder:text-[#717D76] transition-colors focus:border-[#355442] focus:outline-none"
            />
          </div>

          {availableSeriesIds.length > 0 && (
            <select
              value={selectedSeriesId}
              onChange={(e) => {
                setSelectedSeriesId(e.target.value);
                setVisibleCount(PAGE_SIZE);
              }}
              aria-label="تصفية حسب السلسلة العلمية"
              className="h-11 min-h-[44px] w-full rounded-xl border border-[#D4CCC0] bg-white px-4 text-sm text-[#171C19] transition-colors focus:border-[#355442] focus:outline-none sm:w-64"
            >
              <option value="all">جميع السلاسل والمواد المنفردة</option>
              {availableSeriesIds.map((sid) => (
                <option key={sid} value={sid}>
                  {seriesMap.get(sid)}
                </option>
              ))}
            </select>
          )}
        </div>

        {!loading && (videos.length > 0 || formattedUpdatedAt) && (
          <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#526058]">
            {videos.length > 0 && (
              <span className="tabular-nums">عدد النتائج: {filtered.length}</span>
            )}
            {formattedUpdatedAt && (
              <>
                <span aria-hidden="true">·</span>
                <span>آخر مزامنة: {formattedUpdatedAt}</span>
              </>
            )}
          </div>
        )}
      </header>

      <div className="mt-10">
        {refreshNotice && (
          <p className="mb-6 rounded-xl border border-[#C8AA76]/50 bg-[#FDF6E7] px-4 py-2.5 text-xs font-medium text-[#6E4F16]">
            {refreshNotice}
          </p>
        )}

        {error && (
          <div className="mb-6 rounded-lg border border-[#935649]/30 bg-[#935649]/5 px-5 py-4 text-sm text-[#7B4539]">
            {error}
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="overflow-hidden rounded-lg border border-[#E5E0D6] bg-white">
                <div className="aspect-video animate-pulse bg-[#EAE5DC]" />
                <div className="space-y-3 p-5">
                  <div className="h-3 w-1/3 animate-pulse rounded bg-[#EAE5DC]" />
                  <div className="h-5 w-4/5 animate-pulse rounded bg-[#EAE5DC]" />
                </div>
              </div>
            ))}
          </div>
        ) : visibleItems.length > 0 ? (
          <>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {visibleItems.map((video) => (
                <VideoCard
                  key={video.id}
                  video={video}
                  seriesTitle={seriesMap.get(video.seriesId)}
                />
              ))}
            </div>

            {hasMore && (
              <div className="mt-12 text-center">
                <button
                  type="button"
                  onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                  className="rounded-xl border border-[#11241B] bg-white px-8 py-3 text-sm font-semibold text-[#11241B] transition-all duration-200 hover:bg-[#11241B] hover:text-[#FCF1E5] active:scale-[0.98]"
                >
                  عرض المزيد ({filtered.length - visibleCount})
                </button>
              </div>
            )}
          </>
        ) : (
          <EmptyState
            title={searchQuery || selectedSeriesId !== 'all' ? 'لا توجد نتائج مطابقة' : emptyTitle}
            description={
              searchQuery || selectedSeriesId !== 'all'
                ? 'جرّب تعديل كلمات البحث أو إزالة عامل التصفية للعثور على مواد أخرى.'
                : emptyDescription
            }
            showSocialHint={!searchQuery && selectedSeriesId === 'all'}
          />
        )}
      </div>
    </div>
  );
}

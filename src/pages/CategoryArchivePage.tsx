import { useEffect, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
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
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSeriesId, setSelectedSeriesId] = useState<string>('all');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  useSeoMeta({
    title: `${title} — ${settings.siteName}`,
    description: subtitle,
    canonicalPath: '/lessons',
  });

  const categoryKey = Array.isArray(category) ? category.join(',') : category;

  useEffect(() => {
    let active = true;
    const allowed = Array.isArray(category) ? category : [category];
    setLoading(true);
    setSelectedSeriesId('all');
    setSearchQuery('');
    setVisibleCount(PAGE_SIZE);

    async function load() {
      try {
        const { videos: vids, series: sers } = await fetchPublicLibrary();
        if (!active) return;
        setVideos(
          vids.filter(
            (v) =>
              allowed.includes(v.category) &&
              (!excludeSeriesId || v.seriesId !== excludeSeriesId),
          ),
        );
        setSeriesList(sers);
        setError(null);
      } catch {
        if (!active) return;
        setError('تعذّر تحميل المواد حاليًا. يرجى إعادة المحاولة.');
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [categoryKey, excludeSeriesId]);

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

  const visibleItems = filtered.slice(0, visibleCount);
  const hasMore = filtered.length > visibleCount;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8 lg:py-16">
      <header className="border-b border-[#E5E0D6] pb-6 sm:pb-8">
        <p className="text-xs font-semibold text-[#935649]">{settings.brandTagline}</p>
        <h1 className="mt-2 font-display text-3xl font-bold text-[#11241B] sm:text-5xl">
          {title}
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#526058] sm:mt-3 sm:text-base">
          {subtitle}
        </p>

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
              className="h-11 min-h-[44px] rounded-xl border border-[#D4CCC0] bg-white px-4 text-sm text-[#171C19] transition-colors focus:border-[#355442] focus:outline-none sm:w-64"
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

        {!loading && videos.length > 0 && (
          <p className="mt-4 text-xs text-[#526058] tabular-nums">
            عدد النتائج: {filtered.length}
          </p>
        )}
      </header>

      <div className="mt-10">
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

import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { useSettings } from '../context/SettingsContext';
import { QURAN_PLAYLIST_SERIES_ID } from '../config/defaults';
import { useSeoMeta } from '../hooks/useSeoMeta';
import { fetchPublicLibrary } from '../services/contentService';
import type { SeriesRecord, VideoRecord } from '../types/content';
import { normalizeArabic } from '../lib/text';
import { VideoCard } from '../components/VideoCard';
import { SeriesCard } from '../components/SeriesCard';
import { EmptyState } from '../components/EmptyState';

type FilterScope = 'all' | 'quran' | 'lessons-sermons' | 'series';

const FILTER_OPTIONS: { id: FilterScope; label: string }[] = [
  { id: 'all', label: 'الكل' },
  { id: 'quran', label: 'القرآن الكريم' },
  { id: 'lessons-sermons', label: 'دروس وخطب' },
  { id: 'series', label: 'السلاسل العلمية' },
];

const PAGE_SIZE = 12;

export function SearchPage() {
  const { settings } = useSettings();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQuery = searchParams.get('q') ?? '';
  const initialScope = (searchParams.get('type') as FilterScope) || 'all';

  const [queryText, setQueryText] = useState(initialQuery);
  const [scope, setScope] = useState<FilterScope>(
    FILTER_OPTIONS.some((o) => o.id === initialScope) ? initialScope : 'all',
  );
  const [videos, setVideos] = useState<VideoRecord[]>([]);
  const [seriesList, setSeriesList] = useState<SeriesRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  useSeoMeta({
    title: `البحث في المكتبة — ${settings.siteName}`,
    description:
      'ابحث في تلاوات القرآن الكريم والدروس والخطب والمحاضرات والسلاسل العلمية للشيخ محمد حامد جازية.',
    canonicalPath: '/search',
  });

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const { videos: vids, series: sers } = await fetchPublicLibrary();
        if (!active) return;
        setVideos(vids);
        setSeriesList(sers);
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  const updateParams = (nextQ: string, nextScope: FilterScope) => {
    const params: Record<string, string> = {};
    if (nextQ.trim()) params.q = nextQ.trim();
    if (nextScope !== 'all') params.type = nextScope;
    setSearchParams(params, { replace: true });
  };

  const seriesMap = useMemo(() => {
    const map = new Map<string, string>();
    seriesList.forEach((s) => map.set(s.id, s.title));
    return map;
  }, [seriesList]);

  const episodeCounts = useMemo(() => {
    const counts = new Map<string, number>();
    videos.forEach((v) => {
      if (v.seriesId) counts.set(v.seriesId, (counts.get(v.seriesId) ?? 0) + 1);
    });
    return counts;
  }, [videos]);

  const normalizedQuery = normalizeArabic(queryText);

  const matchedSeries = useMemo(() => {
    if (scope !== 'all' && scope !== 'series') return [];
    if (!normalizedQuery) return scope === 'series' ? seriesList : seriesList.slice(0, 6);
    return seriesList.filter((s) =>
      normalizeArabic(`${s.title} ${s.description}`).includes(normalizedQuery),
    );
  }, [seriesList, normalizedQuery, scope]);

  const matchedVideos = useMemo(() => {
    if (scope === 'series') return [];
    return videos.filter((v) => {
      if (scope === 'quran' && v.seriesId !== QURAN_PLAYLIST_SERIES_ID) return false;
      if (scope === 'lessons-sermons' && v.seriesId === QURAN_PLAYLIST_SERIES_ID) return false;
      if (!normalizedQuery) return true;
      const haystack = normalizeArabic(
        `${v.title} ${v.description} ${v.keywords} ${seriesMap.get(v.seriesId) ?? ''}`,
      );
      return normalizedQuery.split(' ').every((word) => haystack.includes(word));
    });
  }, [videos, normalizedQuery, scope, seriesMap]);

  const visibleVideos = matchedVideos.slice(0, visibleCount);
  const totalCount = matchedVideos.length + matchedSeries.length;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8 lg:py-16">
      <header className="border-b border-[#E5E0D6] pb-6 sm:pb-8">
        <h1 className="font-display text-3xl font-bold text-[#11241B] sm:text-5xl">
          البحث في المكتبة العلمية
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-[#526058] sm:mt-3 sm:text-base">
          ابحث بالعنوان أو الموضوع أو الكلمات المفتاحية أو اسم السلسلة العلمية.
        </p>

        <div className="mt-6 flex flex-col gap-3 sm:mt-8 sm:gap-4 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#717D76]" />
            <input
              type="search"
              value={queryText}
              onChange={(e) => {
                const val = e.target.value;
                setQueryText(val);
                setVisibleCount(PAGE_SIZE);
                updateParams(val, scope);
              }}
              placeholder="اكتب كلمة البحث..."
              aria-label="كلمة البحث"
              autoFocus
              className="h-12 w-full rounded-xl border border-[#D4CCC0] bg-white pl-4 pr-12 text-base text-[#171C19] placeholder:text-[#717D76] transition-colors focus:border-[#355442] focus:outline-none"
            />
          </div>

          <div
            role="tablist"
            aria-label="تصفية حسب القسم"
            className="no-scrollbar flex flex-nowrap items-center gap-1 overflow-x-auto rounded-xl bg-[#EAE5DC] p-1"
          >
            {FILTER_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={scope === opt.id}
                onClick={() => {
                  setScope(opt.id);
                  setVisibleCount(PAGE_SIZE);
                  updateParams(queryText, opt.id);
                }}
                className={`shrink-0 whitespace-nowrap rounded-lg px-3.5 py-2.5 text-xs font-semibold transition-all duration-200 active:scale-[0.97] sm:py-2 sm:text-sm ${
                  scope === opt.id
                    ? 'bg-white text-[#11241B] shadow-sm'
                    : 'text-[#526058] hover:text-[#11241B]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {!loading && (
          <p className="mt-4 text-xs text-[#526058] tabular-nums">
            إجمالي النتائج المطابقة: {totalCount}
          </p>
        )}
      </header>

      <div className="mt-10 space-y-14">
        {loading ? (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="overflow-hidden rounded-lg border border-[#E5E0D6] bg-white">
                <div className="aspect-video animate-pulse bg-[#EAE5DC]" />
                <div className="space-y-3 p-5">
                  <div className="h-4 w-3/4 animate-pulse rounded bg-[#EAE5DC]" />
                </div>
              </div>
            ))}
          </div>
        ) : totalCount === 0 ? (
          <EmptyState
            title="لم يُعثر على نتائج مطابقة"
            description="جرّب كلمات بحث مختلفة أو اختر قسمًا آخر لاستعراض جميع المواد المنشورة."
            showSocialHint={!normalizedQuery}
          />
        ) : (
          <>
            {matchedSeries.length > 0 && (
              <section>
                <h2 className="mb-5 font-display text-2xl font-bold text-[#11241B]">
                  السلاسل العلمية ({matchedSeries.length})
                </h2>
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                  {matchedSeries.map((series) => (
                    <SeriesCard
                      key={series.id}
                      series={series}
                      episodeCount={episodeCounts.get(series.id) ?? 0}
                    />
                  ))}
                </div>
              </section>
            )}

            {visibleVideos.length > 0 && (
              <section>
                <h2 className="mb-5 font-display text-2xl font-bold text-[#11241B]">
                  المواد المرئية ({matchedVideos.length})
                </h2>
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                  {visibleVideos.map((video) => (
                    <VideoCard
                      key={video.id}
                      video={video}
                      seriesTitle={seriesMap.get(video.seriesId)}
                    />
                  ))}
                </div>

                {matchedVideos.length > visibleCount && (
                  <div className="mt-10 text-center">
                    <button
                      type="button"
                      onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                      className="rounded-xl border border-[#11241B] bg-white px-8 py-3 text-sm font-semibold text-[#11241B] transition-all duration-200 hover:bg-[#11241B] hover:text-[#FCF1E5] active:scale-[0.98]"
                    >
                      عرض المزيد ({matchedVideos.length - visibleCount})
                    </button>
                  </div>
                )}
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}

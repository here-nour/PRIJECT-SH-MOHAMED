import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RefreshCw, Search } from 'lucide-react';
import { useSettings } from '../context/SettingsContext';
import { useSeoMeta } from '../hooks/useSeoMeta';
import { fetchPublicLibrary } from '../services/contentService';
import type { SeriesRecord, VideoRecord } from '../types/content';
import { normalizeArabic } from '../lib/text';
import { SeriesCard } from '../components/SeriesCard';
import { EmptyState } from '../components/EmptyState';

const AUTO_REFRESH_INTERVAL_MS = 10 * 60 * 1000;
const STALE_FOCUS_MS = 5 * 60 * 1000;

export function SeriesListPage() {
  const { settings } = useSettings();
  const [seriesList, setSeriesList] = useState<SeriesRecord[]>([]);
  const [videos, setVideos] = useState<VideoRecord[]>([]);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refreshNotice, setRefreshNotice] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const lastLoadedAtRef = useRef(0);

  useSeoMeta({
    title: `السلاسل العلمية — ${settings.siteName}`,
    description:
      'تصفّح جميع السلاسل العلمية المرتبة بالحلقات للشيخ محمد حامد جازية: السيرة النبوية، صيد الخاطر، أولئك آبائي، قلوب مبصرة، وتأملات قرآنية.',
    canonicalPath: '/series',
  });

  const loadSeries = useCallback(async (opts?: { forceRefresh?: boolean; silent?: boolean }) => {
    const forceRefresh = Boolean(opts?.forceRefresh);
    const silent = Boolean(opts?.silent);
    if (forceRefresh) {
      setRefreshing(true);
      setRefreshNotice(null);
    } else if (!silent) {
      setLoading(true);
    }

    try {
      const { series: sers, videos: vids, updatedAt: nextUpdated, refreshLimited } =
        await fetchPublicLibrary({ forceRefresh });
      setSeriesList(sers);
      setVideos(vids);
      if (nextUpdated) setUpdatedAt(nextUpdated);
      lastLoadedAtRef.current = Date.now();
      setError(null);
      if (refreshLimited) {
        setRefreshNotice('تم عرض آخر تحديث محفوظ؛ يمكنك التحديث مجددًا بعد قليل.');
      }
    } catch {
      if (!silent) {
        setError('تعذّر تحميل السلاسل العلمية حاليًا.');
      }
    } finally {
      if (!silent) setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadSeries();
  }, [loadSeries]);

  // Automatic background refresh while tab is open or when user returns to it
  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadSeries({ silent: true });
      }
    }, AUTO_REFRESH_INTERVAL_MS);

    const onVisibility = () => {
      if (
        document.visibilityState === 'visible' &&
        Date.now() - lastLoadedAtRef.current > STALE_FOCUS_MS
      ) {
        void loadSeries({ silent: true });
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [loadSeries]);

  const episodeCounts = useMemo(() => {
    const map = new Map<string, number>();
    videos.forEach((v) => {
      if (v.seriesId) map.set(v.seriesId, (map.get(v.seriesId) ?? 0) + 1);
    });
    return map;
  }, [videos]);

  const filtered = useMemo(() => {
    const q = normalizeArabic(searchQuery);
    if (!q) return seriesList;
    return seriesList.filter((s) =>
      normalizeArabic(`${s.title} ${s.description}`).includes(q),
    );
  }, [seriesList, searchQuery]);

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

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8 lg:py-16">
      <header className="border-b border-[#E5E0D6] pb-6 sm:pb-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold text-[#935649]">
              {settings.brandTagline} · تحديث تلقائي من YouTube
            </p>
            <h1 className="mt-2 font-display text-3xl font-bold text-[#11241B] sm:text-5xl">
              السلاسل العلمية
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#526058] sm:mt-3 sm:text-base">
              مجموعة منظمة من البرامج العلمية والشروحات المتسلسلة، تُحدَّث تلقائيًا مع كل سلسلة أو حلقة جديدة تُنشر على القناة الرسمية.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void loadSeries({ forceRefresh: true })}
            disabled={refreshing}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-2 self-start rounded-xl border border-[#D4CCC0] bg-white px-4 text-xs font-bold text-[#11241B] transition-colors hover:border-[#355442] hover:bg-[#F2EFE9] disabled:opacity-60 sm:self-auto"
          >
            <RefreshCw className={`h-3.5 w-3.5 text-[#355442] ${refreshing ? 'animate-spin' : ''}`} />
            <span>{refreshing ? 'جارٍ التحديث...' : 'تحديث القائمة'}</span>
          </button>
        </div>

        <div className="relative mt-6 max-w-xl sm:mt-8">
          <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#717D76]" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث في عناوين السلاسل العلمية..."
            aria-label="البحث في السلاسل العلمية"
            className="h-11 min-h-[44px] w-full rounded-xl border border-[#D4CCC0] bg-white pl-4 pr-10 text-sm text-[#171C19] placeholder:text-[#717D76] transition-colors focus:border-[#355442] focus:outline-none"
          />
        </div>

        {!loading && (seriesList.length > 0 || formattedUpdatedAt) && (
          <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#526058]">
            {seriesList.length > 0 && (
              <span className="tabular-nums">عدد السلاسل: {filtered.length}</span>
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
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="overflow-hidden rounded-lg border border-[#E5E0D6] bg-white">
                <div className="aspect-[16/10] animate-pulse bg-[#EAE5DC]" />
                <div className="space-y-3 p-5">
                  <div className="h-3 w-1/3 animate-pulse rounded bg-[#EAE5DC]" />
                  <div className="h-5 w-3/4 animate-pulse rounded bg-[#EAE5DC]" />
                </div>
              </div>
            ))}
          </div>
        ) : filtered.length > 0 ? (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((series) => (
              <SeriesCard
                key={series.id}
                series={series}
                episodeCount={episodeCounts.get(series.id) ?? 0}
              />
            ))}
          </div>
        ) : (
          <EmptyState
            title={searchQuery ? 'لا توجد سلاسل مطابقة للبحث' : 'لا توجد سلاسل علمية منشورة بعد'}
            description={
              searchQuery
                ? 'جرّب البحث بكلمة أخرى.'
                : 'ستظهر السلاسل العلمية المرتبة هنا فور إضافتها ونشرها عبر لوحة الإدارة.'
            }
          />
        )}
      </div>
    </div>
  );
}

import { useEffect, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { useSettings } from '../context/SettingsContext';
import { useSeoMeta } from '../hooks/useSeoMeta';
import { fetchPublicLibrary } from '../services/contentService';
import type { SeriesRecord, VideoRecord } from '../types/content';
import { normalizeArabic } from '../lib/text';
import { SeriesCard } from '../components/SeriesCard';
import { EmptyState } from '../components/EmptyState';

export function SeriesListPage() {
  const { settings } = useSettings();
  const [seriesList, setSeriesList] = useState<SeriesRecord[]>([]);
  const [videos, setVideos] = useState<VideoRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  useSeoMeta({
    title: `السلاسل العلمية — ${settings.siteName}`,
    description:
      'تصفّح جميع السلاسل العلمية المرتبة بالحلقات للشيخ محمد حامد جازية: السيرة النبوية، صيد الخاطر، أولئك آبائي، قلوب مبصرة، وتأملات قرآنية.',
    canonicalPath: '/series',
  });

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const { series: sers, videos: vids } = await fetchPublicLibrary();
        if (!active) return;
        setSeriesList(sers);
        setVideos(vids);
        setError(null);
      } catch {
        if (!active) return;
        setError('تعذّر تحميل السلاسل العلمية حاليًا.');
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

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

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8 lg:py-16">
      <header className="border-b border-[#E5E0D6] pb-6 sm:pb-8">
        <p className="text-xs font-semibold text-[#935649]">{settings.brandTagline}</p>
        <h1 className="mt-2 font-display text-3xl font-bold text-[#11241B] sm:text-5xl">
          السلاسل العلمية
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#526058] sm:mt-3 sm:text-base">
          مجموعة منظمة من البرامج العلمية والشروحات المتسلسلة، مرتبة بحلقاتها لتسهيل المتابعة والدراسة.
        </p>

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
      </header>

      <div className="mt-10">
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

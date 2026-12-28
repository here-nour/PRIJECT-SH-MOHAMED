import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Download, Lock, Pause, Play, Search } from 'lucide-react';
import { useSettings } from '../context/SettingsContext';
import { useQuranAudio } from '../context/QuranAudioContext';
import {
  QURAN_PLAYLIST_SERIES_ID,
  QURAN_UNDER_REVISION,
  QURAN_UNDER_REVISION_LABEL,
  QURAN_UNDER_REVISION_MESSAGE,
} from '../config/defaults';
import { useSeoMeta } from '../hooks/useSeoMeta';
import { fetchPublicLibrary } from '../services/contentService';
import {
  QURAN_SURAHS,
  formatAudioSize,
  formatSurahDuration,
  hasMultipleVariants,
  normalizeArabicSearch,
  type QuranSurah,
} from '../data/quranSurahs';
import type { SeriesRecord, VideoRecord } from '../types/content';
import { normalizeArabic } from '../lib/text';
import { BrandLogo } from '../components/BrandLogo';
import {
  SurahVariantModal,
  triggerBothVariantsDownload,
  triggerSurahDownload,
} from '../components/SurahVariantModal';
import { trackSurahDownload } from '../services/analyticsService';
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
  const {
    currentSurah,
    isPlaying: isQuranPlaying,
    playSurah,
    getSavedSurahTime,
  } = useQuranAudio();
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
  const [variantModal, setVariantModal] = useState<{ surah: QuranSurah; mode: 'play' | 'download' } | null>(null);

  useSeoMeta({
    title: `البحث في المكتبة — ${settings.siteName}`,
    description: QURAN_UNDER_REVISION
      ? 'ابحث في الدروس والخطب والمحاضرات والسلاسل العلمية للشيخ محمد حامد جازية.'
      : 'ابحث في تلاوات القرآن الكريم والدروس والخطب والمحاضرات والسلاسل العلمية للشيخ محمد حامد جازية.',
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
  const normalizedSurahQuery = normalizeArabicSearch(queryText);

  const matchedSurahs = useMemo(() => {
    if (QURAN_UNDER_REVISION) return [];
    if (scope !== 'all' && scope !== 'quran') return [];
    if (!normalizedSurahQuery) {
      return scope === 'quran' ? QURAN_SURAHS : QURAN_SURAHS.slice(0, 6);
    }
    return QURAN_SURAHS.filter((s) => {
      const nameNorm = normalizeArabicSearch(s.name);
      const variantsText = s.variants
        ? normalizeArabicSearch(s.variants.map((v) => `${v.label} ${v.shortLabel}`).join(' '))
        : '';
      return (
        nameNorm.includes(normalizedSurahQuery) ||
        variantsText.includes(normalizedSurahQuery) ||
        String(s.number) === normalizedSurahQuery ||
        String(s.number).padStart(3, '0') === normalizedSurahQuery
      );
    });
  }, [normalizedSurahQuery, scope]);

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
  const totalCount = matchedSurahs.length + matchedVideos.length + matchedSeries.length;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8 lg:py-16">
      <header className="border-b border-[#E5E0D6] pb-6 sm:pb-8">
        <h1 className="font-display text-3xl font-bold text-[#11241B] sm:text-5xl">
          البحث في المكتبة العلمية
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-[#526058] sm:mt-3 sm:text-base">
          {QURAN_UNDER_REVISION
            ? 'ابحث في الدروس والخطب والمحاضرات والسلاسل العلمية.'
            : 'ابحث في الـ 114 سورة صوتية أو في الدروس والخطب والمحاضرات والسلاسل العلمية.'}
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
              placeholder={
                QURAN_UNDER_REVISION
                  ? 'اكتب كلمة البحث...'
                  : 'اكتب اسم سورة أو كلمة البحث...'
              }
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
        {loading && matchedSurahs.length === 0 ? (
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
          QURAN_UNDER_REVISION && scope === 'quran' ? (
            <div
              role="status"
              className="mx-auto flex max-w-2xl flex-col items-center gap-3 rounded-2xl border border-[#C8AA76]/55 bg-[#FDF6E7] px-6 py-10 text-center"
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-full border border-[#9B6D1B]/25 bg-white text-[#9B6D1B] shadow-sm">
                <Lock className="h-5 w-5" />
              </span>
              <p className="font-display text-2xl font-bold text-[#52380B]">
                قسم القرآن الكريم — {QURAN_UNDER_REVISION_LABEL}
              </p>
              <p className="text-sm leading-relaxed text-[#6E4F16]">
                {QURAN_UNDER_REVISION_MESSAGE}
              </p>
            </div>
          ) : (
            <EmptyState
              title="لم يُعثر على نتائج مطابقة"
              description="جرّب كلمات بحث مختلفة أو اختر قسمًا آخر لاستعراض جميع المواد المنشورة."
              showSocialHint={!normalizedQuery}
            />
          )
        ) : (
          <>
            {matchedSurahs.length > 0 && (
              <section>
                <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display text-2xl font-bold text-[#11241B]">
                    تلاوات المصحف المرتل ({matchedSurahs.length})
                  </h2>
                  {!normalizedSurahQuery && scope === 'all' && (
                    <Link
                      to="/quran"
                      className="text-xs font-bold text-[#355442] hover:underline"
                    >
                      عرض كل السور (114)
                    </Link>
                  )}
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {matchedSurahs.map((surah) => {
                    const isComingSoon = Boolean(surah.comingSoon);
                    const isMulti = !isComingSoon && hasMultipleVariants(surah);
                    const isCurrent = !isComingSoon && currentSurah?.number === surah.number;
                    const playingHere = isCurrent && isQuranPlaying;

                    const handlePlay = () => {
                      if (isComingSoon) return;
                      if (isMulti && !playingHere) {
                        setVariantModal({ surah, mode: 'play' });
                        return;
                      }
                      if (isMulti && currentSurah && currentSurah.number === surah.number) {
                        playSurah(currentSurah);
                        return;
                      }
                      playSurah(surah);
                    };

                    return (
                      <article
                        key={surah.number}
                        aria-disabled={isComingSoon || undefined}
                        className={`card-interactive group flex items-center gap-3 rounded-xl border p-3 transition-colors ${
                          isComingSoon
                            ? 'border-[#D4CCC0] bg-[#F2EFE9] opacity-80'
                            : isCurrent
                              ? 'border-[#355442] bg-white ring-1 ring-[#355442]/25'
                              : 'border-[#E5E0D6] bg-white hover:border-[#355442]/50'
                        }`}
                      >
                        <button
                          type="button"
                          disabled={isComingSoon}
                          onClick={handlePlay}
                          aria-label={
                            isComingSoon
                              ? `${surah.name} قريبًا`
                              : playingHere
                                ? `إيقاف ${surah.name}`
                                : `تشغيل ${surah.name}`
                          }
                          className={`relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border p-1.5 ${
                            isComingSoon
                              ? 'cursor-not-allowed border-white/10 bg-[#0B110E]'
                              : 'border-[#C8AA76]/35 bg-gradient-to-br from-[#1B3A2C] via-[#12261D] to-[#0B1711]'
                          }`}
                        >
                          <BrandLogo
                            onDark
                            className={`relative w-10 transition-opacity duration-200 ${
                              isComingSoon
                                ? 'opacity-30 grayscale'
                                : playingHere
                                  ? 'opacity-25'
                                  : 'opacity-95 group-hover:opacity-35'
                            }`}
                            alt={surah.name}
                          />
                          {!isComingSoon && (
                            <span
                              aria-hidden="true"
                              className={`absolute inset-0 flex items-center justify-center transition-opacity duration-200 ${
                                playingHere ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                              }`}
                            >
                              {playingHere ? (
                                <Pause className="h-5 w-5 fill-current text-[#E4C993]" />
                              ) : (
                                <Play className="h-5 w-5 -translate-x-0.5 fill-current text-[#E4C993]" />
                              )}
                            </span>
                          )}
                        </button>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-x-1.5 text-[11px] font-semibold text-[#587863] tabular-nums">
                            <span>سورة {surah.number}</span>
                            <span aria-hidden="true" className="text-[#D4CCC0]">·</span>
                            <span>
                              {isComingSoon
                                ? 'قريبًا'
                                : isMulti
                                  ? isCurrent && currentSurah?.variantLabel
                                    ? currentSurah.variantLabel
                                    : 'قصر · مد'
                                  : `${formatSurahDuration(surah.durationSeconds)} · ${formatAudioSize(surah.sizeBytes)}`}
                            </span>
                          </div>
                          <h3 className="mt-0.5 truncate font-display text-lg font-bold text-[#11241B]">
                            <Link
                              to={`/quran?surah=${surah.number}`}
                              className="transition-colors hover:text-[#355442]"
                            >
                              {surah.name}
                            </Link>
                          </h3>
                        </div>

                        {isComingSoon ? (
                          <span className="shrink-0 rounded-lg bg-[#3A3E3B] px-2.5 py-1.5 text-[11px] font-bold text-[#D9D3C7]">
                            قريبًا
                          </span>
                        ) : isMulti ? (
                          <button
                            type="button"
                            onClick={() => setVariantModal({ surah, mode: 'download' })}
                            aria-label={`تحميل ${surah.name}`}
                            title={`تحميل ${surah.name}`}
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#D4CCC0] bg-[#FAF8F4] text-[#355442] transition-colors hover:border-[#355442]"
                          >
                            <Download className="h-4 w-4" />
                          </button>
                        ) : (
                          <a
                            href={surah.downloadUrl}
                            download={surah.fileName}
                            onClick={() => trackSurahDownload(surah)}
                            aria-label={`تحميل ${surah.name}`}
                            title={`تحميل ${surah.name}`}
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#D4CCC0] bg-[#FAF8F4] text-[#355442] transition-colors hover:border-[#355442]"
                          >
                            <Download className="h-4 w-4" />
                          </a>
                        )}
                      </article>
                    );
                  })}
                </div>
              </section>
            )}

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

      <SurahVariantModal
        surah={variantModal?.surah ?? null}
        mode={variantModal?.mode ?? 'play'}
        activeVariantId={
          variantModal && currentSurah?.number === variantModal.surah.number
            ? currentSurah.variantId
            : null
        }
        isPlayingCurrent={
          Boolean(
            variantModal &&
              currentSurah?.number === variantModal.surah.number &&
              isQuranPlaying,
          )
        }
        getSavedTime={getSavedSurahTime}
        onSelectPlay={(resolved) => playSurah(resolved)}
        onDownloadSingle={(resolved) => triggerSurahDownload(resolved)}
        onDownloadBoth={(surah) => triggerBothVariantsDownload(surah)}
        onClose={() => setVariantModal(null)}
      />
    </div>
  );
}

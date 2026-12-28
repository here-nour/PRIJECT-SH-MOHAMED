import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, Download, Lock, Pause, Play, Star, Trash2 } from 'lucide-react';
import { useFavorites } from '../context/FavoritesContext';
import { useQuranAudio } from '../context/QuranAudioContext';
import { useSettings } from '../context/SettingsContext';
import {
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
  type QuranSurah,
} from '../data/quranSurahs';
import type { SeriesRecord, VideoRecord } from '../types/content';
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

type FilterTab = 'all' | 'surahs' | 'videos' | 'series';

export function FavoritesPage() {
  const { settings } = useSettings();
  const { videoIds, seriesIds, storageAvailable, clearAll } = useFavorites();
  const {
    currentSurah,
    isPlaying: isQuranPlaying,
    favoriteSurahs,
    playSurah,
    toggleSurahFavorite,
    getSavedSurahTime,
  } = useQuranAudio();
  const [videos, setVideos] = useState<VideoRecord[]>([]);
  const [seriesList, setSeriesList] = useState<SeriesRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<FilterTab>('all');
  const [variantModal, setVariantModal] = useState<{ surah: QuranSurah; mode: 'play' | 'download' } | null>(null);

  useSeoMeta({
    title: `المحفوظات — ${settings.siteName}`,
    description:
      'قائمة السور والدروس والسلاسل التي حفظتها للعودة إليها لاحقًا داخل متصفحك بدون الحاجة إلى حساب.',
    canonicalPath: '/favorites',
  });

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const lib = await fetchPublicLibrary();
        if (!active) return;
        setVideos(lib.videos);
        setSeriesList(lib.series);
      } catch {
        if (!active) return;
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  const seriesMap = useMemo(() => {
    const map = new Map<string, string>();
    seriesList.forEach((s) => map.set(s.id, s.title));
    return map;
  }, [seriesList]);

  const episodeCounts = useMemo(() => {
    const counts = new Map<string, number>();
    videos.forEach((v) => {
      if (v.seriesId) {
        counts.set(v.seriesId, (counts.get(v.seriesId) ?? 0) + 1);
      }
    });
    return counts;
  }, [videos]);

  const savedSurahs = useMemo(
    () => QURAN_SURAHS.filter((s) => favoriteSurahs.has(s.number)),
    [favoriteSurahs],
  );

  const savedVideos = useMemo(() => {
    const byId = new Map(videos.map((v) => [v.id, v]));
    return videoIds.map((id) => byId.get(id)).filter((v): v is VideoRecord => Boolean(v));
  }, [videos, videoIds]);

  const savedSeries = useMemo(() => {
    const byId = new Map(seriesList.map((s) => [s.id, s]));
    return seriesIds.map((id) => byId.get(id)).filter((s): s is SeriesRecord => Boolean(s));
  }, [seriesList, seriesIds]);

  const totalSaved = savedSurahs.length + savedVideos.length + savedSeries.length;
  const nonEmptyCategories =
    Number(savedSurahs.length > 0) + Number(savedVideos.length > 0) + Number(savedSeries.length > 0);

  const handleClearVideosAndSeries = () => {
    clearAll();
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5E0D6] pb-6">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#935649]">
            <Bookmark className="h-3.5 w-3.5" />
            <span>قائمة المفضلة والمشاهدة لاحقًا</span>
          </p>
          <h1 className="mt-1.5 font-display text-3xl font-bold text-[#11241B] sm:text-4xl">
            المحفوظات
          </h1>
          <p className="mt-1.5 text-sm text-[#526058]">
            السور والدروس والسلاسل التي حفظتها للعودة إليها لاحقًا — تُخزَّن محليًا في متصفحك بدون الحاجة إلى حساب.
          </p>
        </div>

        {(savedVideos.length > 0 || savedSeries.length > 0) && (
          <button
            type="button"
            onClick={handleClearVideosAndSeries}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#D4CCC0] bg-white px-4 text-xs font-semibold text-[#7B4539] transition-colors hover:border-[#935649] hover:bg-[#935649]/5"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>مسح الدروس والسلاسل</span>
          </button>
        )}
      </div>

      {!storageAvailable && (
        <div className="mt-6 rounded-xl border border-[#C8AA76]/50 bg-[#FDF6E7] px-4 py-3 text-xs leading-relaxed text-[#6E4F16]">
          التخزين المحلي في متصفحك غير متاح حاليًا (ربما بسبب وضع التصفح الخفي). يمكنك تصفح المنصة بشكل طبيعي، ولن تُحفظ العناصر بعد إغلاق الصفحة.
        </div>
      )}

      {loading && savedSurahs.length === 0 ? (
        <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div key={idx} className="overflow-hidden rounded-xl border border-[#E5E0D6] bg-white">
              <div className="aspect-video w-full animate-pulse bg-[#EAE5DC]" />
              <div className="space-y-3 p-5">
                <div className="h-4 w-2/3 animate-pulse rounded bg-[#EAE5DC]" />
                <div className="h-3 w-full animate-pulse rounded bg-[#F2EFE9]" />
              </div>
            </div>
          ))}
        </div>
      ) : totalSaved === 0 ? (
        <div className="mt-10">
          <EmptyState
            title="لم تحفظ أي مواد بعد"
            description="اضغط على أيقونة النجمة بجانب أي سورة، أو أيقونة الحفظ على أي فيديو أو سلسلة لإضافتها إلى قائمتك الشخصية."
            actionLabel="تصفّح الدروس والخطب"
            actionTo="/lessons"
            showSocialHint={false}
          />
          {!QURAN_UNDER_REVISION && (
            <div className="mt-4 flex justify-center">
              <Link
                to="/quran"
                className="text-sm font-semibold text-[#234334] hover:text-[#935649] hover:underline"
              >
                أو استمع إلى تلاوات القرآن الكريم
              </Link>
            </div>
          )}
        </div>
      ) : (
        <>
          {nonEmptyCategories > 1 && (
            <div className="mt-6 flex flex-wrap gap-2">
              {(
                [
                  { id: 'all', label: `الكل (${totalSaved})`, show: true },
                  { id: 'surahs', label: `السور المفضلة (${savedSurahs.length})`, show: savedSurahs.length > 0 },
                  { id: 'videos', label: `المواد المرئية (${savedVideos.length})`, show: savedVideos.length > 0 },
                  { id: 'series', label: `السلاسل (${savedSeries.length})`, show: savedSeries.length > 0 },
                ] as const
              )
                .filter((item) => item.show)
                .map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={`h-9 rounded-lg px-4 text-xs font-semibold tabular-nums transition-colors ${
                      tab === item.id
                        ? 'bg-[#11241B] text-[#FCF1E5]'
                        : 'border border-[#D4CCC0] bg-white text-[#526058] hover:border-[#355442] hover:text-[#11241B]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
            </div>
          )}

          {(tab === 'all' || tab === 'surahs') && savedSurahs.length > 0 && (
            <section className="mt-8">
              <h2 className="font-display text-2xl font-bold text-[#11241B]">
                السور المفضلة ({savedSurahs.length}){QURAN_UNDER_REVISION ? ` · ${QURAN_UNDER_REVISION_LABEL}` : ''}
              </h2>
              {QURAN_UNDER_REVISION && (
                <div
                  role="status"
                  className="mt-3 flex items-start gap-2.5 rounded-xl border border-[#C8AA76]/55 bg-[#FDF6E7] px-4 py-3 text-xs leading-relaxed text-[#6E4F16] sm:text-sm"
                >
                  <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#9B6D1B]" />
                  <span>{QURAN_UNDER_REVISION_MESSAGE}</span>
                </div>
              )}
              <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {savedSurahs.map((surah) => {
                  const isComingSoon = Boolean(surah.comingSoon) || QURAN_UNDER_REVISION;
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
                            {QURAN_UNDER_REVISION
                              ? QURAN_UNDER_REVISION_LABEL
                              : isComingSoon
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

                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => toggleSurahFavorite(surah.number)}
                          aria-label={`إزالة ${surah.name} من المفضلة`}
                          title="إزالة من المفضلة"
                          className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#C8AA76] bg-[#C8AA76]/20 text-[#C8AA76] transition-colors hover:bg-[#C8AA76]/30"
                        >
                          <Star className="h-4 w-4 fill-current" />
                        </button>

                        {isComingSoon ? (
                          <span className="shrink-0 rounded-lg bg-[#3A3E3B] px-2.5 py-1.5 text-[11px] font-bold text-[#D9D3C7]">
                            {QURAN_UNDER_REVISION ? QURAN_UNDER_REVISION_LABEL : 'قريبًا'}
                          </span>
                        ) : isMulti ? (
                          <button
                            type="button"
                            onClick={() => setVariantModal({ surah, mode: 'download' })}
                            aria-label={`تحميل ${surah.name}`}
                            title={`تحميل ${surah.name}`}
                            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#D4CCC0] bg-[#FAF8F4] text-[#355442] transition-colors hover:border-[#355442]"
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
                            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#D4CCC0] bg-[#FAF8F4] text-[#355442] transition-colors hover:border-[#355442]"
                          >
                            <Download className="h-4 w-4" />
                          </a>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          {(tab === 'all' || tab === 'videos') && savedVideos.length > 0 && (
            <section className={savedSurahs.length > 0 ? 'mt-12' : 'mt-8'}>
              <h2 className="font-display text-2xl font-bold text-[#11241B]">
                المواد المحفوظة ({savedVideos.length})
              </h2>
              <div className="mt-5 grid grid-cols-1 gap-4 sm:gap-6 md:grid-cols-2 lg:grid-cols-3">
                {savedVideos.map((video) => (
                  <VideoCard
                    key={video.id}
                    video={video}
                    seriesTitle={seriesMap.get(video.seriesId)}
                  />
                ))}
              </div>
            </section>
          )}

          {(tab === 'all' || tab === 'series') && savedSeries.length > 0 && (
            <section className={savedSurahs.length > 0 || savedVideos.length > 0 ? 'mt-12' : 'mt-8'}>
              <h2 className="font-display text-2xl font-bold text-[#11241B]">
                السلاسل المحفوظة ({savedSeries.length})
              </h2>
              <div className="mt-5 grid grid-cols-1 gap-4 sm:gap-6 md:grid-cols-2 lg:grid-cols-3">
                {savedSeries.map((series) => (
                  <SeriesCard
                    key={series.id}
                    series={series}
                    episodeCount={episodeCounts.get(series.id) ?? 0}
                  />
                ))}
              </div>
            </section>
          )}
        </>
      )}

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

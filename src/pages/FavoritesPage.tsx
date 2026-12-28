import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  BookOpen,
  Bookmark,
  CheckCircle2,
  Clock,
  Download,
  Film,
  History,
  Layers,
  Lock,
  Pause,
  Play,
  RotateCcw,
  Star,
  Trash2,
} from 'lucide-react';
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
  PLAYBACK_POSITIONS_CHANGE_EVENT,
  WATCHED_CHANGE_EVENT,
  clearAllVideoHistory,
  clearSingleVideoHistory,
  formatPlaybackTime,
  getAllSavedPlaybackPositions,
  getWatchedVideosMap,
} from '../lib/playbackStorage';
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
import { CATEGORY_LABELS } from '../lib/text';
import { VideoCard } from '../components/VideoCard';
import { SeriesCard } from '../components/SeriesCard';
import { EmptyState } from '../components/EmptyState';

type PageView = 'saved' | 'history';
type FilterTab = 'all' | 'surahs' | 'videos' | 'series';
type HistoryFilterType = 'all' | 'quran' | 'lessons' | 'series';
type ConfirmBulkTarget = 'all' | 'quran' | 'videos' | 'series' | null;

export function FavoritesPage() {
  const { settings } = useSettings();
  const [searchParams, setSearchParams] = useSearchParams();
  const { videoIds, seriesIds, storageAvailable, clearAll } = useFavorites();
  const {
    currentSurah,
    lastSurahNumber,
    isPlaying: isQuranPlaying,
    listenedSurahs,
    favoriteSurahs,
    savedPositions,
    playSurah,
    toggleSurahFavorite,
    getSavedSurahTime,
    clearSurahHistory,
    clearAllQuranHistory,
  } = useQuranAudio();
  const [videos, setVideos] = useState<VideoRecord[]>([]);
  const [seriesList, setSeriesList] = useState<SeriesRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<FilterTab>('all');
  const [variantModal, setVariantModal] = useState<{ surah: QuranSurah; mode: 'play' | 'download' } | null>(null);
  const [historyRefreshKey, setHistoryRefreshKey] = useState(0);
  const [confirmBulkClear, setConfirmBulkClear] = useState<ConfirmBulkTarget>(null);
  const [historyFilter, setHistoryFilter] = useState<HistoryFilterType>(() => {
    const raw = searchParams.get('filter');
    return raw === 'quran' || raw === 'lessons' || raw === 'series' ? raw : 'all';
  });

  const activeView: PageView = searchParams.get('tab') === 'history' ? 'history' : 'saved';

  const switchView = (next: PageView) => {
    setConfirmBulkClear(null);
    const params = new URLSearchParams(searchParams);
    if (next === 'history') {
      params.set('tab', 'history');
    } else {
      params.delete('tab');
    }
    setSearchParams(params, { replace: true });
  };

  useSeoMeta({
    title:
      activeView === 'history'
        ? `سجل المشاهدة والاستماع — ${settings.siteName}`
        : `المحفوظات والسجل — ${settings.siteName}`,
    description:
      'قائمة السور والدروس والسلاسل المحفوظة وإدارة سجل المشاهدة والاستماع داخل متصفحك بدون الحاجة إلى حساب.',
    canonicalPath: '/favorites',
  });

  useEffect(() => {
    const refresh = () => setHistoryRefreshKey((k) => k + 1);
    window.addEventListener(PLAYBACK_POSITIONS_CHANGE_EVENT, refresh);
    window.addEventListener(WATCHED_CHANGE_EVENT, refresh);
    return () => {
      window.removeEventListener(PLAYBACK_POSITIONS_CHANGE_EVENT, refresh);
      window.removeEventListener(WATCHED_CHANGE_EVENT, refresh);
    };
  }, []);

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

  const quranHistoryItems = useMemo(() => {
    const items: Array<{
      surah: QuranSurah;
      listened: boolean;
      isLast: boolean;
      savedTime: number;
      variantProgress: Array<{ label: string; time: number }>;
    }> = [];

    for (const surah of QURAN_SURAHS) {
      const listened = listenedSurahs.has(surah.number);
      const isLast = lastSurahNumber === surah.number;
      const variantProgress: Array<{ label: string; time: number }> = [];
      let savedTime = 0;

      if (surah.variants && surah.variants.length > 0) {
        for (const variant of surah.variants) {
          const vTime = savedPositions[`${surah.number}:${variant.id}`] ?? 0;
          const legacyTime =
            variant.id === 'qasr' && !(savedPositions[`${surah.number}:${variant.id}`] >= 5)
              ? savedPositions[String(surah.number)] ?? 0
              : 0;
          const time = Math.max(vTime, legacyTime);
          if (time >= 5) {
            variantProgress.push({ label: variant.label, time });
            if (time > savedTime) savedTime = time;
          }
        }
      } else {
        const directTime = savedPositions[String(surah.number)] ?? 0;
        if (directTime >= 5) {
          savedTime = directTime;
        }
      }

      if (listened || isLast || savedTime >= 5) {
        items.push({ surah, listened, isLast, savedTime, variantProgress });
      }
    }

    items.sort((a, b) => {
      if (a.isLast !== b.isLast) return a.isLast ? -1 : 1;
      if ((a.savedTime > 0) !== (b.savedTime > 0)) return a.savedTime > 0 ? -1 : 1;
      return a.surah.number - b.surah.number;
    });

    return items;
  }, [listenedSurahs, lastSurahNumber, savedPositions]);

  const videoHistoryData = useMemo(() => {
    void historyRefreshKey;
    const positionsMap = getAllSavedPlaybackPositions();
    const watchedMap = getWatchedVideosMap();
    const byYoutubeId = new Map(videos.map((v) => [v.youtubeVideoId, v]));

    const seenIds = new Set<string>();
    const items: Array<{
      video: VideoRecord;
      watched: boolean;
      savedTime: number;
      duration: number;
      lastActivityAt: number;
    }> = [];

    for (const [youtubeId, pos] of Object.entries(positionsMap)) {
      if (!pos || typeof pos.time !== 'number' || pos.time < 10) continue;
      const video = byYoutubeId.get(youtubeId);
      if (!video) continue;
      seenIds.add(youtubeId);
      const watchedAt = watchedMap[youtubeId] ?? 0;
      const updatedAt = typeof pos.updatedAt === 'number' ? pos.updatedAt : 0;
      items.push({
        video,
        watched: Boolean(watchedAt),
        savedTime: pos.time,
        duration: typeof pos.duration === 'number' ? pos.duration : 0,
        lastActivityAt: Math.max(updatedAt, watchedAt),
      });
    }

    for (const [youtubeId, watchedAt] of Object.entries(watchedMap)) {
      if (seenIds.has(youtubeId)) continue;
      const video = byYoutubeId.get(youtubeId);
      if (!video) continue;
      seenIds.add(youtubeId);
      items.push({
        video,
        watched: true,
        savedTime: 0,
        duration: 0,
        lastActivityAt: typeof watchedAt === 'number' ? watchedAt : 0,
      });
    }

    items.sort((a, b) => b.lastActivityAt - a.lastActivityAt);

    const rawVideoHistoryCount = new Set([
      ...Object.entries(positionsMap)
        .filter(([, pos]) => pos && typeof pos.time === 'number' && pos.time >= 10)
        .map(([id]) => id),
      ...Object.keys(watchedMap),
    ]).size;

    return { items, rawVideoHistoryCount };
  }, [videos, historyRefreshKey]);

  const seriesHistoryItems = useMemo(() => {
    const seriesById = new Map(seriesList.map((s) => [s.id, s]));
    const grouped = new Map<
      string,
      {
        series: SeriesRecord;
        totalEpisodes: number;
        watchedEpisodes: number;
        inProgressEpisodes: number;
        historyYoutubeIds: string[];
        lastActivityAt: number;
      }
    >();

    for (const item of videoHistoryData.items) {
      const sid = item.video.seriesId;
      if (!sid) continue;
      const series = seriesById.get(sid);
      if (!series) continue;
      let entry = grouped.get(sid);
      if (!entry) {
        entry = {
          series,
          totalEpisodes: episodeCounts.get(sid) ?? 0,
          watchedEpisodes: 0,
          inProgressEpisodes: 0,
          historyYoutubeIds: [],
          lastActivityAt: 0,
        };
        grouped.set(sid, entry);
      }
      entry.historyYoutubeIds.push(item.video.youtubeVideoId);
      if (item.watched) entry.watchedEpisodes += 1;
      else if (item.savedTime >= 10) entry.inProgressEpisodes += 1;
      if (item.lastActivityAt > entry.lastActivityAt) entry.lastActivityAt = item.lastActivityAt;
    }

    return Array.from(grouped.values()).sort((a, b) => b.lastActivityAt - a.lastActivityAt);
  }, [videoHistoryData.items, seriesList, episodeCounts]);

  const historyStats = useMemo(() => {
    const quranTotal = quranHistoryItems.length;
    const quranCompleted = quranHistoryItems.filter((i) => i.listened).length;
    const quranInProgress = quranHistoryItems.filter((i) => !i.listened && i.savedTime >= 5).length;

    const videoTotal = videoHistoryData.items.length;
    const videoCompleted = videoHistoryData.items.filter((i) => i.watched).length;
    const videoInProgress = videoHistoryData.items.filter((i) => !i.watched && i.savedTime >= 10).length;

    const lessonsCount = videoHistoryData.items.filter((i) => i.video.category === 'lesson').length;
    const lecturesCount = videoHistoryData.items.filter((i) => i.video.category === 'lecture').length;
    const sermonsCount = videoHistoryData.items.filter((i) => i.video.category === 'sermon').length;
    const standaloneVideosCount = videoHistoryData.items.filter((i) => !i.video.seriesId).length;
    const seriesEpisodesCount = videoHistoryData.items.filter((i) => Boolean(i.video.seriesId)).length;

    const seriesTotal = seriesHistoryItems.length;
    const totalCompleted = quranCompleted + videoCompleted;
    const totalInProgress = quranInProgress + videoInProgress;
    const combinedCategoriesTotal = quranTotal + standaloneVideosCount + seriesEpisodesCount;

    const pct = (value: number) =>
      combinedCategoriesTotal > 0 ? Math.round((value / combinedCategoriesTotal) * 100) : 0;

    return {
      quranTotal,
      quranCompleted,
      quranInProgress,
      videoTotal,
      videoCompleted,
      videoInProgress,
      lessonsCount,
      lecturesCount,
      sermonsCount,
      standaloneVideosCount,
      seriesEpisodesCount,
      seriesTotal,
      totalCompleted,
      totalInProgress,
      quranPct: pct(quranTotal),
      standalonePct: pct(standaloneVideosCount),
      seriesPct: pct(seriesEpisodesCount),
    };
  }, [quranHistoryItems, videoHistoryData.items, seriesHistoryItems]);

  const totalVideoHistoryCount = Math.max(
    videoHistoryData.items.length,
    videoHistoryData.rawVideoHistoryCount,
  );
  const totalHistory = quranHistoryItems.length + totalVideoHistoryCount;

  const handleClearVideosAndSeries = () => {
    clearAll();
  };

  const handleClearSeriesHistory = (youtubeIds: string[]) => {
    youtubeIds.forEach((ytId) => clearSingleVideoHistory(ytId));
  };

  const handleConfirmBulkAction = () => {
    if (confirmBulkClear === 'quran') {
      clearAllQuranHistory();
    } else if (confirmBulkClear === 'videos') {
      clearAllVideoHistory();
    } else if (confirmBulkClear === 'series') {
      const idsToClear = new Set<string>();
      seriesHistoryItems.forEach((entry) => {
        entry.historyYoutubeIds.forEach((ytId) => idsToClear.add(ytId));
      });
      idsToClear.forEach((ytId) => clearSingleVideoHistory(ytId));
    } else if (confirmBulkClear === 'all') {
      clearAllQuranHistory();
      clearAllVideoHistory();
    }
    setConfirmBulkClear(null);
  };

  const confirmBulkMessage =
    confirmBulkClear === 'all'
      ? 'سيتم مسح سجل القرآن والدروس والسلاسل بالكامل والبدء من الأول.'
      : confirmBulkClear === 'quran'
        ? 'سيتم مسح تقدّم السور وآخر تلاوة ومواضع التشغيل.'
        : confirmBulkClear === 'series'
          ? 'سيتم مسح سجل جميع حلقات السلاسل التي شاهدتها.'
          : 'سيتم مسح سجل مشاهدة الدروس ومواضع التوقف.';

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5E0D6] pb-6">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#935649]">
            {activeView === 'history' ? (
              <History className="h-3.5 w-3.5" />
            ) : (
              <Bookmark className="h-3.5 w-3.5" />
            )}
            <span>
              {activeView === 'history'
                ? 'التحكم في التقدّم وآخر مواضع التشغيل'
                : 'قائمة المفضلة والمشاهدة لاحقًا'}
            </span>
          </p>
          <h1 className="mt-1.5 font-display text-3xl font-bold text-[#11241B] sm:text-4xl">
            {activeView === 'history' ? 'سجل المشاهدة والاستماع' : 'المحفوظات والسجل'}
          </h1>
          <p className="mt-1.5 text-sm text-[#526058]">
            {activeView === 'history'
              ? 'يمكنك مسح السجل بالكامل والبدء من الأول، أو مسح سجل سورة أو درس محدد فقط — كل ذلك محليًا في متصفحك.'
              : 'السور والدروس والسلاسل التي حفظتها للعودة إليها لاحقًا — تُخزَّن محليًا في متصفحك بدون الحاجة إلى حساب.'}
          </p>
        </div>

        {activeView === 'saved' && (savedVideos.length > 0 || savedSeries.length > 0) && (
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

      {/* Top-level view switcher: always visible so history is accessible even when favorites is empty */}
      <div className="mt-6 flex flex-wrap items-center gap-2 border-b border-[#E5E0D6] pb-4">
        <button
          type="button"
          onClick={() => switchView('saved')}
          className={`inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-semibold transition-colors ${
            activeView === 'saved'
              ? 'bg-[#11241B] text-[#FCF1E5]'
              : 'border border-[#D4CCC0] bg-white text-[#526058] hover:border-[#355442] hover:text-[#11241B]'
          }`}
        >
          <Bookmark className="h-4 w-4" />
          <span>المحفوظات</span>
          {totalSaved > 0 && (
            <span
              className={`rounded-md px-1.5 py-0.5 text-[11px] font-bold tabular-nums ${
                activeView === 'saved'
                  ? 'bg-white/15 text-[#E4C993]'
                  : 'bg-[#F2EFE9] text-[#526058]'
              }`}
            >
              {totalSaved}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => switchView('history')}
          className={`inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-semibold transition-colors ${
            activeView === 'history'
              ? 'bg-[#11241B] text-[#FCF1E5]'
              : 'border border-[#D4CCC0] bg-white text-[#526058] hover:border-[#355442] hover:text-[#11241B]'
          }`}
        >
          <History className="h-4 w-4" />
          <span>سجل المشاهدة والاستماع</span>
          {totalHistory > 0 && (
            <span
              className={`rounded-md px-1.5 py-0.5 text-[11px] font-bold tabular-nums ${
                activeView === 'history'
                  ? 'bg-white/15 text-[#E4C993]'
                  : 'bg-[#F2EFE9] text-[#526058]'
              }`}
            >
              {totalHistory}
            </span>
          )}
        </button>
      </div>

      {!storageAvailable && (
        <div className="mt-6 rounded-xl border border-[#C8AA76]/50 bg-[#FDF6E7] px-4 py-3 text-xs leading-relaxed text-[#6E4F16]">
          التخزين المحلي في متصفحك غير متاح حاليًا (ربما بسبب وضع التصفح الخفي). يمكنك تصفح المنصة بشكل طبيعي، ولن تُحفظ العناصر بعد إغلاق الصفحة.
        </div>
      )}

      {activeView === 'history' ? (
        <div className="mt-6">
          <div className="rounded-2xl border border-[#E5E0D6] bg-white p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs leading-relaxed text-[#526058] sm:text-sm">
                مسح السجل يحذف التقدّم وآخر موضع تشغيل فقط ولا يمسح المفضلة أو المحفوظات.
              </p>

              {(quranHistoryItems.length > 0 || totalVideoHistoryCount > 0) && (
                <div className="flex flex-wrap items-center gap-2">
                  {quranHistoryItems.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setConfirmBulkClear('quran')}
                      className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors ${
                        confirmBulkClear === 'quran'
                          ? 'border-[#935649] bg-[#935649]/10 text-[#7B4539]'
                          : 'border-[#D4CCC0] bg-[#FAF8F4] text-[#526058] hover:border-[#935649] hover:text-[#7B4539]'
                      }`}
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>مسح سجل القرآن</span>
                    </button>
                  )}

                  {totalVideoHistoryCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setConfirmBulkClear('videos')}
                      className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors ${
                        confirmBulkClear === 'videos'
                          ? 'border-[#935649] bg-[#935649]/10 text-[#7B4539]'
                          : 'border-[#D4CCC0] bg-[#FAF8F4] text-[#526058] hover:border-[#935649] hover:text-[#7B4539]'
                      }`}
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>مسح سجل الدروس</span>
                    </button>
                  )}

                  {seriesHistoryItems.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setConfirmBulkClear('series')}
                      className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors ${
                        confirmBulkClear === 'series'
                          ? 'border-[#935649] bg-[#935649]/10 text-[#7B4539]'
                          : 'border-[#D4CCC0] bg-[#FAF8F4] text-[#526058] hover:border-[#935649] hover:text-[#7B4539]'
                      }`}
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>مسح سجل السلاسل</span>
                    </button>
                  )}

                  {quranHistoryItems.length > 0 && totalVideoHistoryCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setConfirmBulkClear('all')}
                      className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors ${
                        confirmBulkClear === 'all'
                          ? 'border-[#935649] bg-[#935649] text-white'
                          : 'border-[#935649]/45 bg-[#935649]/5 text-[#7B4539] hover:bg-[#935649]/10'
                      }`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>مسح السجل بالكامل</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {confirmBulkClear && (
              <div
                role="alert"
                className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#935649]/40 bg-[#935649]/5 px-4 py-3"
              >
                <p className="text-xs font-semibold text-[#7B4539] sm:text-sm">
                  {confirmBulkMessage}
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleConfirmBulkAction}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#935649] px-3.5 text-xs font-bold text-white transition-colors hover:bg-[#7B4539]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>تأكيد المسح</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmBulkClear(null)}
                    className="inline-flex h-8 items-center rounded-lg border border-[#D4CCC0] bg-white px-3.5 text-xs font-semibold text-[#526058] transition-colors hover:border-[#355442] hover:text-[#11241B]"
                  >
                    <span>إلغاء</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {loading && quranHistoryItems.length === 0 && totalVideoHistoryCount > 0 ? (
            <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 3 }).map((_, idx) => (
                <div key={idx} className="overflow-hidden rounded-xl border border-[#E5E0D6] bg-white">
                  <div className="aspect-video w-full animate-pulse bg-[#EAE5DC]" />
                  <div className="space-y-3 p-4">
                    <div className="h-4 w-2/3 animate-pulse rounded bg-[#EAE5DC]" />
                    <div className="h-3 w-1/2 animate-pulse rounded bg-[#F2EFE9]" />
                  </div>
                </div>
              ))}
            </div>
          ) : totalHistory === 0 ? (
            <div className="mt-10">
              <EmptyState
                title="لا يوجد سجل مشاهدة أو استماع حاليًا"
                description="عند الاستماع إلى السور أو مشاهدة الدروس والخطب سيظهر تقدّمك هنا لتتمكن من المتابعة أو مسح السجل في أي وقت."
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
                    أو ابدأ الاستماع إلى القرآن الكريم
                  </Link>
                </div>
              )}
            </div>
          ) : (
            <div className="mt-6 space-y-8">
              {/* Statistical Summary */}
              <section
                aria-label="ملخص إحصائي للسجل"
                className="rounded-2xl border border-[#E5E0D6] bg-white p-4 sm:p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display text-lg font-bold text-[#11241B] sm:text-xl">
                    ملخص السجل الإحصائي
                  </h2>
                  <p className="text-xs font-semibold text-[#526058] tabular-nums">
                    مكتمل: {historyStats.totalCompleted} · قيد المتابعة: {historyStats.totalInProgress}
                  </p>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
                  <div className="rounded-xl border border-[#E5E0D6] bg-[#FAF8F4] p-3.5">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#526058]">
                      <History className="h-3.5 w-3.5 text-[#355442]" />
                      <span>إجمالي المواد</span>
                    </div>
                    <p className="mt-1.5 font-display text-2xl font-bold text-[#11241B] tabular-nums">
                      {totalHistory}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#526058] tabular-nums">
                      {historyStats.totalCompleted} مكتمل · {historyStats.totalInProgress} جاري
                    </p>
                  </div>

                  <div className="rounded-xl border border-[#E5E0D6] bg-[#FAF8F4] p-3.5">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#526058]">
                      <BookOpen className="h-3.5 w-3.5 text-[#355442]" />
                      <span>القرآن الكريم</span>
                    </div>
                    <p className="mt-1.5 font-display text-2xl font-bold text-[#11241B] tabular-nums">
                      {historyStats.quranTotal}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#526058] tabular-nums">
                      {historyStats.quranCompleted} مكتملة · {historyStats.quranInProgress} جارية
                    </p>
                  </div>

                  <div className="rounded-xl border border-[#E5E0D6] bg-[#FAF8F4] p-3.5">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#526058]">
                      <Film className="h-3.5 w-3.5 text-[#935649]" />
                      <span>الدروس والخطب</span>
                    </div>
                    <p className="mt-1.5 font-display text-2xl font-bold text-[#11241B] tabular-nums">
                      {historyStats.videoTotal}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#526058] tabular-nums">
                      {historyStats.lessonsCount} درس · {historyStats.lecturesCount} محاضرة · {historyStats.sermonsCount} خطبة
                    </p>
                  </div>

                  <div className="rounded-xl border border-[#E5E0D6] bg-[#FAF8F4] p-3.5">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#526058]">
                      <Layers className="h-3.5 w-3.5 text-[#9B6D1B]" />
                      <span>السلاسل العلمية</span>
                    </div>
                    <p className="mt-1.5 font-display text-2xl font-bold text-[#11241B] tabular-nums">
                      {historyStats.seriesTotal}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#526058] tabular-nums">
                      {historyStats.seriesEpisodesCount} حلقة ضمن سلاسل
                    </p>
                  </div>
                </div>

                {/* Category Distribution Bar */}
                {historyStats.quranTotal + historyStats.standaloneVideosCount + historyStats.seriesEpisodesCount > 0 && (
                  <div className="mt-4 border-t border-[#E5E0D6] pt-4">
                    <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[#EAE5DC]">
                      {historyStats.quranTotal > 0 && (
                        <div
                          className="h-full bg-[#355442] transition-all"
                          style={{ width: `${Math.max(historyStats.quranPct, 4)}%` }}
                          title={`القرآن الكريم: ${historyStats.quranTotal}`}
                        />
                      )}
                      {historyStats.standaloneVideosCount > 0 && (
                        <div
                          className="h-full bg-[#935649] transition-all"
                          style={{ width: `${Math.max(historyStats.standalonePct, 4)}%` }}
                          title={`دروس وخطب منفردة: ${historyStats.standaloneVideosCount}`}
                        />
                      )}
                      {historyStats.seriesEpisodesCount > 0 && (
                        <div
                          className="h-full bg-[#C8AA76] transition-all"
                          style={{ width: `${Math.max(historyStats.seriesPct, 4)}%` }}
                          title={`حلقات سلاسل: ${historyStats.seriesEpisodesCount}`}
                        />
                      )}
                    </div>
                    <div className="mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[11px] font-semibold text-[#526058] tabular-nums">
                      <span className="inline-flex items-center gap-1.5">
                        <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-[#355442]" />
                        <span>القرآن ({historyStats.quranPct}%)</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-[#935649]" />
                        <span>دروس منفردة ({historyStats.standalonePct}%)</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-[#C8AA76]" />
                        <span>حلقات سلاسل ({historyStats.seriesPct}%)</span>
                      </span>
                    </div>
                  </div>
                )}
              </section>

              {/* History Type Filter */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2" role="group" aria-label="تصفية السجل حسب النوع">
                  {(
                    [
                      { id: 'all', label: 'الكل', count: totalHistory },
                      { id: 'quran', label: 'القرآن', count: historyStats.quranTotal },
                      { id: 'lessons', label: 'الدروس', count: historyStats.videoTotal },
                      { id: 'series', label: 'السلاسل', count: historyStats.seriesTotal },
                    ] as const
                  ).map((item) => {
                    const active = historyFilter === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setHistoryFilter(item.id)}
                        className={`inline-flex h-9 items-center gap-2 rounded-lg px-3.5 text-xs font-semibold tabular-nums transition-colors ${
                          active
                            ? 'bg-[#11241B] text-[#FCF1E5]'
                            : 'border border-[#D4CCC0] bg-white text-[#526058] hover:border-[#355442] hover:text-[#11241B]'
                        }`}
                      >
                        <span>{item.label}</span>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                            active
                              ? 'bg-white/15 text-[#E4C993]'
                              : 'bg-[#F2EFE9] text-[#526058]'
                          }`}
                        >
                          {item.count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {((historyFilter === 'quran' && quranHistoryItems.length === 0) ||
                (historyFilter === 'lessons' && videoHistoryData.items.length === 0 && totalVideoHistoryCount === 0) ||
                (historyFilter === 'series' && seriesHistoryItems.length === 0)) && (
                <div className="rounded-xl border border-[#E5E0D6] bg-white px-5 py-8 text-center">
                  <p className="font-display text-lg font-bold text-[#11241B]">
                    لا توجد عناصر في هذا التصنيف حاليًا
                  </p>
                  <p className="mt-1 text-xs text-[#526058]">
                    جرّب اختيار تصنيف آخر أو عرض جميع عناصر السجل.
                  </p>
                  <button
                    type="button"
                    onClick={() => setHistoryFilter('all')}
                    className="mt-4 inline-flex h-9 items-center rounded-lg border border-[#D4CCC0] bg-[#FAF8F4] px-4 text-xs font-semibold text-[#355442] transition-colors hover:border-[#355442]"
                  >
                    عرض الكل
                  </button>
                </div>
              )}

              {(historyFilter === 'all' || historyFilter === 'quran') && quranHistoryItems.length > 0 && (
                <section>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-display text-2xl font-bold text-[#11241B]">
                      سجل القرآن الكريم ({quranHistoryItems.length})
                      {QURAN_UNDER_REVISION ? ` · ${QURAN_UNDER_REVISION_LABEL}` : ''}
                    </h2>
                    {!QURAN_UNDER_REVISION && (
                      <Link
                        to="/quran"
                        className="text-xs font-semibold text-[#355442] hover:text-[#935649] hover:underline"
                      >
                        فتح صفحة المصحف
                      </Link>
                    )}
                  </div>

                  {QURAN_UNDER_REVISION && (
                    <div
                      role="status"
                      className="mt-3 flex items-start gap-2.5 rounded-xl border border-[#C8AA76]/55 bg-[#FDF6E7] px-4 py-3 text-xs leading-relaxed text-[#6E4F16] sm:text-sm"
                    >
                      <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#9B6D1B]" />
                      <span>{QURAN_UNDER_REVISION_MESSAGE}</span>
                    </div>
                  )}

                  <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {quranHistoryItems.map(({ surah, listened, isLast, savedTime, variantProgress }) => {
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
                          className={`flex items-center gap-3 rounded-xl border p-3 transition-colors ${
                            isCurrent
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
                            className={`group relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border p-1.5 ${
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
                            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] font-semibold text-[#587863] tabular-nums">
                              <span>سورة {surah.number}</span>
                              {isLast && (
                                <>
                                  <span aria-hidden="true" className="text-[#D4CCC0]">·</span>
                                  <span className="text-[#935649]">آخر تلاوة</span>
                                </>
                              )}
                            </div>
                            <h3 className="mt-0.5 truncate font-display text-lg font-bold text-[#11241B]">
                              <Link
                                to={`/quran?surah=${surah.number}`}
                                className="transition-colors hover:text-[#355442]"
                              >
                                {surah.name}
                              </Link>
                            </h3>
                            <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-[#526058]">
                              {listened && (
                                <span className="inline-flex items-center gap-1 font-semibold text-[#355442]">
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  <span>تم الاستماع</span>
                                </span>
                              )}
                              {variantProgress.length > 0 ? (
                                variantProgress.map((vp) => (
                                  <span key={vp.label} className="inline-flex items-center gap-1 tabular-nums">
                                    <Clock className="h-3 w-3 text-[#935649]" />
                                    <span>
                                      {vp.label}: {formatPlaybackTime(vp.time)}
                                    </span>
                                  </span>
                                ))
                              ) : savedTime >= 5 ? (
                                <span className="inline-flex items-center gap-1 tabular-nums">
                                  <Clock className="h-3 w-3 text-[#935649]" />
                                  <span>توقّف عند {formatPlaybackTime(savedTime)}</span>
                                </span>
                              ) : null}
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => clearSurahHistory(surah.number)}
                            title={`مسح سجل ${surah.name}`}
                            aria-label={`مسح سجل ${surah.name}`}
                            className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg border border-[#D4CCC0] bg-[#FAF8F4] px-2.5 text-xs font-semibold text-[#7B4539] transition-colors hover:border-[#935649] hover:bg-[#935649]/10"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            <span>مسح</span>
                          </button>
                        </article>
                      );
                    })}
                  </div>
                </section>
              )}

              {(historyFilter === 'all' || historyFilter === 'series') && seriesHistoryItems.length > 0 && (
                <section>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-display text-2xl font-bold text-[#11241B]">
                      سجل السلاسل العلمية ({seriesHistoryItems.length})
                    </h2>
                    <Link
                      to="/series"
                      className="text-xs font-semibold text-[#355442] hover:text-[#935649] hover:underline"
                    >
                      تصفّح السلاسل
                    </Link>
                  </div>
                  <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {seriesHistoryItems.map((entry) => {
                      const { series, totalEpisodes, watchedEpisodes, inProgressEpisodes, historyYoutubeIds } = entry;
                      const pct =
                        totalEpisodes > 0
                          ? Math.min(100, Math.round((watchedEpisodes / totalEpisodes) * 100))
                          : 0;

                      return (
                        <article
                          key={series.id}
                          className="flex items-center gap-3 rounded-xl border border-[#E5E0D6] bg-white p-3 transition-colors hover:border-[#355442]/50"
                        >
                          <Link
                            to={`/series/${series.id}`}
                            className="relative flex h-16 w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#C8AA76]/30 bg-gradient-to-br from-[#1B3A2C] via-[#12261D] to-[#0B1711]"
                          >
                            {series.coverUrl ? (
                              <img
                                src={series.coverUrl}
                                alt={series.title}
                                loading="lazy"
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <BrandLogo onDark className="w-10 opacity-90" alt={series.title} />
                            )}
                            {pct > 0 && (
                              <span
                                aria-hidden="true"
                                className="absolute inset-x-0 bottom-0 h-1 bg-black/35"
                              >
                                <span
                                  className="block h-full bg-[#C8AA76]"
                                  style={{ width: `${pct}%` }}
                                />
                              </span>
                            )}
                          </Link>

                          <div className="min-w-0 flex-1">
                            <p className="text-[11px] font-semibold text-[#935649]">
                              سلسلة علمية
                            </p>
                            <h3 className="mt-0.5 line-clamp-2 font-display text-base font-bold leading-snug text-[#11241B]">
                              <Link
                                to={`/series/${series.id}`}
                                className="transition-colors hover:text-[#355442]"
                              >
                                {series.title}
                              </Link>
                            </h3>
                            <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-[#526058] tabular-nums">
                              {watchedEpisodes > 0 && (
                                <span className="inline-flex items-center gap-1 font-semibold text-[#355442]">
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  <span>
                                    {watchedEpisodes}
                                    {totalEpisodes > 0 ? ` / ${totalEpisodes}` : ''} حلقة مكتملة
                                  </span>
                                </span>
                              )}
                              {inProgressEpisodes > 0 && (
                                <span className="inline-flex items-center gap-1">
                                  <Clock className="h-3 w-3 text-[#935649]" />
                                  <span>{inProgressEpisodes} قيد المتابعة</span>
                                </span>
                              )}
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleClearSeriesHistory(historyYoutubeIds)}
                            title={`مسح سجل سلسلة ${series.title}`}
                            aria-label={`مسح سجل سلسلة ${series.title}`}
                            className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg border border-[#D4CCC0] bg-[#FAF8F4] px-2.5 text-xs font-semibold text-[#7B4539] transition-colors hover:border-[#935649] hover:bg-[#935649]/10"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            <span>مسح</span>
                          </button>
                        </article>
                      );
                    })}
                  </div>
                </section>
              )}

              {(historyFilter === 'all' || historyFilter === 'lessons') && videoHistoryData.items.length > 0 && (
                <section>
                  <h2 className="font-display text-2xl font-bold text-[#11241B]">
                    سجل الدروس والخطب ({videoHistoryData.items.length})
                  </h2>
                  <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {videoHistoryData.items.map(({ video, watched, savedTime, duration }) => {
                      const progressPct =
                        savedTime > 0 && duration > 0
                          ? Math.min(100, Math.round((savedTime / duration) * 100))
                          : 0;
                      const seriesTitle = video.seriesId ? seriesMap.get(video.seriesId) : undefined;

                      return (
                        <article
                          key={video.id}
                          className="flex items-center gap-3 rounded-xl border border-[#E5E0D6] bg-white p-3 transition-colors hover:border-[#355442]/50"
                        >
                          <Link
                            to={`/video/${video.id}`}
                            className="relative h-16 w-24 shrink-0 overflow-hidden rounded-lg bg-[#EAE5DC]"
                          >
                            <img
                              src={video.thumbnailUrl}
                              alt={video.title}
                              loading="lazy"
                              className="h-full w-full object-cover"
                            />
                            {progressPct > 0 && (
                              <span
                                aria-hidden="true"
                                className="absolute inset-x-0 bottom-0 h-1 bg-black/35"
                              >
                                <span
                                  className="block h-full bg-[#C8AA76]"
                                  style={{ width: `${progressPct}%` }}
                                />
                              </span>
                            )}
                          </Link>

                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[11px] font-semibold text-[#587863]">
                              {CATEGORY_LABELS[video.category]}
                              {seriesTitle ? ` · ${seriesTitle}` : ''}
                            </p>
                            <h3 className="mt-0.5 line-clamp-2 font-display text-base font-bold leading-snug text-[#11241B]">
                              <Link
                                to={`/video/${video.id}`}
                                className="transition-colors hover:text-[#355442]"
                              >
                                {video.title}
                              </Link>
                            </h3>
                            <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-[#526058]">
                              {watched && (
                                <span className="inline-flex items-center gap-1 font-semibold text-[#355442]">
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  <span>تمت المشاهدة</span>
                                </span>
                              )}
                              {savedTime >= 10 && (
                                <span className="inline-flex items-center gap-1 tabular-nums">
                                  <Clock className="h-3 w-3 text-[#935649]" />
                                  <span>
                                    توقّف عند {formatPlaybackTime(savedTime)}
                                    {duration > 0 ? ` / ${formatPlaybackTime(duration)}` : ''}
                                  </span>
                                </span>
                              )}
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => clearSingleVideoHistory(video.youtubeVideoId)}
                            title={`مسح سجل ${video.title}`}
                            aria-label={`مسح سجل ${video.title}`}
                            className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg border border-[#D4CCC0] bg-[#FAF8F4] px-2.5 text-xs font-semibold text-[#7B4539] transition-colors hover:border-[#935649] hover:bg-[#935649]/10"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            <span>مسح</span>
                          </button>
                        </article>
                      );
                    })}
                  </div>
                </section>
              )}

              {!loading &&
                (historyFilter === 'all' || historyFilter === 'lessons') &&
                videoHistoryData.items.length === 0 &&
                totalVideoHistoryCount > 0 && (
                  <div className="rounded-xl border border-[#E5E0D6] bg-white px-4 py-3 text-xs text-[#526058]">
                    يوجد {totalVideoHistoryCount} عنصر في سجل المشاهدة غير متاح حاليًا في المكتبة العامة. يمكنك مسحه من زر «مسح سجل الدروس» بالأعلى.
                  </div>
                )}
            </div>
          )}
        </div>
      ) : loading && savedSurahs.length === 0 ? (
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

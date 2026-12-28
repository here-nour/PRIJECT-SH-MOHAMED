import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowUpLeft, BookOpen, Calendar, Check, Download, History, Layers, Lock, MessageSquarePlus, Pause, Play, RotateCcw, RotateCw, X } from 'lucide-react';
import { useSettings } from '../context/SettingsContext';
import { useQuranAudio } from '../context/QuranAudioContext';
import {
  QURAN_PLAYLIST_SERIES_ID,
  QURAN_UNDER_REVISION,
  QURAN_UNDER_REVISION_LABEL,
  QURAN_UNDER_REVISION_MESSAGE,
} from '../config/defaults';
import {
  QURAN_SURAHS,
  formatAudioSize,
  hasMultipleVariants,
  resolveSurahVariant,
  type QuranSurah,
} from '../data/quranSurahs';
import {
  SurahVariantModal,
  triggerBothVariantsDownload,
  triggerSurahDownload,
} from '../components/SurahVariantModal';
import { trackSurahDownload } from '../services/analyticsService';
import { useSeoMeta } from '../hooks/useSeoMeta';
import { fetchPublicLibrary } from '../services/contentService';
import type { SeriesRecord, VideoRecord } from '../types/content';
import { SEASONAL_SERIES_ID, getHijriDateInfo } from '../lib/hijri';
import { selectLessonOfTheDay } from '../lib/lessonOfTheDay';
import {
  PLAYBACK_POSITIONS_CHANGE_EVENT,
  WATCHED_CHANGE_EVENT,
  clearPlaybackPosition,
  formatPlaybackTime,
  getMostRecentSavedPosition,
} from '../lib/playbackStorage';
import { CATEGORY_LABELS, formatArabicDate } from '../lib/text';
import { BrandLogo } from '../components/BrandLogo';
import { VideoCard } from '../components/VideoCard';
import { SeriesCard } from '../components/SeriesCard';
import { FavoriteButton } from '../components/FavoriteButton';
import {
  SOCIAL_BRAND_CLASSES,
  SocialIcon,
  getSocialItems,
} from '../components/SocialIcons';
import { EmptyState } from '../components/EmptyState';
import { Reveal } from '../components/Reveal';

function SubhaIcon({ className = 'h-[18px] w-[18px]' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <circle cx="12" cy="5" r="1.4" />
      <circle cx="16.5" cy="7" r="1.4" />
      <circle cx="18.2" cy="11.5" r="1.4" />
      <circle cx="16" cy="15.8" r="1.4" />
      <circle cx="12" cy="17.5" r="1.4" />
      <circle cx="8" cy="15.8" r="1.4" />
      <circle cx="5.8" cy="11.5" r="1.4" />
      <circle cx="7.5" cy="7" r="1.4" />
      <path d="M12 18.9V21.5M10.7 21.5H13.3" />
    </svg>
  );
}

function GridSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="overflow-hidden rounded-lg border border-[#E5E0D6] bg-white"
        >
          <div className="aspect-video w-full animate-pulse bg-[#EAE5DC]" />
          <div className="space-y-3 p-5">
            <div className="h-3 w-1/3 animate-pulse rounded bg-[#EAE5DC]" />
            <div className="h-5 w-4/5 animate-pulse rounded bg-[#EAE5DC]" />
            <div className="h-4 w-full animate-pulse rounded bg-[#F2EFE9]" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function HomePage() {
  const { settings } = useSettings();
  const {
    currentSurah,
    lastSurahNumber,
    lastSurahVariant,
    isPlaying: isQuranPlaying,
    currentTime: quranTime,
    duration: quranDuration,
    listenedSurahs,
    playSurah,
    seekTo: seekQuranTo,
    seekBy: seekQuranBy,
    getSavedSurahTime,
    clearSurahHistory,
  } = useQuranAudio();
  const [videos, setVideos] = useState<VideoRecord[]>([]);
  const [seriesList, setSeriesList] = useState<SeriesRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [continueRefreshKey, setContinueRefreshKey] = useState(0);
  const [variantModal, setVariantModal] = useState<{ surah: QuranSurah; mode: 'play' | 'download' } | null>(null);

  useSeoMeta({
    title: `${settings.siteName} — ${settings.brandTagline}`,
    description: QURAN_UNDER_REVISION
      ? 'المنصة الرسمية للشيخ محمد حامد جازية: الدروس والخطب والمحاضرات، والسلاسل العلمية المرتبة على منهج القرآن والسنة.'
      : 'المنصة الرسمية للشيخ محمد حامد جازية: تلاوات المصحف المرتل، والدروس والخطب والمحاضرات، والسلاسل العلمية المرتبة على منهج القرآن والسنة.',
    canonicalPath: '/',
  });

  useEffect(() => {
    let active = true;
    let lastLoaded = 0;
    async function load(silent = false) {
      try {
        const { videos: vids, series: sers } = await fetchPublicLibrary();
        if (!active) return;
        setVideos(vids);
        setSeriesList(sers);
        lastLoaded = Date.now();
        setLoadError(null);
      } catch {
        if (!active || silent) return;
        setLoadError('تعذّر تحميل أحدث المواد العلمية حاليًا. يرجى إعادة المحاولة.');
      } finally {
        if (active && !silent) setLoading(false);
      }
    }
    void load(false);
    const onVisibility = () => {
      if (document.visibilityState === 'visible' && Date.now() - lastLoaded > 10 * 60 * 1000) {
        void load(true);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', onVisibility);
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

  const featuredSurahs = useMemo(
    () => [1, 2, 18].map((num) => QURAN_SURAHS.find((s) => s.number === num)).filter((s): s is NonNullable<typeof s> => Boolean(s)),
    [],
  );
  const nonQuranVideos = useMemo(
    () => videos.filter((v) => v.seriesId !== QURAN_PLAYLIST_SERIES_ID),
    [videos],
  );
  const hijri = useMemo(() => getHijriDateInfo(), []);
  const seasonalSeries = useMemo(
    () => seriesList.find((s) => s.id === SEASONAL_SERIES_ID) ?? null,
    [seriesList],
  );
  const seasonalVideos = useMemo(
    () =>
      videos
        .filter((v) => v.seriesId === SEASONAL_SERIES_ID)
        .sort((a, b) => a.episodeOrder - b.episodeOrder || b.publicationDate.localeCompare(a.publicationDate)),
    [videos],
  );
  const showSeasonalBanner = Boolean(hijri?.season && seasonalSeries && seasonalVideos.length > 0);

  const lessonOfTheDay = useMemo(
    () => selectLessonOfTheDay(videos, settings.featuredVideoId, new Date(), seriesList),
    [videos, settings.featuredVideoId, seriesList],
  );

  const continueWatching = useMemo(() => {
    if (videos.length === 0) return null;
    const byYoutubeId = new Map<string, VideoRecord>();
    videos.forEach((v) => {
      if (v.youtubeVideoId) byYoutubeId.set(v.youtubeVideoId, v);
    });
    const recent = getMostRecentSavedPosition(new Set(byYoutubeId.keys()));
    if (!recent) return null;
    const video = byYoutubeId.get(recent.youtubeVideoId);
    if (!video) return null;
    const progressPct =
      recent.duration > 0
        ? Math.min(98, Math.max(4, Math.round((recent.time / recent.duration) * 100)))
        : 0;
    return { video, time: recent.time, duration: recent.duration, progressPct };
  }, [videos, continueRefreshKey]);

  useEffect(() => {
    const bump = () => setContinueRefreshKey((k) => k + 1);
    window.addEventListener(PLAYBACK_POSITIONS_CHANGE_EVENT, bump);
    window.addEventListener(WATCHED_CHANGE_EVENT, bump);
    return () => {
      window.removeEventListener(PLAYBACK_POSITIONS_CHANGE_EVENT, bump);
      window.removeEventListener(WATCHED_CHANGE_EVENT, bump);
    };
  }, []);

  const continueSurah = useMemo(() => {
    if (QURAN_UNDER_REVISION) return null;
    const targetNum = currentSurah?.number ?? lastSurahNumber;
    if (!targetNum) return null;
    const base = QURAN_SURAHS.find((s) => s.number === targetNum);
    if (!base) return null;
    const resolved = resolveSurahVariant(base, currentSurah?.variantId ?? lastSurahVariant);
    const savedSec =
      currentSurah?.number === targetNum ? quranTime : getSavedSurahTime(targetNum, resolved.variantId);
    const totalSec =
      currentSurah?.number === targetNum && quranDuration > 0
        ? quranDuration
        : resolved.durationSeconds;
    const progressPct =
      totalSec > 0 && savedSec > 0
        ? Math.min(98, Math.max(3, Math.round((savedSec / totalSec) * 100)))
        : 0;
    return { surah: resolved, savedSec, totalSec, progressPct };
  }, [currentSurah, lastSurahNumber, lastSurahVariant, quranTime, quranDuration, getSavedSurahTime]);

  const lessonsAndSermons = nonQuranVideos.slice(0, 6);
  const featuredSeries = seriesList
    .filter((s) => s.id !== QURAN_PLAYLIST_SERIES_ID && (!showSeasonalBanner || s.id !== SEASONAL_SERIES_ID))
    .slice(0, 6);
  const socialItems = getSocialItems(settings);

  const companionLinks = [
    {
      to: '/series',
      title: 'السلاسل العلمية',
      desc: 'مرتّبة بالحلقات',
      icon: Layers,
    },
    {
      to: '/ask',
      title: 'اسأل الشيخ',
      desc: 'أرسل سؤالك',
      icon: MessageSquarePlus,
    },
    {
      to: '/adhkar',
      title: 'الأذكار والسبحة',
      desc: 'سبق المفردون',
      icon: SubhaIcon,
    },
  ];

  return (
    <div>
      {/* 1. Hero Section — Museum-Editorial Living Sanctuary (no stars, no box soup, no waves) */}
      <section className="hero-sanctuary relative overflow-hidden border-b border-[#234334]/80 text-[#FCF1E5]">
        {/* Continuous drifting soft aurora light & serene cathedral sunbeams */}
        <div className="hero-orb hero-orb-1" aria-hidden="true" />
        <div className="hero-orb hero-orb-2" aria-hidden="true" />
        <div className="hero-orb hero-orb-3" aria-hidden="true" />
        <div className="hero-sunbeam hero-sunbeam-1" aria-hidden="true" />
        <div className="hero-sunbeam hero-sunbeam-2" aria-hidden="true" />
        <div className="hero-grain" aria-hidden="true" />

        {/* Continuous gliding golden horizon gleam */}
        <div className="hero-edge-glow" aria-hidden="true" />

        <div className="relative z-10 mx-auto max-w-7xl px-4 pb-12 pt-10 sm:px-6 sm:pb-16 sm:pt-14 lg:px-8 lg:pb-20 lg:pt-20">
          <div className="grid grid-cols-1 items-center gap-9 sm:gap-12 lg:grid-cols-12 lg:gap-16">
            {/* Right Column: Editorial Typography + Focal CTA Pair + Open Hairline Companion Index */}
            <div className="text-center lg:col-span-7 lg:text-right">
              <p className="animate-stagger-1 text-xs font-semibold tracking-wider text-[#C8AA76] sm:text-sm">
                {settings.brandTagline}
              </p>

              <h1 className="animate-stagger-2 mt-3 font-display text-[34px] font-bold leading-[1.24] text-[#FCF1E5] sm:mt-4 sm:text-5xl lg:text-[58px]">
                {settings.siteName}
              </h1>

              <p className="animate-stagger-3 mx-auto mt-4 max-w-xl text-sm leading-loose text-[#FCF1E5]/82 sm:mt-5 sm:text-[17px] lg:mx-0">
                {settings.heroSubtitle}
              </p>

              {/* Primary Focal Actions: Quran (luminous ivory w/ gliding arrow) + Lessons (refined gold-tinted outline) */}
              <div className="animate-stagger-4 mx-auto mt-8 grid max-w-xl grid-cols-1 gap-3 sm:mt-10 sm:grid-cols-12 lg:mx-0">
                <Link
                  to="/quran"
                  className="hero-tile-sheen group flex items-center justify-between gap-4 rounded-xl bg-[#FCF1E5] px-5 py-4 text-right text-[#11241B] shadow-[0_18px_40px_-16px_rgba(0,0,0,0.45)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#F5E7D6] active:scale-[0.985] sm:col-span-7 sm:px-6"
                >
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 font-display text-[22px] font-bold leading-snug text-[#11241B]">
                      <span>القرآن الكريم</span>
                      {QURAN_UNDER_REVISION && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-[#9B6D1B]/35 bg-[#FDF6E7] px-2 py-0.5 font-sans text-[11px] font-bold text-[#6E4F16]">
                          <Lock className="h-3 w-3" />
                          <span>{QURAN_UNDER_REVISION_LABEL}</span>
                        </span>
                      )}
                    </p>
                    <p className="mt-0.5 text-xs font-medium text-[#37413C]/85">
                      {QURAN_UNDER_REVISION
                        ? 'مغلق مؤقتًا للمراجعة والضبط'
                        : 'المصحف المرتل بصوت الشيخ'}
                    </p>
                  </div>
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#11241B] text-[#FCF1E5] transition-transform duration-300 group-hover:-translate-x-1">
                    {QURAN_UNDER_REVISION ? (
                      <Lock className="h-4 w-4 text-[#E4C993]" />
                    ) : (
                      <ArrowLeft className="h-[18px] w-[18px]" />
                    )}
                  </span>
                </Link>

                <Link
                  to="/lessons"
                  className="group flex items-center justify-between gap-3 rounded-xl border border-[#FCF1E5]/28 bg-[#FCF1E5]/[0.08] px-5 py-4 text-right text-[#FCF1E5] transition-all duration-300 hover:-translate-y-0.5 hover:border-[#C8AA76]/70 hover:bg-[#FCF1E5]/[0.14] active:scale-[0.985] sm:col-span-5"
                >
                  <div className="min-w-0">
                    <p className="font-display text-[20px] font-bold leading-snug text-[#FCF1E5]">
                      دروس وخطب
                    </p>
                    <p className="mt-0.5 text-xs text-[#FCF1E5]/70">
                      المحاضرات والخطب
                    </p>
                  </div>
                  <ArrowLeft className="h-[18px] w-[18px] shrink-0 text-[#C8AA76] transition-transform duration-300 group-hover:-translate-x-1 group-hover:text-[#FCF1E5]" />
                </Link>
              </div>

              {/* Open Architectural Hairline Index for the 3 companion destinations (no nested boxes!) */}
              <nav
                aria-label="أقسام المنصة السريعة"
                className="animate-stagger-4 mx-auto mt-8 max-w-xl border-t border-[#FCF1E5]/15 pt-1 sm:mt-9 sm:grid sm:grid-cols-3 sm:divide-x sm:divide-x-reverse sm:divide-[#FCF1E5]/12 sm:pt-5 lg:mx-0"
              >
                {companionLinks.map(({ to, title, desc, icon: Icon }) => (
                  <Link
                    key={to}
                    to={to}
                    className="hero-editorial-link group flex items-center justify-between gap-3 border-b border-[#FCF1E5]/10 py-3.5 text-right transition-colors duration-200 last:border-b-0 sm:flex-col sm:items-start sm:justify-start sm:gap-1.5 sm:border-b-0 sm:px-5 sm:py-1 sm:pb-2.5 sm:first:pr-0 sm:last:pl-0"
                  >
                    <div className="flex min-w-0 items-center gap-3 sm:w-full sm:justify-between sm:gap-2">
                      <span className="flex items-center gap-2.5 text-[#FCF1E5] transition-colors group-hover:text-white">
                        <Icon className="h-[17px] w-[17px] shrink-0 text-[#C8AA76] transition-transform duration-300 group-hover:scale-110" />
                        <span className="whitespace-nowrap text-[14.5px] font-bold sm:text-[14px]">
                          {title}
                        </span>
                      </span>
                      <ArrowLeft className="hidden h-3.5 w-3.5 shrink-0 text-[#C8AA76]/70 transition-transform duration-200 group-hover:-translate-x-1 group-hover:text-[#FCF1E5] sm:block" />
                    </div>
                    <p className="hidden text-[12px] text-[#FCF1E5]/60 transition-colors group-hover:text-[#FCF1E5]/82 sm:block">
                      {desc}
                    </p>
                    <span className="flex shrink-0 items-center gap-2 text-[11.5px] text-[#FCF1E5]/60 sm:hidden">
                      <span>{desc}</span>
                      <ArrowLeft className="h-3.5 w-3.5 text-[#C8AA76]/80 transition-transform duration-200 group-hover:-translate-x-1" />
                    </span>
                  </Link>
                ))}
              </nav>
            </div>

            {/* Left Column: Dignified Arch-Framed Portrait with Seamless Warm Alabaster Lighting */}
            <div className="order-first flex flex-col items-center lg:order-last lg:col-span-5 lg:items-end">
              <div className="portrait-float relative flex flex-col items-center">
                <div className="relative">
                  {/* Soft breathing warm golden-emerald aura (no heavy CSS blur filter) */}
                  <div
                    aria-hidden="true"
                    className="hero-portrait-aura pointer-events-none absolute -inset-7 rounded-t-[999px] rounded-b-[44px]"
                  />
                  {/* Two gentle staggered expanding arch light ripples (desktop only via CSS) */}
                  <div
                    aria-hidden="true"
                    className="hero-portrait-arch-ripple pointer-events-none absolute -inset-2 rounded-t-[999px] rounded-b-[32px] border border-[#C8AA76]/32"
                  />
                  <div
                    aria-hidden="true"
                    className="hero-portrait-arch-ripple-delay pointer-events-none absolute -inset-2 rounded-t-[999px] rounded-b-[32px] border border-[#FCF1E5]/20"
                  />

                  {/* Graceful Museum Arch Portrait — white cutout blends seamlessly inside isolated surface */}
                  <div className="animate-portrait portrait-arch-mat relative flex aspect-[4/4.35] w-[204px] items-end justify-center overflow-hidden rounded-t-[999px] rounded-b-[24px] pt-4 sm:w-[260px] sm:pt-6 lg:w-[334px] lg:pt-7">
                    <img
                      src="/assets/sheikh-portrait.jpg"
                      alt={settings.sheikhName}
                      width={900}
                      height={900}
                      loading="eager"
                      decoding="async"
                      fetchPriority="high"
                      referrerPolicy="no-referrer"
                      className="block h-full w-full select-none object-contain object-bottom mix-blend-multiply"
                    />
                  </div>
                </div>

                {/* Quiet editorial name sitting directly on the emerald canvas (no duplicate tagline!) */}
                <div className="animate-stagger-3 mt-4 text-center sm:mt-5">
                  <p className="font-display text-lg font-bold text-[#FCF1E5] sm:text-xl">
                    {settings.sheikhName}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Platform Introduction Section (Editable in /admin/settings) */}
      <section className="border-b border-[#E5E0D6] bg-white">
        <Reveal className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8 lg:py-20">
          <div className="grid grid-cols-1 items-center gap-8 sm:gap-12 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <p className="text-xs font-bold text-[#935649]">
                تعريف بالمنصة
              </p>
              <h2 className="mt-2 font-display text-2xl font-bold text-[#11241B] sm:text-4xl">
                {settings.platformIntroTitle}
              </h2>
              <p className="mt-4 max-w-3xl whitespace-pre-line text-sm leading-loose text-[#37413C] sm:mt-5 sm:text-base">
                {settings.platformIntroBody}
              </p>
              {settings.biographyText && (
                <div className="mt-6 border-t border-[#E5E0D6] pt-5 sm:mt-8 sm:pt-6">
                  <h3 className="text-sm font-bold text-[#11241B]">نبذة معتمدة</h3>
                  <p className="mt-2 max-w-3xl whitespace-pre-line text-sm leading-loose text-[#526058]">
                    {settings.biographyText}
                  </p>
                </div>
              )}
            </div>
            <div className="flex justify-center lg:col-span-4 lg:justify-end">
              <div className="flex flex-col items-center rounded-2xl border border-[#E5E0D6] bg-[#FAF8F4] px-8 py-7 text-center sm:px-10 sm:py-9">
                <BrandLogo className="w-28 sm:w-36" alt={settings.siteName} />
                <div className="mt-4 h-px w-12 bg-[#D4CCC0]" />
                <p className="mt-3 text-xs font-semibold text-[#587863]">
                  {settings.siteName}
                </p>
              </div>
            </div>
          </div>
        </Reveal>
      </section>

      {/* Content Archives */}
      <div className="mx-auto max-w-7xl space-y-14 px-4 py-10 sm:space-y-20 sm:px-6 sm:py-16 lg:px-8 lg:py-20">
        {loadError && (
          <div className="rounded-xl border border-[#935649]/30 bg-[#935649]/5 px-5 py-4 text-sm text-[#7B4539]">
            {loadError}
          </div>
        )}

        {/* 2.5 Automatic Hijri Seasonal Content Surfacing (Ramadan, Eids, first 10 days of Dhul-Hijjah) */}
        {!loading && showSeasonalBanner && hijri?.season && seasonalSeries && (
          <Reveal>
            <section
              aria-labelledby="seasonal-heading"
              className="hero-sanctuary overflow-hidden rounded-2xl border border-[#C8AA76]/40 p-5 text-[#FCF1E5] shadow-lg sm:p-8 lg:p-10"
            >
              <div className="flex flex-col items-start justify-between gap-4 border-b border-[#FCF1E5]/15 pb-5 sm:flex-row sm:items-end">
                <div>
                  <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#C8AA76]">
                    <Calendar className="h-3.5 w-3.5" />
                    <span>{hijri.season.label} · {hijri.formattedAr}</span>
                  </p>
                  <h2 id="seasonal-heading" className="mt-1.5 font-display text-2xl font-bold text-[#FCF1E5] sm:text-3xl">
                    {seasonalSeries.title}
                  </h2>
                  <p className="mt-1.5 text-sm text-[#FCF1E5]/80">
                    {hijri.season.subtitle}
                  </p>
                </div>
                <Link
                  to={`/series/${seasonalSeries.id}`}
                  className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#FCF1E5] px-5 text-sm font-bold text-[#11241B] transition-colors hover:bg-[#F2E3D1] sm:w-auto sm:shrink-0"
                >
                  <span>جميع المختارات ({seasonalVideos.length})</span>
                  <ArrowLeft className="h-4 w-4" />
                </Link>
              </div>
              <div className="mt-6 grid grid-cols-1 gap-4 sm:gap-6 md:grid-cols-2 lg:grid-cols-3">
                {seasonalVideos.slice(0, 3).map((video) => (
                  <VideoCard
                    key={video.id}
                    video={video}
                    seriesTitle={seasonalSeries.title}
                    compact
                  />
                ))}
              </div>
            </section>
          </Reveal>
        )}

        {/* 2.7 Prominent Continue Listening / Watching Strip (Quran Surah + Lesson, localStorage only) */}
        {!loading && (continueSurah || continueWatching) && (
          <Reveal>
            <section
              aria-label="كمّل من حيث وقفت"
              className={`grid grid-cols-1 gap-3 sm:gap-4 ${
                continueSurah && continueWatching ? 'lg:grid-cols-2' : ''
              }`}
            >
              {continueSurah && (
                <div className="flex items-center gap-3.5 rounded-2xl border border-[#234334]/20 bg-white p-3.5 shadow-sm sm:gap-4 sm:p-4">
                  <button
                    type="button"
                    onClick={() => playSurah(continueSurah.surah)}
                    aria-label={
                      currentSurah?.number === continueSurah.surah.number && isQuranPlaying
                        ? `إيقاف ${continueSurah.surah.name}`
                        : `متابعة ${continueSurah.surah.name}`
                    }
                    className="relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#C8AA76]/40 bg-gradient-to-br from-[#1B3A2C] via-[#12261D] to-[#0B1711] text-[#FCF1E5] shadow-inner transition-transform duration-200 hover:scale-[1.03] active:scale-95 sm:h-16 sm:w-16"
                  >
                    {currentSurah?.number === continueSurah.surah.number && isQuranPlaying ? (
                      <Pause className="h-5 w-5 fill-current text-[#E4C993]" />
                    ) : (
                      <Play className="h-5 w-5 -translate-x-0.5 fill-current text-[#E4C993]" />
                    )}
                    {continueSurah.progressPct > 0 && (
                      <span className="absolute inset-x-0 bottom-0 h-1 bg-black/45" aria-hidden="true">
                        <span
                          className="block h-full bg-[#C8AA76]"
                          style={{ width: `${continueSurah.progressPct}%` }}
                        />
                      </span>
                    )}
                  </button>

                  <div className="min-w-0 flex-1">
                    <p className="inline-flex flex-wrap items-center gap-1.5 text-xs font-semibold text-[#587863]">
                      <History className="h-3.5 w-3.5 shrink-0 text-[#C8AA76]" />
                      <span>آخر تلاوة</span>
                      {continueSurah.savedSec > 2 && (
                        <>
                          <span aria-hidden="true" className="text-[#D4CCC0]">·</span>
                          <span className="text-[#7A5B21] tabular-nums">
                            {formatPlaybackTime(continueSurah.savedSec)}
                          </span>
                        </>
                      )}
                    </p>
                    <h2 className="mt-0.5 truncate font-display text-lg font-bold text-[#11241B] sm:text-xl">
                      <Link to="/quran" className="transition-colors hover:text-[#234334]">
                        {continueSurah.surah.name}
                      </Link>
                    </h2>
                    <p className="truncate text-[11.5px] text-[#526058]">
                      المصحف المرتل{continueSurah.surah.variantLabel ? ` · ${continueSurah.surah.variantLabel}` : ''}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => playSurah(continueSurah.surah)}
                      className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#11241B] px-3.5 text-xs font-bold text-[#FCF1E5] transition-colors hover:bg-[#173024] sm:px-4"
                    >
                      {currentSurah?.number === continueSurah.surah.number && isQuranPlaying ? (
                        <>
                          <Pause className="h-3.5 w-3.5 fill-current" />
                          <span>إيقاف</span>
                        </>
                      ) : (
                        <>
                          <Play className="h-3.5 w-3.5 fill-current" />
                          <span>كمّل</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        clearSurahHistory(
                          continueSurah.surah.number,
                          continueSurah.surah.variantId,
                        )
                      }
                      aria-label="إزالة من سجل التلاوات"
                      title="مسح سجل هذه السورة"
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E5E0D6] bg-[#FAF8F4] text-[#717D76] transition-colors hover:border-[#935649]/40 hover:text-[#935649]"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              )}

              {continueWatching && (
                <div className="flex flex-col gap-3 rounded-2xl border border-[#355442]/20 bg-white p-3.5 shadow-sm sm:flex-row sm:items-center sm:gap-4 sm:p-4">
                  <Link
                    to={`/video/${continueWatching.video.id}`}
                    className="group relative aspect-video w-full shrink-0 overflow-hidden rounded-xl bg-[#11241B] sm:w-28"
                    aria-label={`متابعة: ${continueWatching.video.title}`}
                  >
                    <img
                      src={continueWatching.video.thumbnailUrl}
                      alt={continueWatching.video.title}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                    />
                    <span
                      aria-hidden="true"
                      className="absolute inset-0 flex items-center justify-center bg-black/25 transition-colors group-hover:bg-black/35"
                    >
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#11241B]/90 text-[#FCF1E5] ring-1 ring-[#C8AA76]/60">
                        <Play className="h-3.5 w-3.5 -translate-x-0.5 fill-current" />
                      </span>
                    </span>
                    {continueWatching.progressPct > 0 && (
                      <span className="absolute inset-x-0 bottom-0 h-1 bg-black/45" aria-hidden="true">
                        <span
                          className="block h-full bg-[#C8AA76]"
                          style={{ width: `${continueWatching.progressPct}%` }}
                        />
                      </span>
                    )}
                  </Link>

                  <div className="min-w-0 flex-1">
                    <p className="inline-flex flex-wrap items-center gap-1.5 text-xs font-semibold text-[#587863]">
                      <History className="h-3.5 w-3.5 shrink-0 text-[#C8AA76]" />
                      <span>آخر درس</span>
                      <span aria-hidden="true" className="text-[#D4CCC0]">·</span>
                      <span className="text-[#7A5B21] tabular-nums">
                        {formatPlaybackTime(continueWatching.time)}
                      </span>
                    </p>
                    <h2
                      id="continue-watching-heading"
                      className="mt-0.5 line-clamp-1 font-display text-lg font-bold leading-snug text-[#11241B]"
                    >
                      <Link
                        to={`/video/${continueWatching.video.id}`}
                        className="transition-colors hover:text-[#234334]"
                      >
                        {continueWatching.video.title}
                      </Link>
                    </h2>
                    <p className="truncate text-[11.5px] text-[#526058]">
                      {seriesMap.get(continueWatching.video.seriesId) ||
                        CATEGORY_LABELS[continueWatching.video.category]}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center justify-end gap-1.5">
                    <Link
                      to={`/video/${continueWatching.video.id}`}
                      className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#11241B] px-3.5 text-xs font-bold text-[#FCF1E5] transition-colors hover:bg-[#173024] sm:flex-none"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      <span>متابعة</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        clearPlaybackPosition(continueWatching.video.youtubeVideoId);
                        setContinueRefreshKey((k) => k + 1);
                      }}
                      aria-label="إزالة من متابعة الاستماع"
                      title="إزالة"
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E5E0D6] bg-[#FAF8F4] text-[#717D76] transition-colors hover:border-[#935649]/40 hover:text-[#935649]"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              )}
            </section>
          </Reveal>
        )}

        {/* 2.8 Lesson of the Day (Deterministic daily pick + optional admin override) */}
        {!loading && lessonOfTheDay.video && (
          <Reveal>
            <section
              aria-labelledby="lesson-of-day-heading"
              className="overflow-hidden rounded-2xl border border-[#C8AA76]/40 bg-white shadow-sm"
            >
              <div className="grid grid-cols-1 items-center gap-0 md:grid-cols-12">
                <div className="relative md:col-span-5">
                  <Link
                    to={`/video/${lessonOfTheDay.video.id}`}
                    className="group relative block aspect-video w-full overflow-hidden bg-[#11241B] md:h-full"
                    aria-label={`مشاهدة درس اليوم: ${lessonOfTheDay.video.title}`}
                  >
                    <img
                      src={lessonOfTheDay.video.thumbnailUrl}
                      alt={lessonOfTheDay.video.title}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                    />
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-black/15 to-transparent" />
                    <span
                      aria-hidden="true"
                      className="absolute inset-0 flex items-center justify-center"
                    >
                      <span className="pulse-ring flex h-14 w-14 items-center justify-center rounded-full bg-[#11241B]/90 text-[#FCF1E5] ring-2 ring-[#C8AA76]/60 transition-transform duration-200 group-hover:scale-110">
                        <Play className="h-6 w-6 -translate-x-0.5 fill-current" />
                      </span>
                    </span>
                  </Link>
                  <div className="absolute left-3 top-3 z-10">
                    <FavoriteButton kind="video" itemId={lessonOfTheDay.video.id} variant="overlay" />
                  </div>
                </div>

                <div className="flex flex-col justify-center p-5 sm:p-7 md:col-span-7">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-bold text-[#7A5B21]">
                      <BookOpen className="h-3.5 w-3.5 text-[#C8AA76]" />
                      <span>درس اليوم</span>
                    </span>
                    <span aria-hidden="true" className="text-[#D4CCC0]">·</span>
                    <span className="text-[#526058]">
                      {lessonOfTheDay.isManualOverride ? 'مختار من الإدارة' : 'اختيار يومي متجدد'}
                    </span>
                    {hijri && (
                      <>
                        <span aria-hidden="true" className="text-[#D4CCC0]">·</span>
                        <span className="text-[#717D76]">{hijri.formattedAr}</span>
                      </>
                    )}
                  </div>

                  <h2
                    id="lesson-of-day-heading"
                    className="mt-2.5 font-display text-2xl font-bold leading-snug text-[#11241B] sm:text-3xl"
                  >
                    <Link
                      to={`/video/${lessonOfTheDay.video.id}`}
                      className="transition-colors hover:text-[#234334]"
                    >
                      {lessonOfTheDay.video.title}
                    </Link>
                  </h2>

                  <p className="mt-2 text-xs text-[#526058]">
                    {CATEGORY_LABELS[lessonOfTheDay.video.category]} ·{' '}
                    <time dateTime={lessonOfTheDay.video.publicationDate} className="tabular-nums">
                      {formatArabicDate(lessonOfTheDay.video.publicationDate)}
                    </time>
                    {seriesMap.get(lessonOfTheDay.video.seriesId)
                      ? ` · ${seriesMap.get(lessonOfTheDay.video.seriesId)}`
                      : ''}
                  </p>

                  <div className="mt-5 flex flex-wrap items-center gap-3">
                    <Link
                      to={`/video/${lessonOfTheDay.video.id}`}
                      className="btn-shimmer inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-[#11241B] px-5 text-xs font-bold text-[#FCF1E5] transition-colors hover:bg-[#173024]"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      <span>استمع وشاهد الآن</span>
                    </Link>
                    <FavoriteButton kind="video" itemId={lessonOfTheDay.video.id} variant="pill" />
                  </div>
                </div>
              </div>
            </section>
          </Reveal>
        )}

        {/* 3. Concise Editorial Quran Showcase (3 curated surahs + CTA to full 114 surah Mushaf) */}
        <Reveal>
          <section
            aria-labelledby="quran-heading"
            className="overflow-hidden rounded-2xl border border-[#E5E0D6] bg-white p-5 shadow-sm sm:p-8"
          >
            <div className="flex flex-col items-start justify-between gap-4 border-b border-[#E5E0D6] pb-5 sm:flex-row sm:items-end">
              <div className="flex flex-wrap items-center gap-2.5">
                <div>
                  <p className="text-xs font-bold text-[#587863]">المصحف المرتل · مختارات سريعة</p>
                  <h2 id="quran-heading" className="mt-1 font-display text-2xl font-bold text-[#11241B] sm:text-3xl">
                    القرآن الكريم
                  </h2>
                </div>
              </div>
              <Link
                to="/quran"
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#11241B] px-5 text-sm font-semibold text-[#FCF1E5] transition-all duration-200 hover:bg-[#173024] active:scale-[0.98] sm:w-auto sm:shrink-0"
              >
                {QURAN_UNDER_REVISION ? (
                  <>
                    <Lock className="h-4 w-4 text-[#C8AA76]" />
                    <span>{QURAN_UNDER_REVISION_LABEL}</span>
                  </>
                ) : (
                  <>
                    <span className="tabular-nums">المصحف الكامل (114 سورة)</span>
                    <ArrowLeft className="h-4 w-4" />
                  </>
                )}
              </Link>
            </div>

            {QURAN_UNDER_REVISION ? (
              <div
                role="status"
                className="mt-5 flex flex-col items-center gap-3 rounded-xl border border-[#C8AA76]/55 bg-[#FDF6E7] px-5 py-7 text-center sm:px-8 sm:py-8"
              >
                <span className="flex h-12 w-12 items-center justify-center rounded-full border border-[#9B6D1B]/25 bg-white text-[#9B6D1B] shadow-sm">
                  <Lock className="h-5 w-5" />
                </span>
                <p className="font-display text-xl font-bold text-[#52380B]">
                  قسم القرآن الكريم — {QURAN_UNDER_REVISION_LABEL}
                </p>
                <p className="max-w-2xl text-xs font-medium leading-relaxed text-[#6E4F16] sm:text-sm">
                  {QURAN_UNDER_REVISION_MESSAGE}
                </p>
              </div>
            ) : (
            <div className="mt-6 grid grid-cols-1 gap-4 sm:mt-7 sm:grid-cols-3">
              {featuredSurahs.map((surah) => {
                const isMulti = hasMultipleVariants(surah);
                const isCurrent = currentSurah?.number === surah.number;
                const playingHere = isCurrent && isQuranPlaying;
                const listened = listenedSurahs.has(surah.number);
                const cardProgressPct =
                  isCurrent && quranDuration > 0
                    ? Math.min(100, Math.max(0, (quranTime / quranDuration) * 100))
                    : 0;

                const handlePlayAction = () => {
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
                    className={`card-interactive group flex flex-col rounded-xl border bg-[#FAF8F4] p-3 transition-colors ${
                      isCurrent ? 'border-[#355442] ring-1 ring-[#355442]/25' : 'border-[#E5E0D6] hover:border-[#355442]/50'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={handlePlayAction}
                        aria-label={playingHere ? `إيقاف ${surah.name}` : `تشغيل ${surah.name}`}
                        className="relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#C8AA76]/35 bg-gradient-to-br from-[#1B3A2C] via-[#12261D] to-[#0B1711] p-1.5 shadow-inner transition-colors group-hover:border-[#C8AA76]/70"
                      >
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-1 rounded-lg border border-[#C8AA76]/20"
                        />
                        <BrandLogo
                          onDark
                          className={`relative w-11 transition-opacity duration-200 ${
                            playingHere ? 'opacity-25' : 'opacity-95 group-hover:opacity-35'
                          }`}
                          alt={surah.name}
                        />
                        <span
                          aria-hidden="true"
                          className={`absolute inset-0 flex items-center justify-center transition-opacity duration-200 ${
                            playingHere ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                          }`}
                        >
                          {playingHere ? (
                            <Pause className="h-5 w-5 fill-current text-[#E4C993] drop-shadow" />
                          ) : (
                            <Play className="h-5 w-5 -translate-x-0.5 fill-current text-[#E4C993] drop-shadow" />
                          )}
                        </span>
                      </button>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] font-semibold text-[#587863] tabular-nums">
                          {listened ? (
                            <span className="inline-flex items-center gap-0.5 text-[#355442]">
                              <Check className="h-3.5 w-3.5" />
                              <span>تم</span>
                            </span>
                          ) : (
                            <span>سورة {surah.number}</span>
                          )}
                          <span aria-hidden="true" className="text-[#D4CCC0]">·</span>
                          <span>
                            {isMulti
                              ? isCurrent && currentSurah?.variantLabel
                                ? currentSurah.variantLabel
                                : 'قصر · مد'
                              : formatAudioSize(surah.sizeBytes)}
                          </span>
                        </div>
                        <h3 className="mt-0.5 truncate font-display text-lg font-bold text-[#11241B]">
                          <button
                            type="button"
                            onClick={handlePlayAction}
                            className="transition-colors hover:text-[#234334]"
                          >
                            {surah.name}
                          </button>
                        </h3>
                      </div>

                      {QURAN_UNDER_REVISION ? (
                        <button
                          type="button"
                          disabled
                          aria-label={`تحميل ${surah.name} متوقف مؤقتًا (${QURAN_UNDER_REVISION_LABEL})`}
                          title={`التحميل متوقف مؤقتًا — ${QURAN_UNDER_REVISION_LABEL}`}
                          className="flex h-9 w-9 shrink-0 cursor-not-allowed items-center justify-center rounded-lg border border-[#E5E0D6] bg-[#F2EFE9] text-[#8E9690] opacity-70"
                        >
                          <Download className="h-4 w-4" />
                        </button>
                      ) : isMulti ? (
                        <button
                          type="button"
                          onClick={() => setVariantModal({ surah, mode: 'download' })}
                          aria-label={`تحميل ${surah.name} (اختيار النسخة)`}
                          title={`تحميل ${surah.name}`}
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#D4CCC0] bg-white text-[#355442] transition-colors hover:border-[#355442]"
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
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#D4CCC0] bg-white text-[#355442] transition-colors hover:border-[#355442]"
                        >
                          <Download className="h-4 w-4" />
                        </a>
                      )}
                    </div>

                    {isCurrent && (
                      <div className="mt-2.5 border-t border-[#E5E0D6] pt-2">
                        <div className="group/seek relative flex h-5 items-center" dir="ltr">
                          <div className="pointer-events-none h-1.5 w-full overflow-hidden rounded-full bg-[#EAE5DC]">
                            <div
                              className="h-full rounded-full bg-[#355442]"
                              style={{ width: `${cardProgressPct}%` }}
                            />
                          </div>
                          {quranDuration > 0 && (
                            <span
                              aria-hidden="true"
                              className="pointer-events-none absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[#355442] shadow-sm"
                              style={{ left: `${cardProgressPct}%` }}
                            />
                          )}
                          <input
                            type="range"
                            min={0}
                            max={quranDuration > 0 ? quranDuration : 100}
                            step={1}
                            value={quranDuration > 0 ? Math.min(quranTime, quranDuration) : 0}
                            disabled={quranDuration <= 0}
                            onChange={(e) => seekQuranTo(Number(e.target.value))}
                            aria-label={`تقديم أو تأخير ${surah.name}`}
                            className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
                          />
                        </div>
                        <div className="mt-1 flex items-center justify-between text-[10px] font-medium text-[#526058] tabular-nums" dir="ltr">
                          <span>{formatPlaybackTime(quranTime)}</span>
                          <div className="flex items-center gap-1" dir="rtl">
                            <button
                              type="button"
                              onClick={() => seekQuranBy(-15)}
                              disabled={quranDuration <= 0}
                              aria-label="تأخير 15 ثانية"
                              className="inline-flex h-5 items-center gap-0.5 rounded border border-[#D4CCC0] bg-white px-1.5 text-[10px] font-bold text-[#11241B] hover:border-[#355442] disabled:opacity-40"
                            >
                              <RotateCcw className="h-2.5 w-2.5" />
                              <span>15-</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => seekQuranBy(15)}
                              disabled={quranDuration <= 0}
                              aria-label="تقديم 15 ثانية"
                              className="inline-flex h-5 items-center gap-0.5 rounded border border-[#D4CCC0] bg-white px-1.5 text-[10px] font-bold text-[#11241B] hover:border-[#355442] disabled:opacity-40"
                            >
                              <span>15+</span>
                              <RotateCw className="h-2.5 w-2.5" />
                            </button>
                          </div>
                          <span>{quranDuration > 0 ? formatPlaybackTime(quranDuration) : '--:--'}</span>
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
            )}
          </section>
        </Reveal>

        {/* 4. Merged Lessons, Lectures & Sermons Section — دروس وخطب */}
        <Reveal>
          <section aria-labelledby="lessons-sermons-heading">
            <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#E5E0D6] pb-4">
              <div>
                <h2 id="lessons-sermons-heading" className="font-display text-2xl font-bold text-[#11241B] sm:text-3xl">
                  دروس وخطب
                </h2>
                <p className="mt-1 text-sm text-[#526058]">
                  أحدث الدروس العلمية والمحاضرات وخطب الجمعة للشيخ محمد حامد جازية في مكان واحد
                </p>
              </div>
              <Link
                to="/lessons"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#234334] transition-colors hover:text-[#935649]"
              >
                <span>جميع الدروس والخطب</span>
                <ArrowLeft className="h-4 w-4" />
              </Link>
            </div>
            <div className="mt-6 sm:mt-8">
              {loading ? (
                <GridSkeleton count={6} />
              ) : lessonsAndSermons.length > 0 ? (
                <div className="grid grid-cols-1 gap-4 sm:gap-6 md:grid-cols-2 lg:grid-cols-3">
                  {lessonsAndSermons.map((video) => (
                    <VideoCard
                      key={video.id}
                      video={video}
                      seriesTitle={seriesMap.get(video.seriesId)}
                    />
                  ))}
                </div>
              ) : (
                <EmptyState
                  title="المكتبة العلمية قيد التجهيز"
                  description="لم تُنشر مواد مرئية داخل المنصة بعد. فور نشر الدروس والخطب من لوحة الإدارة ستظهر هنا مباشرة."
                />
              )}
            </div>
          </section>
        </Reveal>

        {/* 6. Educational Series */}
        {!loading && featuredSeries.length > 0 && (
          <Reveal>
            <section aria-labelledby="series-heading">
              <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#E5E0D6] pb-4">
                <div>
                  <h2 id="series-heading" className="font-display text-2xl font-bold text-[#11241B] sm:text-3xl">
                    السلاسل العلمية
                  </h2>
                  <p className="mt-1 text-sm text-[#526058]">
                    سلاسل منهجية مرتبة بالحلقات لمتابعة متصلة
                  </p>
                </div>
                <Link
                  to="/series"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#234334] transition-colors hover:text-[#935649]"
                >
                  <span>جميع السلاسل</span>
                  <ArrowLeft className="h-4 w-4" />
                </Link>
              </div>
              <div className="mt-6 grid grid-cols-1 gap-4 sm:mt-8 sm:gap-6 md:grid-cols-2 lg:grid-cols-3">
                {featuredSeries.map((series) => (
                  <SeriesCard
                    key={series.id}
                    series={series}
                    episodeCount={episodeCounts.get(series.id) ?? 0}
                  />
                ))}
              </div>
            </section>
          </Reveal>
        )}
        {/* 7. Ask the Sheikh Invitation Banner */}
        <Reveal>
          <section
            aria-labelledby="ask-cta-heading"
            className="hero-sanctuary overflow-hidden rounded-2xl border border-[#234334] px-6 py-9 text-[#FCF1E5] shadow-lg sm:px-10 sm:py-12"
          >
            <div className="hero-orb hero-orb-1" aria-hidden="true" />
            <div className="relative flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
              <div className="max-w-xl">
                <p className="inline-flex items-center gap-2 text-xs font-bold text-[#C8AA76]">
                  <MessageSquarePlus className="h-4 w-4" />
                  <span>اسأل الشيخ</span>
                </p>
                <h2 id="ask-cta-heading" className="mt-2 font-display text-2xl font-bold text-[#FCF1E5] sm:text-3xl">
                  هل لديك سؤال علمي أو شرعي؟
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#FCF1E5]/80">
                  أرسل سؤالك بسرية تامة ليُعرض على الشيخ محمد حامد جازية وتُجاب عنه بإذن الله، كما يمكنك الاطلاع على الإجابات المنشورة.
                </p>
              </div>
              <Link
                to="/ask"
                className="btn-shimmer inline-flex h-12 w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-[#FCF1E5] px-7 text-sm font-bold text-[#11241B] transition-all duration-200 hover:bg-[#F2E3D1] active:scale-[0.98] md:w-auto"
              >
                <MessageSquarePlus className="h-4 w-4" />
                <span>أرسل سؤالك الآن</span>
              </Link>
            </div>
          </section>
        </Reveal>
      </div>

      {/* 8. Official Social Media Section */}
      {socialItems.length > 0 && (
        <section
          aria-labelledby="social-heading"
          className="border-t border-[#E5E0D6] bg-[#F2EFE9]"
        >
          <Reveal className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
            <div className="max-w-2xl">
              <h2 id="social-heading" className="font-display text-2xl font-bold text-[#11241B] sm:text-3xl">
                تابع المنصة على القنوات الرسمية
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#526058]">
                للاطلاع على المقاطع القصيرة والإعلانات وجديد الدروس فور نشرها.
              </p>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-3 sm:mt-8 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
              {socialItems.map((item) => (
                <a
                  key={item.key}
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`social-channel-card group flex items-center gap-3.5 rounded-xl border border-[#E5E0D6] bg-white px-5 py-4 ${SOCIAL_BRAND_CLASSES[item.key]}`}
                >
                  <span className="social-channel-icon flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FAF8F4] text-[#11241B]">
                    <SocialIcon name={item.key} className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="social-channel-label truncate text-sm font-bold text-[#171C19]">
                      {item.label}
                    </p>
                    <p className="truncate text-xs text-[#526058]" dir="ltr">
                      {item.handle}
                    </p>
                  </div>
                  <ArrowUpLeft className="social-channel-arrow h-4 w-4 shrink-0" aria-hidden="true" />
                </a>
              ))}
            </div>
          </Reveal>
        </section>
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

import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  FolderDown,
  Headphones,
  Loader2,
  Lock,
  Moon,
  Pause,
  Play,
  Repeat,
  Repeat1,
  RotateCcw,
  RotateCw,
  Search,
  SkipBack,
  SkipForward,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { useSettings } from '../context/SettingsContext';
import { useSeoMeta } from '../hooks/useSeoMeta';
import {
  QURAN_AVAILABLE_COUNT,
  QURAN_DATASET_PAGE_URL,
  QURAN_MADANI_COUNT,
  QURAN_MAKKI_COUNT,
  QURAN_SURAHS,
  QURAN_TOTAL_BYTES,
  QURAN_TOTAL_DURATION_SECONDS,
  formatAudioSize,
  formatSurahDuration,
  formatTotalHoursLabel,
  getSurahPositionKey,
  hasMultipleVariants,
  isValidRecitationVariant,
  normalizeArabicSearch,
  resolveSurahVariant,
  type QuranSurah,
  type RecitationVariantId,
} from '../data/quranSurahs';
import {
  QURAN_LOOP_LIMITS,
  QURAN_PLAYBACK_RATES,
  QURAN_SLEEP_MINUTES,
  useQuranAudio,
  type SleepTimerOption,
} from '../context/QuranAudioContext';
import { formatPlaybackTime } from '../lib/playbackStorage';
import { SurahShareMenu } from '../components/SurahShareMenu';
import { BrandLogo } from '../components/BrandLogo';
import {
  QURAN_UNDER_REVISION,
  QURAN_UNDER_REVISION_LABEL,
  QURAN_UNDER_REVISION_MESSAGE,
} from '../config/defaults';
import {
  SurahVariantModal,
  triggerBothVariantsDownload,
  triggerSurahDownload,
} from '../components/SurahVariantModal';
import { trackKhatmahDownload, trackSurahDownload } from '../services/analyticsService';
const VisualMushafModal = lazy(() =>
  import('../components/VisualMushafModal').then((m) => ({ default: m.VisualMushafModal })),
);

type FilterMode = 'all' | 'favorites' | 'listened' | 'makki' | 'madani';
type BaqarahDownloadChoice = 'qasr' | 'madd' | 'both';

const JUZ_OPTIONS = Array.from({ length: 30 }, (_, i) => i + 1);

export function QuranPage() {
  const { settings } = useSettings();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    currentSurah,
    lastSurahNumber,
    lastSurahVariant,
    isPlaying,
    isBuffering,
    hasError,
    currentTime,
    duration,
    repeatOne,
    playbackRate,
    listenedSurahs,
    favoriteSurahs,
    savedPositions,
    sleepTimerMode,
    sleepRemainingSeconds,
    loopStart,
    loopEnd,
    loopRepeatLimit,
    loopCompletedCount,
    playSurah,
    togglePlayPause,
    playNext,
    playPrev,
    seekTo,
    seekBy,
    toggleRepeatOne,
    setPlaybackRate,
    setSleepTimer,
    setLoopStartAt,
    setLoopEndAt,
    setLoopRepeatLimit,
    clearLoop,
    isSurahListened,
    toggleSurahListened,
    isSurahFavorite,
    toggleSurahFavorite,
    getSavedSurahTime,
    clearSurahHistory,
    clearAllQuranHistory,
  } = useQuranAudio();

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<FilterMode>('all');
  const [selectedJuz, setSelectedJuz] = useState<number>(0); // 0 = all
  const [highlightedSurah, setHighlightedSurah] = useState<number | null>(null);
  const [downloadModalOpen, setDownloadModalOpen] = useState(false);
  const [variantModal, setVariantModal] = useState<{ surah: QuranSurah; mode: 'play' | 'download'; suggestedVariant?: RecitationVariantId | null } | null>(null);
  const [baqarahDownloadChoice, setBaqarahDownloadChoice] = useState<BaqarahDownloadChoice>('qasr');
  const [sleepMenuOpen, setSleepMenuOpen] = useState(false);
  const [mushafOpen, setMushafOpen] = useState(false);
  const [confirmClearQuran, setConfirmClearQuran] = useState(false);
  const sleepWrapRef = useRef<HTMLDivElement | null>(null);

  // Batch sequential download state
  const [dlStart, setDlStart] = useState(1);
  const [dlEnd, setDlEnd] = useState(114);
  const [dlRunning, setDlRunning] = useState(false);
  const [dlCurrentIndex, setDlCurrentIndex] = useState(0);
  const [dlTotalCount, setDlTotalCount] = useState(0);
  const [dlCurrentName, setDlCurrentName] = useState('');
  const dlCancelRef = useRef(false);

  useSeoMeta({
    title: QURAN_UNDER_REVISION
      ? `القرآن الكريم (${QURAN_UNDER_REVISION_LABEL}) — ${settings.siteName}`
      : `القرآن الكريم (المصحف المرتل) — ${settings.siteName}`,
    description: QURAN_UNDER_REVISION
      ? QURAN_UNDER_REVISION_MESSAGE
      : 'استمع وحمّل القرآن الكريم كاملًا بصوت الشيخ محمد حامد جازية بجودة نقية مباشرة داخل المنصة بدون إعلانات، مع مؤقت النوم وحفظ السور المفضلة.',
    robots: QURAN_UNDER_REVISION ? 'noindex, follow' : 'index, follow',
    canonicalPath: '/quran',
  });

  useEffect(() => {
    return () => {
      dlCancelRef.current = true;
    };
  }, []);

  // Close sleep timer popover on outside click
  useEffect(() => {
    if (!sleepMenuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (sleepWrapRef.current && !sleepWrapRef.current.contains(e.target as Node)) {
        setSleepMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [sleepMenuOpen]);

  // Handle shared deep-link /quran?surah=N&variant=qasr|madd
  useEffect(() => {
    const raw = searchParams.get('surah');
    if (!raw) return;
    const num = Number(raw);
    if (!Number.isInteger(num) || num < 1 || num > 114) return;
    const rawVariant = searchParams.get('variant');
    const parsedVariant = isValidRecitationVariant(rawVariant) ? rawVariant : null;
    const targetSurah = QURAN_SURAHS.find((s) => s.number === num) ?? null;

    setFilter('all');
    setSelectedJuz(0);
    setQuery('');
    setHighlightedSurah(num);

    if (targetSurah && hasMultipleVariants(targetSurah) && parsedVariant) {
      setVariantModal({
        surah: targetSurah,
        mode: 'play',
        suggestedVariant: parsedVariant,
      });
    }

    const scrollTimer = window.setTimeout(() => {
      const card = document.getElementById(`surah-card-${num}`);
      card?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 180);
    const clearTimer = window.setTimeout(() => {
      setHighlightedSurah(null);
      const next = new URLSearchParams(searchParams);
      next.delete('surah');
      next.delete('variant');
      setSearchParams(next, { replace: true });
    }, 4000);
    return () => {
      window.clearTimeout(scrollTimer);
      window.clearTimeout(clearTimer);
    };
  }, [searchParams, setSearchParams]);

  const lastSurah = useMemo(() => {
    if (!lastSurahNumber) return null;
    const found = QURAN_SURAHS.find((s) => s.number === lastSurahNumber && !s.comingSoon);
    return found ? resolveSurahVariant(found, lastSurahVariant) : null;
  }, [lastSurahNumber, lastSurahVariant]);

  const filteredSurahs = useMemo(() => {
    const q = normalizeArabicSearch(query);
    return QURAN_SURAHS.filter((s) => {
      if (filter === 'favorites' && !favoriteSurahs.has(s.number)) return false;
      if (filter === 'listened' && !listenedSurahs.has(s.number)) return false;
      if (filter === 'makki' && s.revelation !== 'makki') return false;
      if (filter === 'madani' && s.revelation !== 'madani') return false;
      if (selectedJuz > 0 && (selectedJuz < s.juzStart || selectedJuz > s.juzEnd)) return false;
      if (!q) return true;
      const normalizedName = normalizeArabicSearch(s.name);
      return (
        normalizedName.includes(q) ||
        String(s.number) === q ||
        String(s.number).padStart(3, '0') === q
      );
    });
  }, [query, filter, selectedJuz, listenedSurahs, favoriteSurahs]);

  const listenedCount = useMemo(
    () => QURAN_SURAHS.filter((s) => listenedSurahs.has(s.number)).length,
    [listenedSurahs],
  );
  const favoritesCount = useMemo(
    () => QURAN_SURAHS.filter((s) => favoriteSurahs.has(s.number)).length,
    [favoriteSurahs],
  );
  const listenedPercent = Math.round((listenedCount / QURAN_AVAILABLE_COUNT) * 100);
  const hasAnyQuranHistory =
    listenedCount > 0 ||
    lastSurahNumber !== null ||
    Object.values(savedPositions).some((t) => typeof t === 'number' && t >= 5);

  const dlSafeStart = Math.max(1, Math.min(114, dlStart));
  const dlSafeEnd = Math.max(dlSafeStart, Math.min(114, dlEnd));
  const dlIncludesBaqarah = dlSafeStart <= 2 && dlSafeEnd >= 2;

  const batchTargets = useMemo(() => {
    const out: QuranSurah[] = [];
    for (const s of QURAN_SURAHS) {
      if (s.comingSoon) continue;
      if (s.number < dlSafeStart || s.number > dlSafeEnd) continue;
      if (hasMultipleVariants(s) && s.variants) {
        if (baqarahDownloadChoice === 'both') {
          for (const v of s.variants) {
            out.push(resolveSurahVariant(s, v.id));
          }
        } else {
          out.push(resolveSurahVariant(s, baqarahDownloadChoice === 'madd' ? 'madd' : 'qasr'));
        }
      } else {
        out.push(s);
      }
    }
    return out;
  }, [dlSafeStart, dlSafeEnd, baqarahDownloadChoice]);

  const batchTotalBytes = useMemo(
    () => batchTargets.reduce((sum, item) => sum + item.sizeBytes, 0),
    [batchTargets],
  );

  const startBatchDownload = async (targets: QuranSurah[]) => {
    if (targets.length === 0) return;

    const uniqueNumbers = new Set(targets.map((s) => s.number));
    const isFullKhatmah = uniqueNumbers.size >= 114;
    if (isFullKhatmah) {
      trackKhatmahDownload();
    }
    const trackedInBatch = new Set<number>();

    dlCancelRef.current = false;
    setDlRunning(true);
    setDlTotalCount(targets.length);
    setDlCurrentIndex(0);

    for (let i = 0; i < targets.length; i++) {
      if (dlCancelRef.current) break;
      const surah = targets[i];
      setDlCurrentIndex(i + 1);
      setDlCurrentName(
        surah.variantLabel ? `${surah.name} — ${surah.variantLabel}` : surah.name,
      );

      const alreadyTracked = isFullKhatmah || trackedInBatch.has(surah.number);
      trackedInBatch.add(surah.number);
      triggerSurahDownload(surah, { skipTracking: alreadyTracked });

      if (i < targets.length - 1) {
        await new Promise((resolve) => window.setTimeout(resolve, 1400));
      }
    }

    setDlRunning(false);
    if (!dlCancelRef.current) {
      setDlCurrentName('');
    }
  };

  const stopBatchDownload = () => {
    dlCancelRef.current = true;
    setDlRunning(false);
  };

  const handleHeroPlay = () => {
    const firstPlayable = QURAN_SURAHS.find((s) => !s.comingSoon) ?? QURAN_SURAHS[0];
    const target: QuranSurah = lastSurah ?? firstPlayable;
    playSurah(target);
  };

  const selectSleep = (opt: SleepTimerOption) => {
    setSleepTimer(opt);
    setSleepMenuOpen(false);
  };

  const sleepActive = sleepTimerMode !== 'off';
  const effectiveDuration = duration > 0 ? duration : currentSurah?.durationSeconds ?? 0;
  const progressPct =
    effectiveDuration > 0 ? Math.min(100, Math.max(0, (currentTime / effectiveDuration) * 100)) : 0;
  const loopActive = loopStart !== null && loopEnd !== null && loopEnd > loopStart + 1;
  const loopStartPct =
    effectiveDuration > 0 && loopStart !== null
      ? Math.min(100, Math.max(0, (loopStart / effectiveDuration) * 100))
      : 0;
  const loopEndPct =
    effectiveDuration > 0 && loopEnd !== null
      ? Math.min(100, Math.max(0, (loopEnd / effectiveDuration) * 100))
      : 0;

  if (QURAN_UNDER_REVISION) {
    return (
      <div>
        <section className="hero-sanctuary border-b border-[#234334] text-[#FCF1E5]">
          <div className="hero-orb hero-orb-1" aria-hidden="true" />
          <div className="hero-orb hero-orb-2" aria-hidden="true" />

          <div className="relative mx-auto max-w-4xl px-4 py-16 text-center sm:px-6 sm:py-24 lg:px-8">
            <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-2xl border border-[#C8AA76]/45 bg-gradient-to-br from-[#1B3A2C] via-[#11241B] to-[#09140E] p-4 shadow-2xl sm:h-28 sm:w-28">
              <BrandLogo onDark className="w-16 sm:w-20" alt={settings.sheikhName} />
            </div>

            <p className="mt-6 inline-flex items-center gap-2 rounded-full border border-[#C8AA76]/45 bg-[#C8AA76]/15 px-4 py-1.5 text-xs font-bold text-[#F3D9A6]">
              <Lock className="h-3.5 w-3.5" />
              <span>{QURAN_UNDER_REVISION_LABEL}</span>
            </p>

            <h1 className="mt-4 font-display text-3xl font-bold leading-tight text-[#FCF1E5] sm:text-5xl">
              القرآن الكريم
            </h1>

            <div
              role="status"
              className="mx-auto mt-6 max-w-2xl rounded-2xl border border-[#C8AA76]/45 bg-[#0D1E16]/75 px-5 py-5 text-center shadow-lg backdrop-blur-sm sm:px-7 sm:py-6"
            >
              <p className="inline-flex items-center gap-2 text-xs font-bold text-[#E8CFA0] sm:text-sm">
                <AlertCircle className="h-4 w-4 shrink-0 text-[#C8AA76]" />
                <span>إشعار هام لمستخدمي المنصة</span>
              </p>
              <p className="mt-2.5 text-sm leading-loose text-[#FCF1E5]/90 sm:text-base">
                {QURAN_UNDER_REVISION_MESSAGE}
              </p>
              <p className="mt-2 text-xs leading-relaxed text-[#FCF1E5]/70 sm:text-sm">
                نشكركم على تفهّمكم وحسن تعاونكم.
              </p>
            </div>

            <div className="mt-9 flex flex-col justify-center gap-3 sm:flex-row sm:flex-wrap">
              <Link
                to="/"
                className="btn-shimmer inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-[#FCF1E5] px-7 text-sm font-bold text-[#11241B] transition-colors hover:bg-[#F2E3D1]"
              >
                <span>العودة للرئيسية</span>
              </Link>
              <Link
                to="/lessons"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-[#FCF1E5]/30 px-6 text-sm font-semibold text-[#FCF1E5] transition-colors hover:border-[#C8AA76]/70 hover:bg-[#173024]"
              >
                <span>دروس وخطب</span>
              </Link>
              <Link
                to="/series"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-[#FCF1E5]/30 px-6 text-sm font-semibold text-[#FCF1E5] transition-colors hover:border-[#C8AA76]/70 hover:bg-[#173024]"
              >
                <span>السلاسل العلمية</span>
              </Link>
              <Link
                to="/adhkar"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-[#FCF1E5]/30 px-6 text-sm font-semibold text-[#FCF1E5] transition-colors hover:border-[#C8AA76]/70 hover:bg-[#173024]"
              >
                <span>الأذكار والسبحة</span>
              </Link>
            </div>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div>
      {/* Hero Banner */}
      <section className="hero-sanctuary border-b border-[#234334] text-[#FCF1E5]">
        <div className="hero-orb hero-orb-1" aria-hidden="true" />
        <div className="hero-orb hero-orb-2" aria-hidden="true" />

        <div className="relative mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8 lg:py-16">
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-12">
            <div className="text-center lg:col-span-8 lg:text-right">
              <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#C8AA76]">
                <Headphones className="h-3.5 w-3.5" />
                <span>
                  المصحف المرتل · صوت فقط{QURAN_UNDER_REVISION ? ` · ${QURAN_UNDER_REVISION_LABEL}` : ''}
                </span>
              </p>

              <h1 className="mt-2.5 font-display text-3xl font-bold leading-tight text-[#FCF1E5] sm:text-5xl">
                القرآن الكريم
              </h1>

              <p className="mx-auto mt-3 max-w-2xl text-sm leading-loose text-[#FCF1E5]/85 sm:text-base lg:mx-0">
                تلاوة عطرة بصوت {settings.sheikhName} — {QURAN_AVAILABLE_COUNT} سورة متاحة الآن{' '}
                {QURAN_UNDER_REVISION
                  ? '(القسم تحت التعديل والمراجعة مؤقتًا).'
                  : 'للاستماع المباشر أو التحميل الفردي والكامل بدون إعلانات.'}
              </p>

              <div className="mt-4 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-[#FCF1E5]/70 lg:justify-start">
                <span className="tabular-nums">{QURAN_AVAILABLE_COUNT} سورة متاحة</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{formatTotalHoursLabel(QURAN_TOTAL_DURATION_SECONDS)}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{formatAudioSize(QURAN_TOTAL_BYTES)}</span>
              </div>

              <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:justify-center lg:justify-start">
                <button
                  type="button"
                  onClick={handleHeroPlay}
                  className="btn-shimmer inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-[#FCF1E5] px-6 text-sm font-bold text-[#11241B] transition-all duration-200 hover:bg-[#F2E3D1] active:scale-[0.98]"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>
                    {lastSurah && lastSurah.number !== 1
                      ? `متابعة الاستماع: ${lastSurah.name}${
                          lastSurah.variantLabel ? ` (${lastSurah.variantLabel})` : ''
                        }`
                      : 'ابدأ الاستماع من سورة الفاتحة'}
                  </span>
                </button>

                {QURAN_UNDER_REVISION ? (
                  <button
                    type="button"
                    disabled
                    title={QURAN_UNDER_REVISION_MESSAGE}
                    className="inline-flex h-12 cursor-not-allowed items-center justify-center gap-2 rounded-xl border border-[#C8AA76]/45 bg-[#C8AA76]/12 px-6 text-sm font-semibold text-[#E8CFA0]/90 opacity-85"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0 text-[#C8AA76]" />
                    <span>التحميل متوقف ({QURAN_UNDER_REVISION_LABEL})</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setDownloadModalOpen(true)}
                    className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-[#FCF1E5]/30 px-6 text-sm font-semibold text-[#FCF1E5] transition-all duration-200 hover:border-[#FCF1E5]/60 hover:bg-[#173024] active:scale-[0.98]"
                  >
                    <FolderDown className="h-4 w-4 text-[#C8AA76]" />
                    <span>تحميل المصحف كامل</span>
                  </button>
                )}

                <Link
                  to="/tahajjud"
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-[#C8AA76]/40 bg-[#C8AA76]/10 px-6 text-sm font-semibold text-[#FCF1E5] transition-all duration-200 hover:border-[#C8AA76]/75 hover:bg-[#C8AA76]/20 active:scale-[0.98]"
                >
                  <Moon className="h-4 w-4 text-[#C8AA76]" />
                  <span>تلاوات التهجد</span>
                </Link>
              </div>
            </div>

            <div className="order-first flex justify-center lg:order-last lg:col-span-4 lg:justify-end">
              <div className="relative flex aspect-square w-40 flex-col items-center justify-center overflow-hidden rounded-2xl border border-[#C8AA76]/40 bg-gradient-to-br from-[#1B3A2C] via-[#11241B] to-[#09140E] p-5 text-center shadow-2xl sm:w-48 lg:w-56">
                <div className="pointer-events-none absolute inset-2.5 rounded-xl border border-[#C8AA76]/25" />
                <svg
                  aria-hidden="true"
                  viewBox="0 0 120 120"
                  className="pointer-events-none absolute h-[86%] w-[86%] text-[#C8AA76]/[0.10]"
                  fill="none"
                >
                  <rect x="24" y="24" width="72" height="72" stroke="currentColor" strokeWidth="1.2" />
                  <rect
                    x="24"
                    y="24"
                    width="72"
                    height="72"
                    stroke="currentColor"
                    strokeWidth="1.2"
                    transform="rotate(45 60 60)"
                  />
                  <circle cx="60" cy="60" r="46" stroke="currentColor" strokeWidth="0.9" strokeDasharray="3 4" />
                </svg>
                <div className="relative z-10 flex flex-col items-center">
                  <BrandLogo
                    onDark
                    className="w-28 sm:w-32 lg:w-40"
                    alt={settings.sheikhName}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        {QURAN_UNDER_REVISION && (
          <div
            role="status"
            className="mb-6 flex items-start gap-3 rounded-2xl border border-[#C8AA76]/60 bg-[#FDF6E7] px-4 py-3.5 text-sm leading-relaxed text-[#6E4F16] shadow-sm sm:px-5 sm:py-4"
          >
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#9B6D1B]" />
            <div>
              <p className="font-bold text-[#52380B]">
                قسم القرآن الكريم — {QURAN_UNDER_REVISION_LABEL}
              </p>
              <p className="mt-0.5 text-xs sm:text-sm">{QURAN_UNDER_REVISION_MESSAGE}</p>
            </div>
          </div>
        )}

        {/* Inline Active Audio Player */}
        {currentSurah && (
          <section
            id="quran-top-player"
            aria-label="المشغل الصوتي الحالي"
            className="mb-8 rounded-2xl border border-[#355442]/30 bg-white p-4 shadow-sm sm:p-6"
          >
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
              <div className="relative mx-auto flex h-24 w-24 shrink-0 flex-col items-center justify-center overflow-hidden rounded-2xl border border-[#C8AA76]/45 bg-gradient-to-br from-[#1B3A2C] via-[#11241B] to-[#0A1610] p-2 shadow-inner sm:mx-0 sm:h-28 sm:w-28">
                <div className="pointer-events-none absolute inset-1.5 rounded-xl border border-[#C8AA76]/20" />
                <BrandLogo
                  onDark
                  className="relative z-10 w-16 sm:w-20"
                  alt={currentSurah.name}
                />
                {isPlaying && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-2 inset-x-0 z-10 flex items-end justify-center gap-0.5"
                  >
                    <span className="eq-bar eq-bar-1" />
                    <span className="eq-bar eq-bar-2" />
                    <span className="eq-bar eq-bar-3" />
                  </span>
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-[#587863] tabular-nums">
                      السورة رقم {currentSurah.number} ·{' '}
                      {currentSurah.revelation === 'makki' ? 'مكية' : 'مدنية'}
                      {currentSurah.variantLabel ? ` · ${currentSurah.variantLabel}` : ''} ·{' '}
                      {formatSurahDuration(currentSurah.durationSeconds)} ·{' '}
                      {formatAudioSize(currentSurah.sizeBytes)}
                    </p>
                    <h2 className="mt-0.5 font-display text-2xl font-bold text-[#11241B] sm:text-3xl">
                      {currentSurah.name}
                    </h2>
                    {currentSurah.number !== 9 && (
                      <p className="mt-1 font-quran text-base text-[#355442] sm:text-lg">
                        بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
                      </p>
                    )}
                    {hasMultipleVariants(currentSurah) && currentSurah.variants && (
                      <div
                        role="group"
                        aria-label="اختيار نسخة التلاوة"
                        className="mt-2 inline-flex rounded-lg border border-[#D4CCC0] bg-[#FAF8F4] p-0.5"
                      >
                        {currentSurah.variants.map((variant) => {
                          const active = currentSurah.variantId === variant.id;
                          return (
                            <button
                              key={variant.id}
                              type="button"
                              aria-pressed={active}
                              onClick={() => {
                                if (!active) {
                                  playSurah(resolveSurahVariant(currentSurah, variant.id));
                                }
                              }}
                              className={`h-8 rounded-md px-3 text-xs font-bold transition-colors ${
                                active
                                  ? 'bg-[#11241B] text-[#FCF1E5] shadow-sm'
                                  : 'text-[#526058] hover:text-[#11241B]'
                              }`}
                            >
                              {variant.label}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setMushafOpen(true)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#EA580C]/70 bg-[#EA580C] px-3.5 text-xs font-bold text-white shadow-sm transition-colors hover:bg-[#C2410C]"
                    >
                      <BookOpen className="h-3.5 w-3.5" />
                      <span>فتح المصحف</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleSurahFavorite(currentSurah.number)}
                      aria-pressed={isSurahFavorite(currentSurah.number)}
                      title={
                        isSurahFavorite(currentSurah.number)
                          ? 'إزالة من المفضلة'
                          : 'إضافة للمفضلة'
                      }
                      className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors ${
                        isSurahFavorite(currentSurah.number)
                          ? 'border-[#C8AA76] bg-[#C8AA76]/20 text-[#7A5B21]'
                          : 'border-[#D4CCC0] bg-[#FAF8F4] text-[#526058] hover:border-[#C8AA76] hover:text-[#11241B]'
                      }`}
                    >
                      <Star
                        className={`h-3.5 w-3.5 ${
                          isSurahFavorite(currentSurah.number)
                            ? 'fill-[#C8AA76] text-[#C8AA76]'
                            : ''
                        }`}
                      />
                      <span>{isSurahFavorite(currentSurah.number) ? 'مفضلة' : 'مفضلة'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleSurahListened(currentSurah.number)}
                      aria-pressed={isSurahListened(currentSurah.number)}
                      className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors ${
                        isSurahListened(currentSurah.number)
                          ? 'border-[#355442] bg-[#355442] text-[#FCF1E5]'
                          : 'border-[#D4CCC0] bg-[#FAF8F4] text-[#526058] hover:border-[#355442] hover:text-[#11241B]'
                      }`}
                    >
                      <CheckCircle2
                        className={`h-3.5 w-3.5 ${
                          isSurahListened(currentSurah.number) ? 'text-[#C8AA76]' : ''
                        }`}
                      />
                      <span>
                        {isSurahListened(currentSurah.number) ? 'تم الاستماع' : 'كمسموعة'}
                      </span>
                    </button>

                    <SurahShareMenu
                      surah={currentSurah}
                      sheikhName={settings.sheikhName}
                      compact={false}
                    />

                    {QURAN_UNDER_REVISION ? (
                      <button
                        type="button"
                        disabled
                        title={QURAN_UNDER_REVISION_MESSAGE}
                        className="inline-flex h-9 cursor-not-allowed items-center gap-1.5 rounded-lg border border-[#E5E0D6] bg-[#F2EFE9] px-3 text-xs font-semibold text-[#7E8680] opacity-80"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>{QURAN_UNDER_REVISION_LABEL}</span>
                      </button>
                    ) : hasMultipleVariants(currentSurah) ? (
                      <button
                        type="button"
                        onClick={() => setVariantModal({ surah: currentSurah, mode: 'download' })}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#D4CCC0] bg-[#FAF8F4] px-3 text-xs font-semibold text-[#11241B] transition-colors hover:border-[#355442]"
                      >
                        <Download className="h-3.5 w-3.5 text-[#355442]" />
                        <span>تحميل</span>
                      </button>
                    ) : (
                      <a
                        href={currentSurah.downloadUrl}
                        download={currentSurah.fileName}
                        onClick={(e) => {
                          if (currentSurah.downloadUrl.startsWith('/assets/quran/')) {
                            e.preventDefault();
                            triggerSurahDownload(currentSurah);
                          } else {
                            trackSurahDownload(currentSurah);
                          }
                        }}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#D4CCC0] bg-[#FAF8F4] px-3 text-xs font-semibold text-[#11241B] transition-colors hover:border-[#355442]"
                      >
                        <Download className="h-3.5 w-3.5 text-[#355442]" />
                        <span>تحميل</span>
                      </a>
                    )}
                  </div>
                </div>

                {hasError && (
                  <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[#935649]">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>
                      تعذّر تحميل الصوت مؤقتًا — اضغط تشغيل لإعادة المحاولة أو جرّب التحميل المباشر.
                    </span>
                  </p>
                )}

                {/* Seek Bar */}
                <div className="mt-4" dir="ltr">
                  <div className="group/seek relative flex h-6 items-center">
                    <div className="pointer-events-none relative h-2 w-full overflow-hidden rounded-full bg-[#EAE5DC]">
                      {loopActive && (
                        <div
                          className="absolute inset-y-0 bg-[#C8AA76]/45"
                          style={{
                            left: `${loopStartPct}%`,
                            width: `${Math.max(1, loopEndPct - loopStartPct)}%`,
                          }}
                        />
                      )}
                      <div
                        className="relative h-full rounded-full bg-[#355442]"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                    {loopStart !== null && effectiveDuration > 0 && (
                      <span
                        aria-hidden="true"
                        title={`بداية التكرار A: ${formatPlaybackTime(loopStart)}`}
                        className="pointer-events-none absolute top-1/2 h-3.5 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#C8AA76]"
                        style={{ left: `${loopStartPct}%` }}
                      />
                    )}
                    {loopEnd !== null && effectiveDuration > 0 && (
                      <span
                        aria-hidden="true"
                        title={`نهاية التكرار B: ${formatPlaybackTime(loopEnd)}`}
                        className="pointer-events-none absolute top-1/2 h-3.5 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#B5945B]"
                        style={{ left: `${loopEndPct}%` }}
                      />
                    )}
                    {effectiveDuration > 0 && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[#355442] shadow-md transition-transform group-hover/seek:scale-110"
                        style={{ left: `${progressPct}%` }}
                      />
                    )}
                    <input
                      type="range"
                      min={0}
                      max={effectiveDuration > 0 ? effectiveDuration : 100}
                      step={1}
                      value={effectiveDuration > 0 ? Math.min(currentTime, effectiveDuration) : 0}
                      disabled={effectiveDuration <= 0}
                      onChange={(e) => seekTo(Number(e.target.value))}
                      aria-label="تقديم أو تأخير التلاوة"
                      className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
                    />
                  </div>
                  <div className="mt-1 flex items-center justify-between text-[11px] font-medium text-[#526058] tabular-nums">
                    <span>{formatPlaybackTime(currentTime)}</span>
                    <span>
                      {effectiveDuration > 0 ? formatPlaybackTime(effectiveDuration) : '--:--'}
                    </span>
                  </div>
                </div>

                {/* Controls Row */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={playPrev}
                      aria-label="السورة السابقة"
                      title="السورة السابقة"
                      className="flex h-10 w-10 items-center justify-center rounded-full border border-[#D4CCC0] bg-[#FAF8F4] text-[#11241B] transition-colors hover:border-[#355442]"
                    >
                      <SkipForward className="h-4 w-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => seekBy(-15)}
                      disabled={effectiveDuration <= 0}
                      aria-label="تأخير 15 ثانية"
                      title="تأخير 15 ثانية"
                      className="relative flex h-10 w-10 items-center justify-center rounded-full border border-[#D4CCC0] bg-[#FAF8F4] text-[#11241B] transition-colors hover:border-[#355442] disabled:opacity-40"
                    >
                      <RotateCcw className="h-4 w-4" />
                      <span className="absolute text-[7px] font-bold tabular-nums leading-none">
                        15
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={togglePlayPause}
                      aria-label={isPlaying ? 'إيقاف مؤقت' : 'تشغيل'}
                      className="flex h-12 w-12 items-center justify-center rounded-full bg-[#11241B] text-[#FCF1E5] shadow-md transition-transform hover:bg-[#173024] active:scale-95"
                    >
                      {isBuffering ? (
                        <Loader2 className="h-5 w-5 animate-spin" />
                      ) : isPlaying ? (
                        <Pause className="h-5 w-5 fill-current" />
                      ) : (
                        <Play className="h-5 w-5 -translate-x-0.5 fill-current" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => seekBy(15)}
                      disabled={effectiveDuration <= 0}
                      aria-label="تقديم 15 ثانية"
                      title="تقديم 15 ثانية"
                      className="relative flex h-10 w-10 items-center justify-center rounded-full border border-[#D4CCC0] bg-[#FAF8F4] text-[#11241B] transition-colors hover:border-[#355442] disabled:opacity-40"
                    >
                      <RotateCw className="h-4 w-4" />
                      <span className="absolute text-[7px] font-bold tabular-nums leading-none">
                        15
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={playNext}
                      aria-label="السورة التالية"
                      title="السورة التالية"
                      className="flex h-10 w-10 items-center justify-center rounded-full border border-[#D4CCC0] bg-[#FAF8F4] text-[#11241B] transition-colors hover:border-[#355442]"
                    >
                      <SkipBack className="h-4 w-4" />
                    </button>

                    <button
                      type="button"
                      onClick={toggleRepeatOne}
                      aria-pressed={repeatOne}
                      title={repeatOne ? 'إلغاء تكرار السورة' : 'تكرار السورة الحالية'}
                      className={`flex h-10 w-10 items-center justify-center rounded-full border transition-colors ${
                        repeatOne
                          ? 'border-[#355442] bg-[#355442] text-[#FCF1E5]'
                          : 'border-[#D4CCC0] bg-[#FAF8F4] text-[#526058] hover:text-[#11241B]'
                      }`}
                    >
                      <Repeat1 className="h-4 w-4" />
                    </button>

                    {/* Sleep Timer Popover */}
                    <div ref={sleepWrapRef} className="relative">
                      <button
                        type="button"
                        onClick={() => setSleepMenuOpen((v) => !v)}
                        aria-expanded={sleepMenuOpen}
                        title="مؤقت النوم"
                        className={`inline-flex h-10 items-center gap-1.5 rounded-full border px-3 text-xs font-bold transition-colors ${
                          sleepActive
                            ? 'border-[#C8AA76] bg-[#C8AA76]/20 text-[#7A5B21]'
                            : 'border-[#D4CCC0] bg-[#FAF8F4] text-[#526058] hover:border-[#355442] hover:text-[#11241B]'
                        }`}
                      >
                        <Moon className="h-3.5 w-3.5" />
                        <span className="tabular-nums">
                          {sleepActive
                            ? sleepTimerMode === 'end-of-surah'
                              ? 'نهاية السورة'
                              : formatPlaybackTime(sleepRemainingSeconds)
                            : 'مؤقت النوم'}
                        </span>
                      </button>

                      {sleepMenuOpen && (
                        <div
                          role="menu"
                          className="absolute bottom-full right-0 z-30 mb-2 w-48 overflow-hidden rounded-xl border border-[#E5E0D6] bg-white p-1.5 shadow-xl"
                        >
                          <p className="px-2.5 py-1 text-[10px] font-bold text-[#587863]">
                            إيقاف التشغيل تلقائيًا
                          </p>
                          {QURAN_SLEEP_MINUTES.map((mins) => (
                            <button
                              key={mins}
                              type="button"
                              role="menuitem"
                              onClick={() => selectSleep(mins)}
                              className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-xs font-semibold text-[#171C19] transition-colors hover:bg-[#FAF8F4]"
                            >
                              <span>بعد {mins} دقيقة</span>
                            </button>
                          ))}
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => selectSleep('end-of-surah')}
                            className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-xs font-semibold transition-colors hover:bg-[#FAF8F4] ${
                              sleepTimerMode === 'end-of-surah'
                                ? 'text-[#355442]'
                                : 'text-[#171C19]'
                            }`}
                          >
                            <span>عند نهاية السورة الحالية</span>
                          </button>
                          {sleepActive && (
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => selectSleep(null)}
                              className="mt-1 flex w-full items-center justify-center rounded-lg border-t border-[#E5E0D6] px-2.5 py-2 text-xs font-bold text-[#935649] hover:bg-[#935649]/10"
                            >
                              إلغاء المؤقت
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  <div
                    className="flex items-center gap-1"
                    dir="ltr"
                    role="group"
                    aria-label="سرعة التلاوة"
                  >
                    {QURAN_PLAYBACK_RATES.map((rate) => (
                      <button
                        key={rate}
                        type="button"
                        onClick={() => setPlaybackRate(rate)}
                        aria-pressed={playbackRate === rate}
                        className={`h-8 rounded-lg px-2.5 text-[11px] font-bold tabular-nums transition-colors ${
                          playbackRate === rate
                            ? 'bg-[#11241B] text-[#FCF1E5]'
                            : 'border border-[#D4CCC0] bg-[#FAF8F4] text-[#526058] hover:border-[#355442] hover:text-[#11241B]'
                        }`}
                      >
                        {rate}x
                      </button>
                    ))}
                  </div>
                </div>

                {/* A–B Loop Controls (Memorization helper) */}
                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#E5E0D6] pt-3">
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#587863]">
                    <Repeat className="h-3.5 w-3.5" />
                    <span>تكرار مقطع للحفظ:</span>
                  </span>

                  <button
                    type="button"
                    onClick={() => setLoopStartAt()}
                    disabled={effectiveDuration <= 0}
                    className={`h-8 rounded-lg border px-2.5 text-[11px] font-bold tabular-nums transition-colors disabled:opacity-40 ${
                      loopStart !== null
                        ? 'border-[#C8AA76] bg-[#C8AA76]/20 text-[#7A5B21]'
                        : 'border-[#D4CCC0] bg-[#FAF8F4] text-[#526058] hover:border-[#355442] hover:text-[#11241B]'
                    }`}
                  >
                    {loopStart !== null ? `بداية A: ${formatPlaybackTime(loopStart)}` : 'تحديد بداية A'}
                  </button>

                  <button
                    type="button"
                    onClick={() => setLoopEndAt()}
                    disabled={effectiveDuration <= 0 || loopStart === null}
                    className={`h-8 rounded-lg border px-2.5 text-[11px] font-bold tabular-nums transition-colors disabled:opacity-40 ${
                      loopEnd !== null
                        ? 'border-[#C8AA76] bg-[#C8AA76]/20 text-[#7A5B21]'
                        : 'border-[#D4CCC0] bg-[#FAF8F4] text-[#526058] hover:border-[#355442] hover:text-[#11241B]'
                    }`}
                  >
                    {loopEnd !== null ? `نهاية B: ${formatPlaybackTime(loopEnd)}` : 'تحديد نهاية B'}
                  </button>

                  {loopActive && (
                    <>
                      <div className="flex items-center gap-1" role="group" aria-label="عدد مرات التكرار">
                        {[
                          { label: 'مفتوح', val: null },
                          ...QURAN_LOOP_LIMITS.map((n) => ({ label: `${n}×`, val: n })),
                        ].map((opt) => (
                          <button
                            key={opt.label}
                            type="button"
                            onClick={() => setLoopRepeatLimit(opt.val)}
                            className={`h-7 rounded-md px-2 text-[10px] font-bold tabular-nums transition-colors ${
                              loopRepeatLimit === opt.val
                                ? 'bg-[#355442] text-[#FCF1E5]'
                                : 'border border-[#D4CCC0] bg-[#FAF8F4] text-[#526058] hover:border-[#355442]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>

                      <span className="text-[11px] font-semibold text-[#355442] tabular-nums">
                        {loopRepeatLimit !== null
                          ? `تكرار ${loopCompletedCount + 1} / ${loopRepeatLimit}`
                          : `مرات: ${loopCompletedCount + 1}`}
                      </span>
                    </>
                  )}

                  {(loopStart !== null || loopEnd !== null) && (
                    <button
                      type="button"
                      onClick={clearLoop}
                      className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-[11px] font-bold text-[#935649] hover:bg-[#935649]/10"
                    >
                      <X className="h-3 w-3" />
                      <span>إلغاء</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Search, Filter Tabs & Juz Select */}
        <div className="mb-6 space-y-3 rounded-2xl border border-[#E5E0D6] bg-white p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#717D76]" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="ابحث باسم السورة أو رقمها (مثال: الكهف أو 18)..."
                aria-label="ابحث في سور القرآن الكريم"
                className="h-11 w-full rounded-xl border border-[#D4CCC0] bg-[#FAF8F4] pl-4 pr-10 text-sm text-[#11241B] placeholder:text-[#717D76] focus:border-[#355442] focus:outline-none"
              />
            </div>

            <select
              value={selectedJuz}
              onChange={(e) => setSelectedJuz(Number(e.target.value))}
              aria-label="تصفية حسب الجزء"
              className="h-11 rounded-xl border border-[#D4CCC0] bg-[#FAF8F4] px-3.5 text-sm font-semibold text-[#11241B] focus:border-[#355442] focus:outline-none sm:w-44"
            >
              <option value={0}>كل الأجزاء (30 جزءًا)</option>
              {JUZ_OPTIONS.map((j) => (
                <option key={j} value={j}>
                  الجزء {j}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { key: 'all', label: `الكل (${QURAN_SURAHS.length})` },
                { key: 'favorites', label: `المفضلة (${favoritesCount})`, icon: Star },
                { key: 'listened', label: `تم الاستماع (${listenedCount})`, icon: CheckCircle2 },
                { key: 'makki', label: `مكية (${QURAN_MAKKI_COUNT})` },
                { key: 'madani', label: `مدنية (${QURAN_MADANI_COUNT})` },
              ] as const
            ).map(({ key, label, ...rest }) => {
              const Icon = 'icon' in rest ? rest.icon : null;
              const active = filter === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilter(key)}
                  className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold tabular-nums transition-colors ${
                    active
                      ? key === 'favorites'
                        ? 'border-[#C8AA76] bg-[#C8AA76]/25 text-[#7A5B21]'
                        : key === 'listened'
                          ? 'border-[#355442] bg-[#355442] text-[#FCF1E5]'
                          : 'border-[#11241B] bg-[#11241B] text-[#FCF1E5]'
                      : 'border-[#E5E0D6] bg-[#FAF8F4] text-[#526058] hover:border-[#355442]'
                  }`}
                >
                  {Icon && (
                    <Icon
                      className={`h-3.5 w-3.5 ${
                        key === 'favorites' && active ? 'fill-[#C8AA76] text-[#C8AA76]' : ''
                      }`}
                    />
                  )}
                  <span>{label}</span>
                </button>
              );
            })}

            {(filter !== 'all' || selectedJuz > 0 || query.trim()) && (
              <button
                type="button"
                onClick={() => {
                  setFilter('all');
                  setSelectedJuz(0);
                  setQuery('');
                }}
                className="inline-flex h-9 items-center gap-1 rounded-xl px-2.5 text-xs font-semibold text-[#935649] hover:bg-[#935649]/10"
              >
                <X className="h-3.5 w-3.5" />
                <span>مسح التصفية</span>
              </button>
            )}
          </div>
        </div>

        {hasAnyQuranHistory && (
          <div className="mb-6 rounded-xl border border-[#E5E0D6] bg-white px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-[#355442] tabular-nums">
              <span>تقدّمك في الختمة الصوتية</span>
              <div className="flex flex-wrap items-center gap-2">
                <span>
                  {listenedCount} / {QURAN_AVAILABLE_COUNT} ({listenedPercent}%)
                </span>
                <Link
                  to="/favorites?tab=history"
                  className="rounded-lg border border-[#D4CCC0] bg-[#FAF8F4] px-2.5 py-1 text-[11px] font-semibold text-[#526058] transition-colors hover:border-[#355442] hover:text-[#11241B]"
                >
                  إدارة السجل
                </Link>
                {confirmClearQuran ? (
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        clearAllQuranHistory();
                        setConfirmClearQuran(false);
                      }}
                      className="rounded-lg bg-[#935649] px-2.5 py-1 text-[11px] font-bold text-white transition-colors hover:bg-[#7B4539]"
                    >
                      تأكيد المسح
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearQuran(false)}
                      className="rounded-lg border border-[#D4CCC0] bg-white px-2 py-1 text-[11px] font-semibold text-[#526058]"
                    >
                      إلغاء
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClearQuran(true)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#DFC2BA] bg-[#FAF8F4] px-2.5 py-1 text-[11px] font-semibold text-[#935649] transition-colors hover:bg-[#935649]/10"
                  >
                    <Trash2 className="h-3 w-3" />
                    <span>مسح السجل</span>
                  </button>
                )}
              </div>
            </div>
            {listenedCount > 0 && (
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#F2EFE9]">
                <div
                  className="h-full rounded-full bg-[#355442] transition-all duration-300"
                  style={{ width: `${listenedPercent}%` }}
                />
              </div>
            )}
          </div>
        )}

        {/* 114 Surah Grid */}
        {filteredSurahs.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredSurahs.map((surah) => {
              const isHighlighted = highlightedSurah === surah.number;
              const isComingSoon = Boolean(surah.comingSoon);
              const isMulti = !isComingSoon && hasMultipleVariants(surah);
              const isCurrent = !isComingSoon && currentSurah?.number === surah.number;
              const isPlayingHere = isCurrent && isPlaying;
              const listened = !isComingSoon && listenedSurahs.has(surah.number);
              const favorited = !isComingSoon && favoriteSurahs.has(surah.number);
              const savedTime = isComingSoon
                ? 0
                : isMulti
                  ? Math.max(
                      ...(surah.variants ?? []).map((v) =>
                        getSavedSurahTime(surah.number, v.id),
                      ),
                      0,
                    )
                  : savedPositions[getSurahPositionKey(surah)] ?? 0;
              const displayDuration = isMulti && isCurrent && currentSurah
                ? currentSurah.durationSeconds
                : surah.durationSeconds;
              const displaySize = isMulti && isCurrent && currentSurah
                ? currentSurah.sizeBytes
                : surah.sizeBytes;
              const hasSavedProgress =
                !isComingSoon &&
                !isCurrent &&
                savedTime >= 5 &&
                (displayDuration <= 0 || savedTime < displayDuration - 5);
              const savedPct =
                hasSavedProgress && displayDuration > 0
                  ? Math.min(98, Math.max(3, (savedTime / displayDuration) * 100))
                  : 0;
              const durationLabel = isComingSoon ? '' : formatSurahDuration(displayDuration);

              const handleCardPlayClick = () => {
                if (isComingSoon) return;
                if (isMulti) {
                  if (isPlayingHere && currentSurah) {
                    playSurah(currentSurah);
                    return;
                  }
                  setVariantModal({ surah, mode: 'play' });
                  return;
                }
                playSurah(surah);
              };

              if (isComingSoon) {
                return (
                  <article
                    id={`surah-card-${surah.number}`}
                    key={surah.number}
                    aria-disabled="true"
                    className={`flex flex-col rounded-2xl border bg-[#F2EFE9] opacity-85 ${
                      isHighlighted
                        ? 'border-[#8C7A58] ring-2 ring-[#8C7A58]/50'
                        : 'border-[#D4CCC0]'
                    }`}
                  >
                    <div className="relative aspect-[16/10] w-full overflow-hidden rounded-t-2xl bg-gradient-to-br from-[#0D1310] via-[#090D0B] to-[#040605] text-right">
                      <div className="pointer-events-none absolute inset-2 rounded-xl border border-white/10" />
                      <div className="pointer-events-none absolute inset-0 bg-black/45" />

                      <span className="absolute right-2.5 top-2.5 inline-flex h-8 min-w-[32px] items-center justify-center rounded-lg bg-black/65 px-2 text-xs font-bold tabular-nums text-[#B8AEA0] ring-1 ring-white/10">
                        {String(surah.number).padStart(2, '0')}
                      </span>

                      <span className="absolute left-2.5 top-2.5 rounded-lg bg-black/60 px-2 py-1 text-[10px] font-semibold text-white/60 ring-1 ring-white/10">
                        {surah.revelation === 'makki' ? 'مكية' : 'مدنية'} · ج {surah.juzStart}
                        {surah.juzEnd !== surah.juzStart ? `-${surah.juzEnd}` : ''}
                      </span>

                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 top-1 bottom-9 flex items-center justify-center"
                      >
                        <BrandLogo
                          onDark
                          className="w-24 opacity-25 grayscale sm:w-28"
                          alt=""
                        />
                      </span>

                      <div className="absolute inset-0 flex items-center justify-center pb-5">
                        <span className="inline-flex items-center gap-1.5 rounded-xl border border-[#C8AA76]/45 bg-black/80 px-4 py-1.5 text-sm font-bold text-[#E4C993] shadow-lg">
                          <Clock className="h-4 w-4" />
                          <span>قريبًا</span>
                        </span>
                      </div>

                      <div className="absolute inset-x-3 bottom-2.5 flex items-end justify-between gap-2 text-white/75">
                        <div className="min-w-0">
                          <h2 className="truncate font-display text-xl font-bold leading-tight">
                            {surah.name}
                          </h2>
                          <p className="mt-0.5 text-[10px] font-semibold text-[#C8AA76]/85">
                            جارٍ تجهيز نسخة موثّقة وكاملة
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center px-3 py-2.5">
                      <button
                        type="button"
                        disabled
                        className="inline-flex h-9 flex-1 cursor-not-allowed items-center justify-center gap-1.5 rounded-lg bg-[#3A3E3B] px-3 text-xs font-bold text-[#D9D3C7]"
                      >
                        <Clock className="h-3.5 w-3.5" />
                        <span>قريبًا</span>
                      </button>
                    </div>
                  </article>
                );
              }

              return (
                <article
                  id={`surah-card-${surah.number}`}
                  key={surah.number}
                  className={`card-interactive group flex flex-col rounded-2xl border bg-white transition-colors ${
                    isHighlighted
                      ? 'border-[#C8AA76] ring-2 ring-[#C8AA76]/60'
                      : isCurrent
                        ? 'border-[#355442] ring-1 ring-[#355442]/30'
                        : listened
                          ? 'border-[#355442]/35'
                          : 'border-[#E5E0D6] hover:border-[#C9C0B0]'
                  }`}
                >
                  {/* Archival Deep Forest & Gold cover on every surah */}
                  <button
                    type="button"
                    onClick={handleCardPlayClick}
                    aria-label={isPlayingHere ? `إيقاف ${surah.name}` : `تشغيل ${surah.name}`}
                    className="relative aspect-[16/10] w-full overflow-hidden rounded-t-2xl bg-gradient-to-br from-[#1B3A2C] via-[#12261D] to-[#0B1711] text-right transition-colors duration-300 group-hover:from-[#214534] group-hover:via-[#142B21] group-hover:to-[#0C1912]"
                  >
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 120 120"
                      className="pointer-events-none absolute -left-5 -bottom-7 h-40 w-40 text-[#C8AA76]/[0.11] transition-transform duration-700 ease-out group-hover:rotate-12 group-hover:scale-105"
                      fill="none"
                    >
                      <rect x="24" y="24" width="72" height="72" stroke="currentColor" strokeWidth="1.2" />
                      <rect
                        x="24"
                        y="24"
                        width="72"
                        height="72"
                        stroke="currentColor"
                        strokeWidth="1.2"
                        transform="rotate(45 60 60)"
                      />
                      <circle cx="60" cy="60" r="46" stroke="currentColor" strokeWidth="0.9" strokeDasharray="3 4" />
                    </svg>
                    <div className="pointer-events-none absolute inset-2 rounded-xl border border-[#C8AA76]/20 transition-colors duration-300 group-hover:border-[#C8AA76]/35" />
                    <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(200,170,118,0.12),transparent_65%)]" />

                    {/* Top-right number / listened badge */}
                    <span
                      className={`absolute right-2.5 top-2.5 inline-flex h-8 min-w-[32px] items-center justify-center rounded-lg px-2 text-xs font-bold tabular-nums shadow-sm ${
                        listened
                          ? 'bg-[#355442] text-[#FCF1E5]'
                          : 'bg-[#11241B]/85 text-[#C8AA76] ring-1 ring-[#FCF1E5]/15'
                      }`}
                      title={listened ? 'تم الاستماع' : `سورة رقم ${surah.number}`}
                    >
                      {listened ? (
                        <Check className="h-4 w-4" />
                      ) : (
                        String(surah.number).padStart(2, '0')
                      )}
                    </span>

                    {/* Top-left Revelation & Juz subtle label */}
                    <span className="absolute left-2.5 top-2.5 rounded-lg bg-[#11241B]/80 px-2 py-1 text-[10px] font-semibold text-[#FCF1E5]/90 ring-1 ring-[#FCF1E5]/15">
                      {surah.revelation === 'makki' ? 'مكية' : 'مدنية'} · ج {surah.juzStart}
                      {surah.juzEnd !== surah.juzStart ? `-${surah.juzEnd}` : ''}
                    </span>

                    {/* Centered official BrandLogo unobstructed */}
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 top-1 bottom-9 flex items-center justify-center"
                    >
                      <BrandLogo
                        onDark
                        className="w-24 opacity-90 transition-transform duration-300 ease-out group-hover:scale-105 sm:w-28"
                        alt=""
                      />
                    </span>

                    {/* Bottom overlay surah title + exact duration & size + play circle */}
                    <div className="absolute inset-x-3 bottom-2.5 flex items-end justify-between gap-2 text-[#FCF1E5]">
                      <div className="min-w-0">
                        <h2 className="truncate font-display text-xl font-bold leading-tight drop-shadow">
                          {surah.name}
                        </h2>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10px] font-medium tabular-nums text-[#FCF1E5]/75">
                          {isMulti ? (
                            <span className="font-bold text-[#C8AA76]">
                              {isCurrent && currentSurah?.variantLabel
                                ? `${currentSurah.variantLabel} · ${durationLabel}`
                                : 'نسختان: قصر · مد'}
                            </span>
                          ) : (
                            <>
                              {durationLabel && (
                                <span className="font-bold text-[#C8AA76]" dir="ltr">
                                  {durationLabel}
                                </span>
                              )}
                              {durationLabel && <span aria-hidden="true">·</span>}
                              <span>{formatAudioSize(displaySize)}</span>
                            </>
                          )}
                        </div>
                      </div>
                      <span
                        aria-hidden="true"
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full shadow-lg ring-1.5 transition-transform duration-200 group-hover:scale-110 ${
                          isPlayingHere
                            ? 'bg-[#355442] text-[#FCF1E5] ring-[#C8AA76]'
                            : 'bg-[#FCF1E5] text-[#11241B] ring-[#C8AA76]/40'
                        }`}
                      >
                        {isCurrent && isBuffering ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : isPlayingHere ? (
                          <Pause className="h-4 w-4 fill-current" />
                        ) : (
                          <Play className="h-4 w-4 -translate-x-0.5 fill-current" />
                        )}
                      </span>
                    </div>

                    {/* Thin saved-position gold strip along bottom edge of cover */}
                    {hasSavedProgress && (
                      <div
                        className="absolute inset-x-0 bottom-0 h-1 bg-black/45"
                        aria-hidden="true"
                      >
                        <div
                          className="h-full bg-[#C8AA76]"
                          style={{ width: `${savedPct}%` }}
                        />
                      </div>
                    )}
                  </button>

                  {/* Inline Seek Bar right inside the active surah card */}
                  {isCurrent && (
                    <div className="border-t border-[#E5E0D6] bg-[#FAF8F4] px-3.5 pb-2 pt-2.5">
                      {isMulti && surah.variants && (
                        <div
                          role="group"
                          aria-label="التبديل بين نسختي السورة"
                          className="mb-2 grid grid-cols-2 gap-1 rounded-lg border border-[#D4CCC0] bg-white p-0.5"
                        >
                          {surah.variants.map((variant) => {
                            const active = currentSurah?.variantId === variant.id;
                            return (
                              <button
                                key={variant.id}
                                type="button"
                                aria-pressed={active}
                                onClick={() => {
                                  if (!active) {
                                    playSurah(resolveSurahVariant(surah, variant.id));
                                  }
                                }}
                                className={`h-7 rounded-md text-[11px] font-bold transition-colors ${
                                  active
                                    ? 'bg-[#11241B] text-[#FCF1E5]'
                                    : 'text-[#526058] hover:text-[#11241B]'
                                }`}
                              >
                                {variant.label}
                              </button>
                            );
                          })}
                        </div>
                      )}
                      <div className="group/seek relative flex h-5 items-center" dir="ltr">
                        <div className="pointer-events-none relative h-1.5 w-full overflow-hidden rounded-full bg-[#EAE5DC]">
                          {loopActive && (
                            <div
                              className="absolute inset-y-0 bg-[#C8AA76]/45"
                              style={{
                                left: `${loopStartPct}%`,
                                width: `${Math.max(1, loopEndPct - loopStartPct)}%`,
                              }}
                            />
                          )}
                          <div
                            className="relative h-full rounded-full bg-[#355442]"
                            style={{ width: `${progressPct}%` }}
                          />
                        </div>
                        {effectiveDuration > 0 && (
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[#355442] shadow-sm transition-transform group-hover/seek:scale-110"
                            style={{ left: `${progressPct}%` }}
                          />
                        )}
                        <input
                          type="range"
                          min={0}
                          max={effectiveDuration > 0 ? effectiveDuration : 100}
                          step={1}
                          value={
                            effectiveDuration > 0 ? Math.min(currentTime, effectiveDuration) : 0
                          }
                          disabled={effectiveDuration <= 0}
                          onChange={(e) => seekTo(Number(e.target.value))}
                          aria-label={`تقديم أو تأخير ${surah.name}`}
                          className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
                        />
                      </div>
                      <div
                        className="mt-1 flex items-center justify-between text-[11px] font-medium text-[#526058] tabular-nums"
                        dir="ltr"
                      >
                        <span>{formatPlaybackTime(currentTime)}</span>
                        <div className="flex items-center gap-1.5" dir="rtl">
                          <button
                            type="button"
                            onClick={() => seekBy(-15)}
                            disabled={effectiveDuration <= 0}
                            aria-label="تأخير 15 ثانية"
                            title="تأخير 15 ثانية"
                            className="inline-flex h-6 items-center gap-0.5 rounded-md border border-[#D4CCC0] bg-white px-1.5 text-[10px] font-bold text-[#11241B] transition-colors hover:border-[#355442] disabled:opacity-40"
                          >
                            <RotateCcw className="h-3 w-3" />
                            <span>15-</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => seekBy(15)}
                            disabled={effectiveDuration <= 0}
                            aria-label="تقديم 15 ثانية"
                            title="تقديم 15 ثانية"
                            className="inline-flex h-6 items-center gap-0.5 rounded-md border border-[#D4CCC0] bg-white px-1.5 text-[10px] font-bold text-[#11241B] transition-colors hover:border-[#355442] disabled:opacity-40"
                          >
                            <span>15+</span>
                            <RotateCw className="h-3 w-3" />
                          </button>
                        </div>
                        <span>
                          {effectiveDuration > 0 ? formatPlaybackTime(effectiveDuration) : '--:--'}
                        </span>
                      </div>

                      {/* Compact A–B loop controls right inside the active surah card */}
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5 border-t border-[#E5E0D6]/70 pt-2">
                        <div className="flex flex-wrap items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setLoopStartAt()}
                            disabled={effectiveDuration <= 0}
                            className={`h-6 rounded-md border px-2 text-[10px] font-bold tabular-nums transition-colors disabled:opacity-40 ${
                              loopStart !== null
                                ? 'border-[#C8AA76] bg-[#C8AA76]/20 text-[#7A5B21]'
                                : 'border-[#D4CCC0] bg-white text-[#526058] hover:border-[#355442]'
                            }`}
                          >
                            {loopStart !== null ? `A ${formatPlaybackTime(loopStart)}` : 'بداية A'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setLoopEndAt()}
                            disabled={effectiveDuration <= 0 || loopStart === null}
                            className={`h-6 rounded-md border px-2 text-[10px] font-bold tabular-nums transition-colors disabled:opacity-40 ${
                              loopEnd !== null
                                ? 'border-[#C8AA76] bg-[#C8AA76]/20 text-[#7A5B21]'
                                : 'border-[#D4CCC0] bg-white text-[#526058] hover:border-[#355442]'
                            }`}
                          >
                            {loopEnd !== null ? `B ${formatPlaybackTime(loopEnd)}` : 'نهاية B'}
                          </button>
                          {(loopStart !== null || loopEnd !== null) && (
                            <button
                              type="button"
                              onClick={clearLoop}
                              aria-label="إلغاء تكرار المقطع"
                              className="inline-flex h-6 items-center gap-0.5 rounded-md px-1.5 text-[10px] font-bold text-[#935649] hover:bg-[#935649]/10"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                        {loopActive && (
                          <span className="text-[10px] font-bold text-[#355442] tabular-nums">
                            {loopRepeatLimit !== null
                              ? `${loopCompletedCount + 1}/${loopRepeatLimit}`
                              : `×${loopCompletedCount + 1}`}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => setMushafOpen(true)}
                          className="inline-flex h-6 items-center gap-1 rounded-md bg-[#EA580C] px-2 text-[10px] font-bold text-white transition-colors hover:bg-[#C2410C]"
                        >
                          <BookOpen className="h-3 w-3" />
                          <span>المصحف</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Card Footer Actions */}
                  <div className="flex items-center justify-between gap-1.5 px-3 py-2.5">
                    <button
                      type="button"
                      onClick={handleCardPlayClick}
                      className={`inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-bold transition-colors ${
                        isPlayingHere
                          ? 'bg-[#355442] text-[#FCF1E5]'
                          : 'bg-[#11241B] text-[#FCF1E5] hover:bg-[#173024]'
                      }`}
                    >
                      {isPlayingHere ? (
                        <>
                          <Pause className="h-3.5 w-3.5 fill-current" />
                          <span>إيقاف مؤقت</span>
                        </>
                      ) : (
                        <>
                          <Play className="h-3.5 w-3.5 fill-current" />
                          <span className="truncate tabular-nums">
                            {isMulti
                              ? 'اختر النسخة'
                              : isCurrent
                                ? 'متابعة'
                                : hasSavedProgress
                                  ? `كمّل ${formatPlaybackTime(savedTime)}`
                                  : 'استماع'}
                          </span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleSurahFavorite(surah.number)}
                      aria-label={
                        favorited
                          ? `إزالة ${surah.name} من المفضلة`
                          : `إضافة ${surah.name} للمفضلة`
                      }
                      title={favorited ? 'في المفضلة' : 'إضافة للمفضلة'}
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                        favorited
                          ? 'border-[#C8AA76] bg-[#C8AA76]/20 text-[#C8AA76]'
                          : 'border-[#D4CCC0] bg-[#FAF8F4] text-[#717D76] hover:border-[#C8AA76] hover:text-[#C8AA76]'
                      }`}
                    >
                      <Star className={`h-4 w-4 ${favorited ? 'fill-current' : ''}`} />
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleSurahListened(surah.number)}
                      aria-label={
                        listened
                          ? `إلغاء تحديد ${surah.name} كمسموعة`
                          : `تحديد ${surah.name} كمسموعة`
                      }
                      title={listened ? 'تم الاستماع' : 'تحديد كمسموعة'}
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                        listened
                          ? 'border-[#355442] bg-[#355442]/15 text-[#355442]'
                          : 'border-[#D4CCC0] bg-[#FAF8F4] text-[#717D76] hover:border-[#355442] hover:text-[#11241B]'
                      }`}
                    >
                      <CheckCircle2 className="h-4 w-4" />
                    </button>

                    {(listened || hasSavedProgress) && (
                      <button
                        type="button"
                        onClick={() => clearSurahHistory(surah.number)}
                        aria-label={`مسح سجل ${surah.name} والبدء من الأول`}
                        title="مسح سجل السورة والبدء من الأول"
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#DFC2BA] bg-[#FAF8F4] text-[#935649] transition-colors hover:bg-[#935649]/10"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </button>
                    )}

                    <SurahShareMenu
                      surah={isCurrent && currentSurah ? currentSurah : surah}
                      sheikhName={settings.sheikhName}
                    />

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
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#D4CCC0] bg-[#FAF8F4] text-[#11241B] transition-colors hover:border-[#355442] hover:bg-[#F2EFE9]"
                      >
                        <Download className="h-4 w-4 text-[#355442]" />
                      </button>
                    ) : (
                      <a
                        href={surah.downloadUrl}
                        download={surah.fileName}
                        onClick={(e) => {
                          if (surah.downloadUrl.startsWith('/assets/quran/')) {
                            e.preventDefault();
                            triggerSurahDownload(surah);
                          } else {
                            trackSurahDownload(surah);
                          }
                        }}
                        aria-label={`تحميل ${surah.name}`}
                        title={`تحميل ${surah.name}`}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#D4CCC0] bg-[#FAF8F4] text-[#11241B] transition-colors hover:border-[#355442] hover:bg-[#F2EFE9]"
                      >
                        <Download className="h-4 w-4 text-[#355442]" />
                      </a>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="rounded-2xl border border-[#E5E0D6] bg-white px-6 py-12 text-center">
            <p className="font-display text-2xl font-bold text-[#11241B]">
              {filter === 'favorites'
                ? 'لا توجد سور في المفضلة بعد'
                : 'لم يُعثر على سورة مطابقة'}
            </p>
            <p className="mt-2 text-sm text-[#526058]">
              {filter === 'favorites'
                ? 'اضغط على أيقونة النجمة بجانب أي سورة لحفظها هنا والوصول إليها بسرعة.'
                : 'جرّب البحث باسم سورة آخر أو امسح التصفية لعرض جميع السور.'}
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setFilter('all');
                setSelectedJuz(0);
              }}
              className="mt-5 h-10 rounded-xl bg-[#11241B] px-5 text-xs font-bold text-[#FCF1E5]"
            >
              عرض جميع السور (114)
            </button>
          </div>
        )}
      </div>

      {/* Full Mushaf Sequential Download Modal */}
      {downloadModalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="download-modal-title"
            className="fixed inset-0 z-[90] flex items-center justify-center p-4"
          >
            <button
              type="button"
              aria-label="إغلاق النافذة"
              onClick={() => {
                if (!dlRunning) setDownloadModalOpen(false);
              }}
              className="absolute inset-0 bg-[#0C1A13]/60 backdrop-blur-[2px]"
            />

            <div className="relative max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-[#E5E0D6] bg-white p-5 shadow-2xl sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="download-modal-title"
                  className="font-display text-2xl font-bold text-[#11241B]"
                >
                  تحميل المصحف كامل
                </h2>
                <p className="mt-1 text-xs text-[#526058] tabular-nums">
                  {batchTargets.length} ملف · إجمالي {formatAudioSize(batchTotalBytes)}
                </p>
              </div>
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => {
                  if (dlRunning) stopBatchDownload();
                  setDownloadModalOpen(false);
                }}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#D4CCC0] text-[#526058] hover:text-[#11241B]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-4 text-xs leading-relaxed text-[#526058]">
              يتم تحميل السور بالتتابع (ملف ورا ملف) حتى لا يتجمد المتصفح. يمكنك اختيار المصحف
              كاملًا أو تحديد جزء معين.
            </p>

            {/* Range presets */}
            <div className="mt-4 flex flex-wrap gap-2">
              {[
                { label: 'المصحف كامل (1–114)', s: 1, e: 114 },
                { label: 'جزء عمّ (78–114)', s: 78, e: 114 },
                { label: 'آخر 10 سور (105–114)', s: 105, e: 114 },
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  disabled={dlRunning}
                  onClick={() => {
                    setDlStart(preset.s);
                    setDlEnd(preset.e);
                  }}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50 ${
                    dlStart === preset.s && dlEnd === preset.e
                      ? 'border-[#11241B] bg-[#11241B] text-[#FCF1E5]'
                      : 'border-[#E5E0D6] bg-[#FAF8F4] text-[#526058] hover:border-[#355442]'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <label className="text-xs font-semibold text-[#526058]">
                من السورة رقم
                <input
                  type="number"
                  min={1}
                  max={114}
                  disabled={dlRunning}
                  value={dlStart}
                  onChange={(e) => setDlStart(Number(e.target.value) || 1)}
                  className="mt-1 h-10 w-full rounded-lg border border-[#D4CCC0] bg-[#FAF8F4] px-3 text-sm font-bold text-[#11241B] tabular-nums"
                />
              </label>
              <label className="text-xs font-semibold text-[#526058]">
                إلى السورة رقم
                <input
                  type="number"
                  min={1}
                  max={114}
                  disabled={dlRunning}
                  value={dlEnd}
                  onChange={(e) => setDlEnd(Number(e.target.value) || 114)}
                  className="mt-1 h-10 w-full rounded-lg border border-[#D4CCC0] bg-[#FAF8F4] px-3 text-sm font-bold text-[#11241B] tabular-nums"
                />
              </label>
            </div>

            {dlIncludesBaqarah && (
              <div className="mt-4 rounded-xl border border-[#E5E0D6] bg-[#FAF8F4] p-3">
                <p className="text-xs font-bold text-[#11241B]">
                  نسخة سورة البقرة في التحميل:
                </p>
                <div className="mt-2 grid grid-cols-3 gap-1.5" role="group" aria-label="اختيار نسخة سورة البقرة للختمة">
                  {(
                    [
                      { key: 'qasr', label: 'قصر المنفصل' },
                      { key: 'madd', label: 'مد المنفصل' },
                      { key: 'both', label: 'النسختين معًا' },
                    ] as const
                  ).map((opt) => {
                    const active = baqarahDownloadChoice === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        disabled={dlRunning}
                        aria-pressed={active}
                        onClick={() => setBaqarahDownloadChoice(opt.key)}
                        className={`h-9 rounded-lg border px-2 text-[11px] font-bold transition-colors disabled:opacity-50 ${
                          active
                            ? 'border-[#11241B] bg-[#11241B] text-[#FCF1E5]'
                            : 'border-[#D4CCC0] bg-white text-[#526058] hover:border-[#355442] hover:text-[#11241B]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {dlRunning && (
              <div className="mt-4 rounded-xl border border-[#355442]/30 bg-[#355442]/10 p-3">
                <p className="text-xs font-bold text-[#11241B] tabular-nums">
                  جارٍ بدء تحميل {dlCurrentName} ({dlCurrentIndex} / {dlTotalCount})
                </p>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#EAE5DC]">
                  <div
                    className="h-full rounded-full bg-[#355442] transition-all duration-300"
                    style={{
                      width: `${
                        dlTotalCount > 0 ? Math.round((dlCurrentIndex / dlTotalCount) * 100) : 0
                      }%`,
                    }}
                  />
                </div>
              </div>
            )}

            <p className="mt-4 text-[11px] leading-relaxed text-[#717D76]">
              ملاحظة: بعض متصفحات الموبايل بتمنع التحميل التلقائي لأكثر من ملف متتالي؛ في هذه الحالة
              يمكنك الضغط على زر التحميل بجانب أي سورة مباشرة أو استخدام رابط المستودع بالأسفل.
            </p>

            <div className="mt-5 flex flex-col gap-2.5">
              {dlRunning ? (
                <button
                  type="button"
                  onClick={stopBatchDownload}
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#935649] text-sm font-bold text-[#FCF1E5]"
                >
                  <X className="h-4 w-4" />
                  <span>إيقاف التحميل</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void startBatchDownload(batchTargets)}
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#11241B] text-sm font-bold text-[#FCF1E5] hover:bg-[#173024]"
                >
                  <FolderDown className="h-4 w-4 text-[#C8AA76]" />
                  <span>
                    بدء تحميل الملفات ({batchTargets.length})
                  </span>
                </button>
              )}

              <a
                href={QURAN_DATASET_PAGE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-[#D4CCC0] bg-[#FAF8F4] text-xs font-semibold text-[#355442] hover:border-[#355442]"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>تصفح جميع الملفات مباشرة على Hugging Face</span>
              </a>
            </div>
          </div>
          </div>,
          document.body,
        )}

      <SurahVariantModal
        surah={variantModal?.surah ?? null}
        mode={variantModal?.mode ?? 'play'}
        activeVariantId={
          variantModal && currentSurah?.number === variantModal.surah.number
            ? currentSurah.variantId
            : variantModal?.suggestedVariant ?? null
        }
        isPlayingCurrent={
          Boolean(
            variantModal &&
              currentSurah?.number === variantModal.surah.number &&
              isPlaying,
          )
        }
        getSavedTime={getSavedSurahTime}
        onSelectPlay={(resolved) => playSurah(resolved)}
        onDownloadSingle={(resolved) => triggerSurahDownload(resolved)}
        onDownloadBoth={(surah) => triggerBothVariantsDownload(surah)}
        onClose={() => setVariantModal(null)}
      />

      {mushafOpen && (
        <Suspense fallback={null}>
          <VisualMushafModal open={mushafOpen} onClose={() => setMushafOpen(false)} />
        </Suspense>
      )}
    </div>
  );
}

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Loader2,
  Minus,
  Moon,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Sun,
  X,
} from 'lucide-react';
import { useQuranAudio } from '../context/QuranAudioContext';
import { QURAN_UNDER_REVISION, QURAN_UNDER_REVISION_LABEL } from '../config/defaults';
import { QURAN_SURAHS, getSurahPositionKey } from '../data/quranSurahs';
import { KAHF_HADITH } from '../data/reminderDetails';
import {
  fetchMushafAlignment,
  getCachedMushafAlignment,
  type StoredAcousticAlignment,
} from '../lib/mushafAlignmentClient';
import {
  findActiveAyahIndex,
  getSeekTargetForRange,
  scaleAlignedRanges,
  type TimingRange,
} from '../lib/mushafSync';
import { formatPlaybackTime } from '../lib/playbackStorage';

interface KahfAyah {
  numberInSurah: number;
  text: string;
  page: number;
}

const CACHE_KEY = 'surah_kahf_uthmani_v1';
const BASMALAH_TEXT = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ';
const KAHF_KEY = getSurahPositionKey(18);
let memoryCache: KahfAyah[] | null = null;

function toArabicDigits(num: number): string {
  return String(num).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);
}

function stripLeadingBasmalah(text: string, ayahNumber: number): string {
  if (ayahNumber !== 1) return text.trim();
  const normalized = text.trim();
  const match = normalized.match(
    /^بِ?سْ?مِ?\s+[ٱا]للَّ?هِ?\s+[ٱا]لرَّ?حْ?مَ[ٰـ]?نِ?\s+[ٱا]لرَّ?حِ?يمِ?\s*/u,
  );
  if (match && match[0].length < normalized.length) {
    return normalized.slice(match[0].length).trim();
  }
  const words = normalized.split(/\s+/);
  if (words.length > 4) {
    const bare = (w: string) =>
      w.replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0671]/g, '').replace(/[أإآٱ]/g, 'ا');
    if (
      bare(words[0]) === 'بسم' &&
      bare(words[1]) === 'الله' &&
      bare(words[2]) === 'الرحمن' &&
      bare(words[3]) === 'الرحيم'
    ) {
      return words.slice(4).join(' ').trim();
    }
  }
  return normalized;
}

function readCachedKahf(): KahfAyah[] | null {
  if (memoryCache && memoryCache.length === 110) return memoryCache;
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed) && parsed.length === 110) {
      memoryCache = parsed as KahfAyah[];
      return memoryCache;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

function saveCachedKahf(ayahs: KahfAyah[]): void {
  memoryCache = ayahs;
  try {
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(ayahs));
  } catch {
    // ignore quota errors
  }
}

interface SurahKahfModalProps {
  open: boolean;
  onClose: () => void;
}

export function SurahKahfModal({ open, onClose }: SurahKahfModalProps) {
  const {
    playSurah,
    togglePlayPause,
    seekTo,
    seekBy,
    getExactTime,
    currentSurah,
    isPlaying,
    isBuffering,
    hasError,
    currentTime,
    duration,
  } = useQuranAudio();

  const [ayahs, setAyahs] = useState<KahfAyah[] | null>(() =>
    typeof window !== 'undefined' ? readCachedKahf() : null,
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [alignment, setAlignment] = useState<StoredAcousticAlignment | null>(() =>
    typeof window !== 'undefined' ? getCachedMushafAlignment(KAHF_KEY) : null,
  );
  const [alignmentLoading, setAlignmentLoading] = useState(false);
  const [activeIdx, setActiveIdx] = useState<number>(0);
  const [autoScroll, setAutoScroll] = useState(true);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [scrubValue, setScrubValue] = useState(0);
  const isScrubbingRef = useRef(false);
  const scrubValueRef = useRef(0);
  const [theme, setTheme] = useState<'warm' | 'dark'>(() => {
    if (typeof document !== 'undefined' && document.documentElement.classList.contains('dark')) {
      return 'dark';
    }
    return 'warm';
  });
  const [fontSize, setFontSize] = useState<number>(() => {
    if (typeof window === 'undefined') return 26;
    return window.innerWidth < 420 ? 22 : window.innerWidth < 768 ? 24 : 28;
  });

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const ayahRefs = useRef<Map<number, HTMLSpanElement>>(new Map());
  const lastScrolledIdxRef = useRef<number>(-1);

  const kahfSurah = useMemo(() => QURAN_SURAHS.find((s) => s.number === 18) ?? null, []);
  const isKahfLoaded = currentSurah?.number === 18;
  const isKahfPlaying = isKahfLoaded && isPlaying;
  const isKahfBuffering = isKahfLoaded && isBuffering;
  const effectiveDuration =
    isKahfLoaded && Number.isFinite(duration) && duration > 0
      ? duration
      : alignment?.duration && alignment.duration > 0
        ? alignment.duration
        : kahfSurah?.durationSeconds ?? 1936;
  const effectiveTime = isScrubbing ? scrubValue : isKahfLoaded ? currentTime : 0;

  const ranges: TimingRange[] = useMemo(() => {
    if (!alignment?.timings?.length) return [];
    const actualDur = isKahfLoaded && Number.isFinite(duration) && duration > 0 ? duration : 0;
    if (actualDur > 0 && alignment.duration > 0) {
      return scaleAlignedRanges(alignment.timings, alignment.duration, actualDur);
    }
    return alignment.timings;
  }, [alignment, isKahfLoaded, duration]);

  const fetchKahf = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('https://api.alquran.cloud/v1/surah/18/quran-uthmani');
      if (!res.ok) throw new Error('Failed to load Surah Al-Kahf');
      const json = (await res.json()) as {
        data?: { ayahs?: { numberInSurah: number; text: string; page: number }[] };
      };
      const items = json.data?.ayahs;
      if (!Array.isArray(items) || items.length === 0) {
        throw new Error('Invalid Surah Al-Kahf payload');
      }
      const mapped: KahfAyah[] = items.map((a) => ({
        numberInSurah: a.numberInSurah,
        text: stripLeadingBasmalah(a.text, a.numberInSurah),
        page: a.page,
      }));
      saveCachedKahf(mapped);
      setAyahs(mapped);
    } catch {
      setError('تعذّر تحميل نص سورة الكهف حاليًا — تأكد من الاتصال بالإنترنت وأعد المحاولة.');
    } finally {
      setLoading(false);
    }
  }, []);

  // Load text + acoustic alignment when modal opens
  useEffect(() => {
    if (!open) return;

    // Sync initial theme with site dark mode when opening
    if (typeof document !== 'undefined') {
      setTheme(document.documentElement.classList.contains('dark') ? 'dark' : 'warm');
    }

    const cached = readCachedKahf();
    if (cached) {
      setAyahs(cached);
    } else {
      void fetchKahf();
    }

    const cachedAlign = getCachedMushafAlignment(KAHF_KEY);
    if (cachedAlign) {
      setAlignment(cachedAlign);
    } else {
      setAlignmentLoading(true);
      let cancelled = false;
      fetchMushafAlignment(18)
        .then((res) => {
          if (!cancelled && res) setAlignment(res);
        })
        .catch(() => {
          // Graceful fallback: reading still works even if alignment is temporarily unreachable
        })
        .finally(() => {
          if (!cancelled) setAlignmentLoading(false);
        });
      return () => {
        cancelled = true;
      };
    }
  }, [open, fetchKahf]);

  // High-precision active ayah tracking while Surah Al-Kahf is loaded
  useEffect(() => {
    if (!open || !isKahfLoaded || ranges.length === 0) return;

    const updateFromClock = () => {
      const t = getExactTime();
      const idx = findActiveAyahIndex(ranges, t);
      setActiveIdx((prev) => (prev === idx ? prev : idx));
    };

    updateFromClock();
    const timer = window.setInterval(updateFromClock, 120);
    return () => window.clearInterval(timer);
  }, [open, isKahfLoaded, ranges, getExactTime]);

  // Smooth auto-scroll keeping the active orange ayah comfortably in view
  useEffect(() => {
    if (!open || !autoScroll || !isKahfLoaded || ranges.length === 0) return;
    if (lastScrolledIdxRef.current === activeIdx) return;
    const el = ayahRefs.current.get(activeIdx + 1);
    const container = scrollContainerRef.current;
    if (!el || !container) return;

    lastScrolledIdxRef.current = activeIdx;
    const elRect = el.getBoundingClientRect();
    const containerRect = container.getBoundingClientRect();
    const inComfortableBand =
      elRect.top >= containerRect.top + 80 && elRect.bottom <= containerRect.bottom - 90;
    if (!inComfortableBand) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [open, autoScroll, isKahfLoaded, ranges.length, activeIdx]);

  const handleTogglePlay = useCallback(() => {
    if (!kahfSurah || kahfSurah.comingSoon) return;
    if (isKahfLoaded) {
      togglePlayPause();
    } else {
      playSurah(kahfSurah);
    }
  }, [kahfSurah, isKahfLoaded, togglePlayPause, playSurah]);

  const handleSkip = useCallback(
    (deltaSec: number) => {
      if (!kahfSurah || kahfSurah.comingSoon) return;
      if (!isKahfLoaded) {
        playSurah(kahfSurah);
        seekTo(Math.max(0, deltaSec), { play: true });
      } else {
        seekBy(deltaSec);
      }
    },
    [kahfSurah, isKahfLoaded, playSurah, seekTo, seekBy],
  );

  const handleJumpToAyah = useCallback(
    (ayahNumber: number) => {
      if (!kahfSurah || kahfSurah.comingSoon) return;
      const idx = ayahNumber - 1;
      const range = ranges[idx];
      if (!range) {
        if (!isKahfLoaded) playSurah(kahfSurah);
        return;
      }
      const target = getSeekTargetForRange(range);
      setActiveIdx(idx);
      lastScrolledIdxRef.current = idx;
      if (!isKahfLoaded) {
        playSurah(kahfSurah);
      }
      seekTo(target, { play: true });
    },
    [kahfSurah, ranges, isKahfLoaded, playSurah, seekTo],
  );

  const handleStepAyah = useCallback(
    (delta: number) => {
      if (!ayahs || ayahs.length === 0) return;
      const base = isKahfLoaded ? activeIdx + 1 : 1;
      const next = Math.max(1, Math.min(ayahs.length, base + delta));
      handleJumpToAyah(next);
    },
    [ayahs, isKahfLoaded, activeIdx, handleJumpToAyah],
  );

  const handleScrubCommit = useCallback(
    (nextSec: number) => {
      if (!isScrubbingRef.current && !isScrubbing) return;
      isScrubbingRef.current = false;
      setIsScrubbing(false);
      const target = Number.isFinite(nextSec) ? nextSec : scrubValueRef.current;
      if (!kahfSurah || kahfSurah.comingSoon) return;
      if (!isKahfLoaded) {
        playSurah(kahfSurah);
      }
      seekTo(target, { play: true });
      if (ranges.length > 0) {
        setActiveIdx(findActiveAyahIndex(ranges, target));
      }
    },
    [isScrubbing, kahfSurah, isKahfLoaded, playSurah, seekTo, ranges],
  );

  // Body scroll lock & keyboard shortcuts
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON') return;
      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleSkip(10);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleSkip(-10);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose, handleTogglePlay, handleSkip]);

  const pages = useMemo(() => {
    if (!ayahs) return [];
    const grouped = new Map<number, KahfAyah[]>();
    for (const a of ayahs) {
      const list = grouped.get(a.page) ?? [];
      list.push(a);
      grouped.set(a.page, list);
    }
    return Array.from(grouped.entries()).sort((a, b) => a[0] - b[0]);
  }, [ayahs]);

  if (!open || typeof document === 'undefined') return null;

  const isDark = theme === 'dark';
  const progressPct =
    effectiveDuration > 0 ? Math.min(100, Math.max(0, (effectiveTime / effectiveDuration) * 100)) : 0;

  return createPortal(
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="مصحف سورة الكهف"
    >
      <button
        type="button"
        aria-label="إغلاق مصحف سورة الكهف"
        onClick={onClose}
        className="backdrop-enter absolute inset-0 bg-[#0C1A13]/65 backdrop-blur-[3px]"
      />

      <div
        className={`relative flex h-[100dvh] w-full flex-col overflow-hidden shadow-2xl sm:h-[92dvh] sm:max-w-4xl sm:rounded-2xl sm:border ${
          isDark
            ? 'bg-[#0F1F18] text-[#F4ECE0] sm:border-[#2B4B3B]'
            : 'bg-[#FAF5EB] text-[#14261D] sm:border-[#DFD5C3]'
        }`}
      >
        {/* Top Header */}
        <header
          className={`flex shrink-0 items-center justify-between gap-2 border-b px-3 py-2.5 pt-[max(0.625rem,env(safe-area-inset-top))] sm:px-5 sm:py-3 ${
            isDark
              ? 'border-[#234334] bg-[#0B1712] text-[#FCF1E5]'
              : 'border-[#E3D8C5] bg-[#11241B] text-[#FCF1E5]'
          }`}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#C8AA76]/20 text-[#C8AA76]">
              <BookOpen className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <h2 className="truncate font-quran text-lg font-bold leading-tight text-[#FCF1E5] sm:text-xl">
                سورة الكهف
              </h2>
              <p className="truncate text-[11px] text-[#C8AA76]">
                مكية • ١١٠ آية • اضغط على أي آية للاستماع
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
            <button
              type="button"
              onClick={() => setAutoScroll((v) => !v)}
              title={autoScroll ? 'إيقاف التتبع التلقائي' : 'تفعيل التتبع التلقائي'}
              aria-pressed={autoScroll}
              className={`flex h-9 items-center gap-1 touch-manipulation rounded-lg border px-2 text-[11px] font-semibold transition-colors ${
                autoScroll
                  ? 'border-[#FB923C]/50 bg-[#EA580C]/25 text-[#FDBA74]'
                  : 'border-white/15 bg-white/5 text-[#FCF1E5]/75 hover:bg-white/10'
              }`}
            >
              <Crosshair className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">تتبع</span>
            </button>
            <button
              type="button"
              onClick={() => setFontSize((s) => Math.max(18, s - 2))}
              aria-label="تصغير الخط"
              className="flex h-9 w-9 touch-manipulation items-center justify-center rounded-lg text-[#FCF1E5]/85 hover:bg-[#1A3528] hover:text-[#FCF1E5]"
            >
              <Minus className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setFontSize((s) => Math.min(40, s + 2))}
              aria-label="تكبير الخط"
              className="flex h-9 w-9 touch-manipulation items-center justify-center rounded-lg text-[#FCF1E5]/85 hover:bg-[#1A3528] hover:text-[#FCF1E5]"
            >
              <Plus className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setTheme((t) => (t === 'warm' ? 'dark' : 'warm'))}
              aria-label={isDark ? 'الوضع الدافئ' : 'الوضع الليلي'}
              className="flex h-9 w-9 touch-manipulation items-center justify-center rounded-lg text-[#FCF1E5]/85 hover:bg-[#1A3528] hover:text-[#FCF1E5]"
            >
              {isDark ? <Sun className="h-4 w-4 text-[#C8AA76]" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="flex h-9 w-9 touch-manipulation items-center justify-center rounded-lg text-[#FCF1E5]/85 hover:bg-[#1A3528] hover:text-[#FCF1E5]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Scrollable Mushaf Content */}
        <div
          ref={scrollContainerRef}
          className="flex-1 overflow-y-auto overscroll-contain px-3 py-4 sm:px-7 sm:py-6"
        >
          {/* Pinned Exact Hadith Card */}
          <div
            className={`mx-auto mb-5 max-w-3xl rounded-2xl border px-4 py-4 text-center sm:mb-6 sm:px-6 ${
              isDark
                ? 'border-[#C8AA76]/35 bg-[#C8AA76]/10 text-[#F8EFE0]'
                : 'border-[#C8AA76]/45 bg-[#C8AA76]/12 text-[#11241B]'
            }`}
          >
            <p className="font-display text-base font-bold leading-relaxed sm:text-xl">
              {KAHF_HADITH.text}
            </p>
            <div
              className={`mt-2.5 space-y-0.5 border-t pt-2.5 text-[11px] leading-relaxed sm:text-xs ${
                isDark
                  ? 'border-[#C8AA76]/25 text-[#E5D7BE]/85'
                  : 'border-[#C8AA76]/30 text-[#526058]'
              }`}
            >
              <p>{KAHF_HADITH.line1}</p>
              <p>{KAHF_HADITH.line2}</p>
              <p>{KAHF_HADITH.line3}</p>
            </div>
          </div>

          {hasError && isKahfLoaded && (
            <div className="mx-auto mb-4 max-w-3xl rounded-xl border border-[#935649]/35 bg-[#935649]/10 px-4 py-2.5 text-center text-xs font-semibold text-[#7B4539]">
              تعذّر تشغيل الصوت حاليًا — تأكد من الاتصال بالإنترنت واضغط تشغيل مرة أخرى.
            </div>
          )}

          {loading && !ayahs ? (
            <div className="flex flex-col items-center justify-center gap-3 py-16 text-sm opacity-75">
              <Loader2 className="h-7 w-7 animate-spin text-[#EA580C]" />
              <span>جارٍ تحميل سورة الكهف...</span>
            </div>
          ) : error && !ayahs ? (
            <div className="mx-auto flex max-w-md flex-col items-center gap-3 rounded-2xl border border-[#935649]/30 bg-[#935649]/10 px-5 py-8 text-center text-sm">
              <p className={isDark ? 'text-[#F3C5BA]' : 'text-[#7B4539]'}>{error}</p>
              <button
                type="button"
                onClick={() => void fetchKahf()}
                className="inline-flex h-10 touch-manipulation items-center gap-1.5 rounded-xl bg-[#EA580C] px-4 text-xs font-bold text-white hover:bg-[#C2410C]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                إعادة المحاولة
              </button>
            </div>
          ) : (
            <div className="mx-auto max-w-3xl space-y-5 pb-4 sm:space-y-6">
              {pages.map(([pageNum, pageAyahs], idx) => (
                <section
                  key={pageNum}
                  className={`rounded-2xl border px-3.5 py-5 sm:px-8 sm:py-7 ${
                    isDark
                      ? 'border-[#254435] bg-[#13261D]'
                      : 'border-[#E6DBC8] bg-[#FFFDF8] shadow-sm'
                  }`}
                >
                  {idx === 0 && (
                    <div className="mb-6 text-center">
                      <div
                        className={`inline-block rounded-xl border px-6 py-2 font-quran text-2xl font-bold sm:text-3xl ${
                          isDark
                            ? 'border-[#C8AA76]/40 bg-[#C8AA76]/10 text-[#E9D1A3]'
                            : 'border-[#C8AA76]/50 bg-[#C8AA76]/12 text-[#11241B]'
                        }`}
                      >
                        سُورَةُ الكَهْفِ
                      </div>
                      <p
                        className={`mt-4 font-quran text-xl sm:text-2xl ${
                          isDark ? 'text-[#F4ECE0]' : 'text-[#11241B]'
                        }`}
                      >
                        {BASMALAH_TEXT}
                      </p>
                    </div>
                  )}

                  <p
                    className="font-quran text-right leading-[2.35] sm:text-justify sm:leading-[2.45]"
                    style={{ fontSize: `${fontSize}px` }}
                    dir="rtl"
                  >
                    {pageAyahs.map((ayah) => {
                      const isActive =
                        isKahfLoaded && ranges.length > 0 && activeIdx === ayah.numberInSurah - 1;
                      const canSeek = !QURAN_UNDER_REVISION && ranges.length > 0;
                      return (
                        <span
                          key={ayah.numberInSurah}
                          ref={(node) => {
                            if (node) ayahRefs.current.set(ayah.numberInSurah, node);
                            else ayahRefs.current.delete(ayah.numberInSurah);
                          }}
                          role={canSeek ? 'button' : undefined}
                          tabIndex={canSeek ? 0 : undefined}
                          onClick={canSeek ? () => handleJumpToAyah(ayah.numberInSurah) : undefined}
                          onKeyDown={
                            canSeek
                              ? (e) => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    handleJumpToAyah(ayah.numberInSurah);
                                  }
                                }
                              : undefined
                          }
                          title={canSeek ? `الانتقال إلى الآية ${ayah.numberInSurah}` : undefined}
                          className={`rounded-lg px-1 py-0.5 transition-colors duration-150 ${
                            canSeek ? 'cursor-pointer touch-manipulation' : ''
                          } ${
                            isActive
                              ? isDark
                                ? 'bg-[#EA580C]/40 text-[#FFF7ED] ring-1 ring-[#FB923C]/80'
                                : 'bg-[#FFEDD5] text-[#7C2D12] ring-1 ring-[#EA580C]/65'
                              : canSeek
                                ? isDark
                                  ? 'active:bg-[#EA580C]/20 sm:hover:bg-[#EA580C]/15'
                                  : 'active:bg-[#EA580C]/15 sm:hover:bg-[#FFEDD5]/70'
                                : ''
                          }`}
                        >
                          <span>{ayah.text}</span>{' '}
                          <span
                            className={`mx-0.5 inline-flex items-center justify-center font-sans text-[0.65em] font-semibold ${
                              isActive
                                ? isDark
                                  ? 'text-[#FDBA74]'
                                  : 'text-[#C2410C]'
                                : isDark
                                  ? 'text-[#C8AA76]'
                                  : 'text-[#8C6B2D]'
                            }`}
                          >
                            ﴿{toArabicDigits(ayah.numberInSurah)}﴾
                          </span>
                        </span>
                      );
                    })}
                  </p>

                  <div
                    className={`mt-5 flex items-center justify-center border-t pt-3 text-[11px] font-semibold tabular-nums ${
                      isDark
                        ? 'border-[#234334] text-[#C8AA76]/80'
                        : 'border-[#EAE0CE] text-[#7A5B21]'
                    }`}
                  >
                    <span>صفحة {toArabicDigits(pageNum)}</span>
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>

        {/* Sticky Bottom Recitation Control Bar */}
        {QURAN_UNDER_REVISION ? (
          <div
            className={`shrink-0 border-t px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2.5 text-center text-xs font-semibold sm:px-6 ${
              isDark
                ? 'border-[#234334] bg-[#0B1712] text-[#E8CFA0]'
                : 'border-[#DFD5C3] bg-[#FDF6E7] text-[#6E4F16]'
            }`}
          >
            الاستماع الصوتي متوقف مؤقتًا ({QURAN_UNDER_REVISION_LABEL}) — يمكنك قراءة السورة كاملة.
          </div>
        ) : kahfSurah && !kahfSurah.comingSoon && (
          <div
            className={`shrink-0 border-t px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2.5 sm:px-6 ${
              isDark
                ? 'border-[#234334] bg-[#0B1712] text-[#FCF1E5]'
                : 'border-[#DFD5C3] bg-[#F4ECE0] text-[#11241B]'
            }`}
          >
            <div className="mx-auto max-w-3xl space-y-2">
              {/* Scrubber Bar (LTR so playback progresses naturally on all devices) */}
              <div className="flex items-center gap-2.5" dir="ltr">
                <span className="w-11 shrink-0 text-right font-mono text-[11px] tabular-nums opacity-80">
                  {formatPlaybackTime(effectiveTime)}
                </span>
                <div className="relative flex flex-1 items-center">
                  <div
                    className={`pointer-events-none h-1.5 w-full overflow-hidden rounded-full ${
                      isDark ? 'bg-[#234334]' : 'bg-[#D6C9B4]'
                    }`}
                  >
                    <div
                      className="h-full rounded-full bg-[#EA580C]"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={Math.max(1, Math.floor(effectiveDuration))}
                    step={1}
                    value={Math.min(effectiveDuration, effectiveTime)}
                    aria-label="التحكم في وقت تلاوة سورة الكهف"
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      scrubValueRef.current = val;
                      isScrubbingRef.current = true;
                      setIsScrubbing(true);
                      setScrubValue(val);
                    }}
                    onPointerUp={() => handleScrubCommit(scrubValueRef.current)}
                    onMouseUp={() => handleScrubCommit(scrubValueRef.current)}
                    onTouchEnd={() => handleScrubCommit(scrubValueRef.current)}
                    onKeyUp={() => handleScrubCommit(scrubValueRef.current)}
                    className="absolute inset-0 z-10 h-8 w-full cursor-pointer touch-pan-y opacity-0"
                  />
                </div>
                <span className="w-11 shrink-0 font-mono text-[11px] tabular-nums opacity-80">
                  {formatPlaybackTime(effectiveDuration)}
                </span>
              </div>

              {/* Transport Controls */}
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0 flex-1 text-right">
                  <p className="truncate text-xs font-bold">
                    بصوت الشيخ محمد حامد جازية
                  </p>
                  <p className={`truncate text-[11px] ${isDark ? 'text-[#C8AA76]' : 'text-[#7A5B21]'}`}>
                    {alignmentLoading
                      ? 'جارٍ مزامنة الآيات...'
                      : isKahfLoaded && ranges.length > 0
                        ? `الآية ${toArabicDigits(activeIdx + 1)} من ${toArabicDigits(ayahs?.length ?? 110)}`
                        : ranges.length > 0
                          ? 'اضغط على أي آية للتلاوة منها'
                          : 'تحكّم في التقديم والتأخير'}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-1 sm:gap-2">
                  <button
                    type="button"
                    onClick={() => handleStepAyah(-1)}
                    disabled={ranges.length === 0}
                    aria-label="الآية السابقة"
                    title="الآية السابقة"
                    className={`flex h-9 w-9 touch-manipulation items-center justify-center rounded-xl transition-colors disabled:opacity-40 ${
                      isDark ? 'hover:bg-[#1B3529]' : 'hover:bg-[#E7DAC6]'
                    }`}
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSkip(-10)}
                    aria-label="تأخير 10 ثوانٍ"
                    title="تأخير 10 ثوانٍ"
                    className={`flex h-9 items-center gap-0.5 touch-manipulation rounded-xl px-2 text-[11px] font-bold transition-colors ${
                      isDark ? 'hover:bg-[#1B3529]' : 'hover:bg-[#E7DAC6]'
                    }`}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span className="tabular-nums">10</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleTogglePlay}
                    aria-label={isKahfPlaying ? 'إيقاف مؤقت' : 'تشغيل التلاوة'}
                    className="flex h-11 w-11 touch-manipulation items-center justify-center rounded-full bg-[#EA580C] text-white shadow-md transition-transform hover:bg-[#C2410C] active:scale-95"
                  >
                    {isKahfBuffering ? (
                      <Loader2 className="h-5 w-5 animate-spin" />
                    ) : isKahfPlaying ? (
                      <Pause className="h-5 w-5 fill-current" />
                    ) : (
                      <Play className="h-5 w-5 translate-x-[-1px] fill-current" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSkip(10)}
                    aria-label="تقديم 10 ثوانٍ"
                    title="تقديم 10 ثوانٍ"
                    className={`flex h-9 items-center gap-0.5 touch-manipulation rounded-xl px-2 text-[11px] font-bold transition-colors ${
                      isDark ? 'hover:bg-[#1B3529]' : 'hover:bg-[#E7DAC6]'
                    }`}
                  >
                    <span className="tabular-nums">10</span>
                    <RotateCw className="h-3.5 w-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleStepAyah(1)}
                    disabled={ranges.length === 0}
                    aria-label="الآية التالية"
                    title="الآية التالية"
                    className={`flex h-9 w-9 touch-manipulation items-center justify-center rounded-xl transition-colors disabled:opacity-40 ${
                      isDark ? 'hover:bg-[#1B3529]' : 'hover:bg-[#E7DAC6]'
                    }`}
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}

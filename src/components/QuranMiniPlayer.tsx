import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  BookOpen,
  Loader2,
  Moon,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  RotateCw,
  SkipBack,
  SkipForward,
  X,
} from 'lucide-react';
import {
  QURAN_LOOP_LIMITS,
  QURAN_SLEEP_MINUTES,
  useQuranAudio,
  type SleepTimerOption,
} from '../context/QuranAudioContext';
import { formatPlaybackTime } from '../lib/playbackStorage';
import { QURAN_UNDER_REVISION, QURAN_UNDER_REVISION_LABEL } from '../config/defaults';
import { BrandLogo } from './BrandLogo';
const VisualMushafModal = lazy(() =>
  import('./VisualMushafModal').then((m) => ({ default: m.VisualMushafModal })),
);

/**
 * Floating interactive Quran audio player visible across the site whenever a surah is active.
 * On /quran it automatically appears when the top inline player scrolls out of view, so visitors
 * can scrub/seek, skip ±15s, or set a sleep timer from anywhere without scrolling back up.
 */
export function QuranMiniPlayer() {
  const {
    currentSurah,
    isPlaying,
    isBuffering,
    hasError,
    currentTime,
    duration,
    sleepTimerMode,
    sleepRemainingSeconds,
    loopStart,
    loopEnd,
    loopRepeatLimit,
    loopCompletedCount,
    togglePlayPause,
    playNext,
    playPrev,
    seekTo,
    seekBy,
    setSleepTimer,
    setLoopStartAt,
    setLoopEndAt,
    setLoopRepeatLimit,
    clearLoop,
    closePlayer,
  } = useQuranAudio();
  const { pathname } = useLocation();
  const [topPlayerHidden, setTopPlayerHidden] = useState(false);
  const [sleepMenuOpen, setSleepMenuOpen] = useState(false);
  const [loopMenuOpen, setLoopMenuOpen] = useState(false);
  const [mushafOpen, setMushafOpen] = useState(false);
  const sleepWrapRef = useRef<HTMLDivElement | null>(null);
  const loopWrapRef = useRef<HTMLDivElement | null>(null);

  const isQuranRoute = pathname === '/quran';

  useEffect(() => {
    if (!sleepMenuOpen && !loopMenuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (sleepWrapRef.current && !sleepWrapRef.current.contains(e.target as Node)) {
        setSleepMenuOpen(false);
      }
      if (loopWrapRef.current && !loopWrapRef.current.contains(e.target as Node)) {
        setLoopMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [sleepMenuOpen, loopMenuOpen]);

  useEffect(() => {
    if (!isQuranRoute || !currentSurah) {
      setTopPlayerHidden(false);
      return;
    }

    let observer: IntersectionObserver | null = null;
    let rafId = 0;

    const attach = () => {
      const el = document.getElementById('quran-top-player');
      if (!el) {
        setTopPlayerHidden(window.scrollY > 360);
        return;
      }

      if (typeof IntersectionObserver !== 'undefined') {
        observer = new IntersectionObserver(
          (entries) => {
            const entry = entries[0];
            setTopPlayerHidden(!entry.isIntersecting);
          },
          { threshold: 0.08 },
        );
        observer.observe(el);
      } else {
        const onScroll = () => {
          const rect = el.getBoundingClientRect();
          setTopPlayerHidden(rect.bottom < 40);
        };
        onScroll();
        window.addEventListener('scroll', onScroll, { passive: true });
        return () => window.removeEventListener('scroll', onScroll);
      }
      return undefined;
    };

    let cleanupScroll: (() => void) | undefined;
    rafId = window.requestAnimationFrame(() => {
      cleanupScroll = attach();
    });

    return () => {
      window.cancelAnimationFrame(rafId);
      observer?.disconnect();
      cleanupScroll?.();
    };
  }, [isQuranRoute, currentSurah]);

  if (QURAN_UNDER_REVISION || !currentSurah || pathname.startsWith('/admin')) {
    return null;
  }

  if (isQuranRoute && !topPlayerHidden) {
    return mushafOpen ? (
      <Suspense fallback={null}>
        <VisualMushafModal open={mushafOpen} onClose={() => setMushafOpen(false)} />
      </Suspense>
    ) : null;
  }

  const pct = duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;
  const sleepActive = sleepTimerMode !== 'off';
  const loopActive = loopStart !== null && loopEnd !== null && loopEnd > loopStart + 1;
  const loopStartPct =
    duration > 0 && loopStart !== null ? Math.min(100, Math.max(0, (loopStart / duration) * 100)) : 0;
  const loopEndPct =
    duration > 0 && loopEnd !== null ? Math.min(100, Math.max(0, (loopEnd / duration) * 100)) : 0;

  const selectSleep = (opt: SleepTimerOption) => {
    setSleepTimer(opt);
    setSleepMenuOpen(false);
  };

  return (
    <>
      <aside
        aria-label="مشغل القرآن المصغر"
        className="mini-player-enter fixed inset-x-3 bottom-[calc(68px+env(safe-area-inset-bottom))] z-40 mx-auto max-w-2xl rounded-2xl border border-[#234334] bg-[#11241B]/95 text-[#FCF1E5] shadow-2xl backdrop-blur-md md:inset-x-6 md:bottom-5"
      >
        {/* Interactive scrubbable seek bar */}
        <div className="px-3 pt-2 sm:px-4 sm:pt-2.5" dir="ltr">
          <div className="group/seek relative flex h-5 items-center">
            <div className="pointer-events-none relative h-1.5 w-full overflow-hidden rounded-full bg-[#234334] transition-all group-hover/seek:h-2">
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
                className="relative h-full rounded-full bg-[#C8AA76]"
                style={{ width: `${pct}%` }}
              />
            </div>
            {duration > 0 && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#11241B] bg-[#FCF1E5] shadow-md transition-transform group-hover/seek:scale-110"
                style={{ left: `${pct}%` }}
              />
            )}
            <input
              type="range"
              min={0}
              max={duration > 0 ? duration : 100}
              step={1}
              value={duration > 0 ? Math.min(currentTime, duration) : 0}
              disabled={duration <= 0}
              onChange={(e) => seekTo(Number(e.target.value))}
              aria-label={`تقديم أو تأخير ${currentSurah.name}`}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
            />
          </div>
          <div className="mt-0.5 flex items-center justify-between text-[10px] font-medium text-[#FCF1E5]/70 tabular-nums">
            <span>{formatPlaybackTime(currentTime)}</span>
            <span>{duration > 0 ? formatPlaybackTime(duration) : '--:--'}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 px-3 pb-2.5 pt-1 sm:flex-nowrap sm:gap-3 sm:px-4">
          {isQuranRoute ? (
            <button
              type="button"
              onClick={() =>
                document
                  .getElementById('quran-top-player')
                  ?.scrollIntoView({ behavior: 'smooth', block: 'center' })
              }
              className="relative flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#C8AA76]/35 bg-gradient-to-br from-[#1B3A2C] via-[#12261D] to-[#0B1711] p-1 shadow-inner sm:h-11 sm:w-11"
              aria-label={`الانتقال إلى مشغل ${currentSurah.name} بالأعلى`}
              title="الانتقال للمشغل الكامل"
            >
              {isPlaying ? (
                <span
                  aria-hidden="true"
                  className="flex items-end justify-center gap-0.5 pb-0.5"
                >
                  <span className="eq-bar eq-bar-1" />
                  <span className="eq-bar eq-bar-2" />
                  <span className="eq-bar eq-bar-3" />
                </span>
              ) : (
                <BrandLogo onDark className="w-7 sm:w-8" alt={currentSurah.name} />
              )}
            </button>
          ) : (
            <Link
              to="/quran"
              aria-label={`العودة إلى صفحة القرآن الكريم: ${currentSurah.name}`}
              className="relative flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#C8AA76]/35 bg-gradient-to-br from-[#1B3A2C] via-[#12261D] to-[#0B1711] p-1 shadow-inner sm:h-11 sm:w-11"
            >
              {isPlaying ? (
                <span
                  aria-hidden="true"
                  className="flex items-end justify-center gap-0.5 pb-0.5"
                >
                  <span className="eq-bar eq-bar-1" />
                  <span className="eq-bar eq-bar-2" />
                  <span className="eq-bar eq-bar-3" />
                </span>
              ) : (
                <BrandLogo onDark className="w-7 sm:w-8" alt={currentSurah.name} />
              )}
            </Link>
          )}

          <div className="min-w-0 flex-1">
            {isQuranRoute ? (
              <p className="truncate font-display text-base font-bold text-[#FCF1E5] sm:text-lg">
                {currentSurah.name}
              </p>
            ) : (
              <Link
                to="/quran"
                className="block truncate font-display text-base font-bold text-[#FCF1E5] sm:text-lg"
              >
                {currentSurah.name}
              </Link>
            )}
            <p className="truncate text-[11px] text-[#C8AA76]">
              {hasError
                ? 'تعذّر تحميل الصوت — اضغط لإعادة المحاولة'
                : isBuffering
                  ? 'جارٍ التحميل...'
                  : loopActive
                    ? `تكرار ${formatPlaybackTime(loopStart!)}–${formatPlaybackTime(loopEnd!)}${
                        loopRepeatLimit !== null ? ` (${loopCompletedCount + 1}/${loopRepeatLimit})` : ''
                      }`
                    : sleepActive
                      ? sleepTimerMode === 'end-of-surah'
                        ? 'إيقاف تلقائي عند نهاية السورة'
                        : `مؤقت النوم: ${formatPlaybackTime(sleepRemainingSeconds)}`
                      : currentSurah.variantLabel
                        ? `السورة رقم ${currentSurah.number} · ${currentSurah.variantLabel}`
                        : `السورة رقم ${currentSurah.number}`}
              {QURAN_UNDER_REVISION ? ` · ${QURAN_UNDER_REVISION_LABEL}` : ''}
            </p>
          </div>

          {/* Mobile-only quick Close so it always sits cleanly on row 1 */}
          <div className="flex shrink-0 items-center gap-1 sm:hidden">
            <button
              type="button"
              onClick={() => setMushafOpen(true)}
              aria-label="فتح المصحف"
              title="فتح المصحف"
              className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#EA580C] px-2 text-[11px] font-bold text-white transition-colors hover:bg-[#C2410C]"
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>المصحف</span>
            </button>
            <button
              type="button"
              onClick={closePlayer}
              aria-label="إغلاق مشغل القرآن"
              title="إغلاق المشغل"
              className="flex h-8 w-8 items-center justify-center rounded-full text-[#FCF1E5]/70 transition-colors hover:bg-[#935649]/30 hover:text-[#FCF1E5]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex w-full shrink-0 items-center justify-between gap-1 border-t border-[#234334]/70 pt-1.5 sm:w-auto sm:justify-end sm:border-t-0 sm:pt-0">
            {/* Desktop Open Mushaf */}
            <button
              type="button"
              onClick={() => setMushafOpen(true)}
              aria-label="فتح المصحف"
              title="فتح المصحف"
              className="hidden h-8 items-center gap-1.5 rounded-lg bg-[#EA580C] px-2.5 text-[11px] font-bold text-white transition-colors hover:bg-[#C2410C] sm:inline-flex"
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>المصحف</span>
            </button>

            <div className="flex items-center gap-1">
              {/* Compact A–B Loop menu */}
              <div ref={loopWrapRef} className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setSleepMenuOpen(false);
                    setLoopMenuOpen((v) => !v);
                  }}
                  aria-label="تكرار مقطع (A-B)"
                  aria-expanded={loopMenuOpen}
                  title="تكرار مقطع للحفظ (A-B)"
                  className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
                    loopStart !== null
                      ? 'bg-[#C8AA76]/25 text-[#C8AA76]'
                      : 'text-[#FCF1E5]/75 hover:bg-[#173024] hover:text-[#FCF1E5]'
                  }`}
                >
                  <Repeat className="h-3.5 w-3.5" />
                </button>

                {loopMenuOpen && (
                  <div
                    role="menu"
                    className="absolute bottom-full right-0 z-50 mb-2.5 w-52 overflow-hidden rounded-xl border border-[#234334] bg-[#0F2018] p-2 text-[#FCF1E5] shadow-2xl sm:left-0 sm:right-auto"
                  >
                    <p className="px-1.5 pb-1.5 text-[10px] font-bold text-[#C8AA76]">تكرار مقطع للحفظ (A-B)</p>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => setLoopStartAt()}
                        disabled={duration <= 0}
                        className={`h-8 flex-1 rounded-lg border px-2 text-[11px] font-bold tabular-nums transition-colors disabled:opacity-40 ${
                          loopStart !== null
                            ? 'border-[#C8AA76] bg-[#C8AA76]/20 text-[#C8AA76]'
                            : 'border-[#234334] bg-[#173024] text-[#FCF1E5]/90 hover:border-[#C8AA76]/60'
                        }`}
                      >
                        {loopStart !== null ? `A ${formatPlaybackTime(loopStart)}` : 'بداية A'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setLoopEndAt()}
                        disabled={duration <= 0 || loopStart === null}
                        className={`h-8 flex-1 rounded-lg border px-2 text-[11px] font-bold tabular-nums transition-colors disabled:opacity-40 ${
                          loopEnd !== null
                            ? 'border-[#C8AA76] bg-[#C8AA76]/20 text-[#C8AA76]'
                            : 'border-[#234334] bg-[#173024] text-[#FCF1E5]/90 hover:border-[#C8AA76]/60'
                        }`}
                      >
                        {loopEnd !== null ? `B ${formatPlaybackTime(loopEnd)}` : 'نهاية B'}
                      </button>
                    </div>

                    {loopActive && (
                      <div className="mt-2 flex items-center justify-between gap-1">
                        {[{ label: 'مفتوح', val: null }, ...QURAN_LOOP_LIMITS.map((n) => ({ label: `${n}×`, val: n }))].map(
                          (opt) => (
                            <button
                              key={opt.label}
                              type="button"
                              onClick={() => setLoopRepeatLimit(opt.val)}
                              className={`h-6 flex-1 rounded text-[10px] font-bold tabular-nums transition-colors ${
                                loopRepeatLimit === opt.val
                                  ? 'bg-[#C8AA76] text-[#11241B]'
                                  : 'bg-[#173024] text-[#FCF1E5]/80 hover:bg-[#234334]'
                              }`}
                            >
                              {opt.label}
                            </button>
                          ),
                        )}
                      </div>
                    )}

                    {(loopStart !== null || loopEnd !== null) && (
                      <button
                        type="button"
                        onClick={() => {
                          clearLoop();
                          setLoopMenuOpen(false);
                        }}
                        className="mt-2 flex w-full items-center justify-center rounded-lg border-t border-[#234334] pt-2 text-[11px] font-bold text-[#F8B4A6] hover:text-white"
                      >
                        إلغاء التكرار
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Compact Sleep Timer menu */}
              <div ref={sleepWrapRef} className="relative">
                <button
                  type="button"
                  onClick={() => setSleepMenuOpen((v) => !v)}
                  aria-label="مؤقت النوم"
                  aria-expanded={sleepMenuOpen}
                  title={
                    sleepActive
                      ? sleepTimerMode === 'end-of-surah'
                        ? 'مؤقت النوم: نهاية السورة'
                        : `مؤقت النوم: ${formatPlaybackTime(sleepRemainingSeconds)}`
                      : 'مؤقت النوم'
                  }
                  className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
                    sleepActive
                      ? 'bg-[#C8AA76]/25 text-[#C8AA76]'
                      : 'text-[#FCF1E5]/75 hover:bg-[#173024] hover:text-[#FCF1E5]'
                  }`}
                >
                  <Moon className="h-3.5 w-3.5" />
                </button>

                {sleepMenuOpen && (
                  <div
                    role="menu"
                    className="absolute bottom-full right-0 z-50 mb-2.5 w-44 overflow-hidden rounded-xl border border-[#234334] bg-[#0F2018] p-1.5 text-[#FCF1E5] shadow-2xl sm:left-0 sm:right-auto"
                  >
                    <p className="px-2.5 py-1 text-[10px] font-bold text-[#C8AA76]">مؤقت النوم</p>
                    {QURAN_SLEEP_MINUTES.map((mins) => (
                      <button
                        key={mins}
                        type="button"
                        role="menuitem"
                        onClick={() => selectSleep(mins)}
                        className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#FCF1E5]/90 transition-colors hover:bg-[#1B372A]"
                      >
                        <span>بعد {mins} دقيقة</span>
                      </button>
                    ))}
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => selectSleep('end-of-surah')}
                      className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors hover:bg-[#1B372A] ${
                        sleepTimerMode === 'end-of-surah' ? 'text-[#C8AA76]' : 'text-[#FCF1E5]/90'
                      }`}
                    >
                      <span>عند نهاية السورة</span>
                    </button>
                    {sleepActive && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => selectSleep(null)}
                        className="mt-1 flex w-full items-center justify-center rounded-lg border-t border-[#234334] px-2.5 py-1.5 text-xs font-bold text-[#F8B4A6] hover:bg-[#935649]/25"
                      >
                        إلغاء المؤقت
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={playPrev}
                aria-label="السورة السابقة"
                title="السورة السابقة"
                className="flex h-8 w-8 items-center justify-center rounded-full text-[#FCF1E5]/80 transition-colors hover:bg-[#173024] hover:text-[#FCF1E5]"
              >
                <SkipForward className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => seekBy(-15)}
                disabled={duration <= 0}
                aria-label="تأخير 15 ثانية"
                title="تأخير 15 ثانية"
                className="relative flex h-8 w-8 items-center justify-center rounded-full text-[#FCF1E5]/85 transition-colors hover:bg-[#173024] hover:text-[#FCF1E5] disabled:opacity-40 sm:h-9 sm:w-9"
              >
                <RotateCcw className="h-4 w-4" />
                <span className="absolute text-[7px] font-bold tabular-nums leading-none">15</span>
              </button>

              <button
                type="button"
                onClick={togglePlayPause}
                aria-label={isPlaying ? 'إيقاف مؤقت' : 'تشغيل'}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-[#FCF1E5] text-[#11241B] transition-transform duration-200 hover:bg-[#F2E3D1] active:scale-95"
              >
                {isBuffering ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : isPlaying ? (
                  <Pause className="h-4 w-4 fill-current" />
                ) : (
                  <Play className="h-4 w-4 -translate-x-0.5 fill-current" />
                )}
              </button>

              <button
                type="button"
                onClick={() => seekBy(15)}
                disabled={duration <= 0}
                aria-label="تقديم 15 ثانية"
                title="تقديم 15 ثانية"
                className="relative flex h-8 w-8 items-center justify-center rounded-full text-[#FCF1E5]/85 transition-colors hover:bg-[#173024] hover:text-[#FCF1E5] disabled:opacity-40 sm:h-9 sm:w-9"
              >
                <RotateCw className="h-4 w-4" />
                <span className="absolute text-[7px] font-bold tabular-nums leading-none">15</span>
              </button>

              <button
                type="button"
                onClick={playNext}
                aria-label="السورة التالية"
                title="السورة التالية"
                className="flex h-8 w-8 items-center justify-center rounded-full text-[#FCF1E5]/80 transition-colors hover:bg-[#173024] hover:text-[#FCF1E5]"
              >
                <SkipBack className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={closePlayer}
              aria-label="إغلاق مشغل القرآن"
              title="إغلاق المشغل"
              className="hidden h-8 w-8 items-center justify-center rounded-full text-[#FCF1E5]/70 transition-colors hover:bg-[#935649]/30 hover:text-[#FCF1E5] sm:flex"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {mushafOpen && (
        <Suspense fallback={null}>
          <VisualMushafModal open={mushafOpen} onClose={() => setMushafOpen(false)} />
        </Suspense>
      )}
    </>
  );
}

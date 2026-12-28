import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Maximize2,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  X,
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';

function applyHiddenHostStyle(hostEl: HTMLDivElement) {
  hostEl.style.position = 'fixed';
  hostEl.style.top = 'auto';
  hostEl.style.left = 'auto';
  hostEl.style.right = '0px';
  hostEl.style.bottom = '0px';
  hostEl.style.width = '1px';
  hostEl.style.height = '1px';
  hostEl.style.opacity = '0.001';
  hostEl.style.pointerEvents = 'none';
  hostEl.style.overflow = 'hidden';
  hostEl.style.zIndex = '-1';
  hostEl.style.borderRadius = '0px';
  hostEl.style.boxShadow = 'none';
}

function applyDockedHostStyle(hostEl: HTMLDivElement, slotEl: HTMLElement) {
  const width = slotEl.clientWidth;
  const height = slotEl.clientHeight;
  if (!slotEl.isConnected || width <= 0 || height <= 0) {
    hostEl.style.opacity = '0';
    hostEl.style.pointerEvents = 'none';
    return;
  }

  const r = slotEl.getBoundingClientRect();
  const docTop = r.top + window.scrollY + slotEl.clientTop;
  const docLeft = r.left + window.scrollX + slotEl.clientLeft;

  hostEl.style.position = 'absolute';
  hostEl.style.top = `${docTop}px`;
  hostEl.style.left = `${docLeft}px`;
  hostEl.style.right = 'auto';
  hostEl.style.bottom = 'auto';
  hostEl.style.width = `${width}px`;
  hostEl.style.height = `${height}px`;
  hostEl.style.opacity = '1';
  hostEl.style.pointerEvents = 'auto';
  hostEl.style.overflow = 'hidden';
  hostEl.style.zIndex = '30';
  hostEl.style.borderRadius = '0.6875rem';
  hostEl.style.boxShadow = 'none';
}

/**
 * Single persistent YouTube host rendered outside <Routes>.
 * - When docked on /video/:id, it uses document-relative `position: absolute` inside the exact
 *   inner content box of the slot so native browser scrolling moves it in 1:1 lockstep with zero jitter.
 * - When minimized, in audio mode, or on other routes, it stays alive as a 1px hidden host while
 *   the floating mini-player controls playback.
 */
export function PersistentPlayer() {
  const {
    track,
    queue,
    isPlaying,
    isBuffering,
    hasError,
    isMinimized,
    audioMode,
    slotElement,
    activeSlotVideoId,
    togglePlayPause,
    playNext,
    playPrev,
    setMinimized,
    closePlayer,
    attachHostElement,
  } = usePlayer();
  const { pathname } = useLocation();
  const [mountedHost, setMountedHost] = useState(false);
  const localHostRef = useRef<HTMLDivElement | null>(null);

  const setHostRef = useCallback(
    (el: HTMLDivElement | null) => {
      localHostRef.current = el;
      attachHostElement(el);
    },
    [attachHostElement],
  );

  const isAdminRoute = pathname.startsWith('/admin');
  const isDockedInSlot =
    Boolean(track) &&
    !hasError &&
    !isMinimized &&
    !audioMode &&
    !isAdminRoute &&
    slotElement !== null &&
    activeSlotVideoId === track?.appVideoId &&
    pathname === `/video/${track?.appVideoId}`;

  useEffect(() => {
    setMountedHost(true);
  }, []);

  useLayoutEffect(() => {
    const hostEl = localHostRef.current;
    if (!hostEl) return;

    if (!isDockedInSlot || !slotElement) {
      applyHiddenHostStyle(hostEl);
      return;
    }

    let rafId: number | null = null;
    let settleRafUntil = 0;

    const syncNow = () => {
      if (!localHostRef.current || !slotElement) return;
      applyDockedHostStyle(localHostRef.current, slotElement);
    };

    const runSettleLoop = (durationMs: number) => {
      settleRafUntil = Math.max(settleRafUntil, performance.now() + durationMs);
      if (rafId !== null) return;
      const tick = () => {
        syncNow();
        if (performance.now() < settleRafUntil) {
          rafId = window.requestAnimationFrame(tick);
        } else {
          rafId = null;
        }
      };
      rafId = window.requestAnimationFrame(tick);
    };

    // Sync synchronously before paint, then briefly track <main> entrance animation & font reflows
    syncNow();
    runSettleLoop(480);

    const ro = new ResizeObserver(() => {
      syncNow();
    });
    ro.observe(slotElement);
    ro.observe(document.body);
    const mainEl = slotElement.closest('main');
    if (mainEl) ro.observe(mainEl);

    const onResize = () => syncNow();
    const onTransitionEnd = () => syncNow();
    const onAnimationStart = (e: AnimationEvent) => {
      if (mainEl && (e.target === mainEl || mainEl.contains(e.target as Node))) {
        runSettleLoop(460);
      }
    };
    const onAnimationEnd = (e: AnimationEvent) => {
      if (mainEl && (e.target === mainEl || mainEl.contains(e.target as Node))) {
        syncNow();
      }
    };

    window.addEventListener('resize', onResize, { passive: true });
    window.visualViewport?.addEventListener('resize', onResize);
    window.addEventListener('transitionend', onTransitionEnd, true);
    window.addEventListener('animationstart', onAnimationStart, true);
    window.addEventListener('animationend', onAnimationEnd, true);

    let active = true;
    document.fonts?.ready
      .then(() => {
        if (active) syncNow();
      })
      .catch(() => undefined);

    return () => {
      active = false;
      ro.disconnect();
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
      window.removeEventListener('resize', onResize);
      window.visualViewport?.removeEventListener('resize', onResize);
      window.removeEventListener('transitionend', onTransitionEnd, true);
      window.removeEventListener('animationstart', onAnimationStart, true);
      window.removeEventListener('animationend', onAnimationEnd, true);
    };
  }, [isDockedInSlot, slotElement]);

  // Hide visually on admin routes, though audio stays alive unless closed
  const showMiniBar = Boolean(track) && !isDockedInSlot && !isAdminRoute;

  return (
    <>
      {/* Persistent iframe wrapper — NEVER unmounts while a track is active */}
      <div
        ref={setHostRef}
        aria-hidden={!isDockedInSlot}
        className={mountedHost && track ? 'bg-[#0C1A13]' : 'hidden'}
      />

      {/* Sleek Floating Mini-Player Bar */}
      {showMiniBar && track && (
        <aside
          aria-label="المشغل المصغر"
          className="mini-player-enter fixed inset-x-3 bottom-[calc(68px+env(safe-area-inset-bottom))] z-40 mx-auto max-w-2xl overflow-hidden rounded-2xl border border-[#234334] bg-[#11241B]/95 text-[#FCF1E5] shadow-2xl backdrop-blur-md md:inset-x-6 md:bottom-5"
        >
          <div className="flex items-center gap-3 px-3 py-2.5 sm:px-4">
            <Link
              to={`/video/${track.appVideoId}`}
              onClick={() => setMinimized(false)}
              className="relative h-12 w-16 shrink-0 overflow-hidden rounded-lg bg-[#0C1A13] ring-1 ring-[#FCF1E5]/15 sm:w-20"
              aria-label={`العودة إلى صفحة الفيديو: ${track.title}`}
            >
              <img
                src={track.thumbnailUrl}
                alt={track.title}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
              {isPlaying && (
                <span
                  aria-hidden="true"
                  className="absolute inset-0 flex items-end justify-center gap-0.5 bg-black/35 pb-1.5"
                >
                  <span className="eq-bar eq-bar-1" />
                  <span className="eq-bar eq-bar-2" />
                  <span className="eq-bar eq-bar-3" />
                </span>
              )}
            </Link>

            <Link
              to={`/video/${track.appVideoId}`}
              onClick={() => setMinimized(false)}
              className="min-w-0 flex-1"
            >
              <p className="truncate text-xs font-bold text-[#FCF1E5] sm:text-sm">
                {track.title}
              </p>
              <p className="mt-0.5 flex items-center gap-1.5 truncate text-[11px] text-[#C8AA76]">
                {hasError
                  ? 'تعذّر التشغيل — اضغط لفتح الفيديو'
                  : isBuffering
                    ? 'جارٍ التحميل...'
                    : isPlaying
                      ? 'قيد التشغيل في الخلفية'
                      : 'متوقف مؤقتاً'}
                {track.seriesTitle ? ` · ${track.seriesTitle}` : ''}
              </p>
            </Link>

            <div className="flex shrink-0 items-center gap-1">
              {queue.length > 1 && (
                <button
                  type="button"
                  onClick={playPrev}
                  aria-label="المادة السابقة"
                  className="hidden h-9 w-9 items-center justify-center rounded-full text-[#FCF1E5]/80 transition-colors hover:bg-[#173024] hover:text-[#FCF1E5] sm:flex"
                >
                  <SkipForward className="h-4 w-4" />
                </button>
              )}

              <button
                type="button"
                onClick={togglePlayPause}
                aria-label={isPlaying ? 'إيقاف مؤقت' : 'تشغيل'}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-[#FCF1E5] text-[#11241B] transition-transform duration-200 hover:bg-[#F2E3D1] active:scale-95"
              >
                {isPlaying ? (
                  <Pause className="h-4 w-4 fill-current" />
                ) : (
                  <Play className="h-4 w-4 -translate-x-0.5 fill-current" />
                )}
              </button>

              {queue.length > 1 && (
                <button
                  type="button"
                  onClick={playNext}
                  aria-label="المادة التالية"
                  className="hidden h-9 w-9 items-center justify-center rounded-full text-[#FCF1E5]/80 transition-colors hover:bg-[#173024] hover:text-[#FCF1E5] sm:flex"
                >
                  <SkipBack className="h-4 w-4" />
                </button>
              )}

              <Link
                to={`/video/${track.appVideoId}`}
                onClick={() => setMinimized(false)}
                aria-label="توسيع المشغل"
                className="hidden h-9 w-9 items-center justify-center rounded-full text-[#FCF1E5]/75 transition-colors hover:bg-[#173024] hover:text-[#FCF1E5] sm:flex"
              >
                <Maximize2 className="h-4 w-4" />
              </Link>

              <button
                type="button"
                onClick={closePlayer}
                aria-label="إغلاق المشغل"
                className="flex h-9 w-9 items-center justify-center rounded-full text-[#FCF1E5]/70 transition-colors hover:bg-[#935649]/30 hover:text-[#FCF1E5]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        </aside>
      )}
    </>
  );
}

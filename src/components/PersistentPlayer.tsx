import { useEffect, useState } from 'react';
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

/**
 * Single persistent YouTube host rendered outside <Routes>.
 * - When the user is on the matching /video/:id page (and not minimized), it floats seamlessly over the exact video frame slot.
 * - When the user navigates anywhere else (or taps minimize), it docks into a sleek floating mini-player bar without interrupting playback.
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
    slotRect,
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

  const isAdminRoute = pathname.startsWith('/admin');
  const isDockedInSlot =
    Boolean(track) &&
    !isMinimized &&
    !audioMode &&
    !isAdminRoute &&
    activeSlotVideoId === track?.appVideoId &&
    pathname === `/video/${track?.appVideoId}` &&
    slotRect !== null &&
    slotRect.width > 0 &&
    slotRect.height > 0;

  useEffect(() => {
    setMountedHost(true);
  }, []);

  // Hide visually on admin routes, though audio stays alive unless closed
  const showMiniBar = Boolean(track) && !isDockedInSlot && !isAdminRoute;

  return (
    <>
      {/* Persistent iframe wrapper — NEVER unmounts while a track is active */}
      <div
        ref={attachHostElement}
        aria-hidden={!isDockedInSlot}
        style={
          isDockedInSlot && slotRect
            ? {
                position: 'fixed',
                top: `${slotRect.top}px`,
                left: `${slotRect.left}px`,
                width: `${slotRect.width}px`,
                height: `${slotRect.height}px`,
                zIndex: 30,
                borderRadius: '0.75rem',
                overflow: 'hidden',
                boxShadow: '0 8px 28px -12px rgba(17, 36, 27, 0.3)',
              }
            : {
                position: 'fixed',
                bottom: '0px',
                right: '0px',
                width: '1px',
                height: '1px',
                opacity: 0.001,
                pointerEvents: 'none',
                overflow: 'hidden',
                zIndex: -1,
              }
        }
        className={mountedHost && track ? 'bg-[#0C1A13]' : 'hidden'}
      />

      {/* Sleek Floating Mini-Player Bar */}
      {showMiniBar && track && (
        <aside
          aria-label="المشغل المصغر"
          className="mini-player-enter fixed inset-x-3 bottom-[74px] z-40 mx-auto max-w-2xl overflow-hidden rounded-2xl border border-[#234334] bg-[#11241B]/95 text-[#FCF1E5] shadow-2xl backdrop-blur-md md:inset-x-6 md:bottom-5"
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

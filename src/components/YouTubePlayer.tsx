import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ExternalLink,
  Headphones,
  Minimize2,
  Pause,
  Play,
  Sun,
} from 'lucide-react';
import { getYouTubeThumbnailUrl } from '../lib/youtube';
import { usePlayer, type PlayerTrack } from '../context/PlayerContext';
import { BrandLogo } from './BrandLogo';

interface YouTubePlayerProps {
  videoId: string;
  appVideoId?: string;
  title: string;
  thumbnailUrl: string;
  seriesTitle?: string;
  youtubeUrl?: string;
  queue?: PlayerTrack[];
}

/**
 * Privacy-enhanced YouTube player connected to PlayerContext.
 * - Lazy facade until clicked; never autoplays on initial page load.
 * - Keeps playback running uninterrupted across internal navigation via PersistentPlayer.
 * - Exposes background listening controls (minimize, audio-focus mode, screen wake lock, lock-screen Media Session).
 */
export function YouTubePlayer({
  videoId,
  appVideoId,
  title,
  thumbnailUrl,
  seriesTitle,
  youtubeUrl,
  queue,
}: YouTubePlayerProps) {
  const {
    track,
    isPlaying,
    hasError,
    isMinimized,
    audioMode,
    wakeLockActive,
    wakeLockSupported,
    playTrack,
    togglePlayPause,
    setMinimized,
    setAudioMode,
    toggleWakeLock,
    registerSlot,
  } = usePlayer();

  const slotRef = useRef<HTMLDivElement>(null);
  const [posterStage, setPosterStage] = useState<'primary' | 'fallback' | 'failed'>('primary');

  const resolvedAppId = appVideoId || videoId;
  const isCurrentTrack = track?.appVideoId === resolvedAppId;
  const isDockedHere = isCurrentTrack && !isMinimized && !audioMode;
  const isValidId = /^[a-zA-Z0-9_-]{11}$/.test(videoId);

  // Sync slot bounding rect so the persistent iframe floats seamlessly over this container
  useEffect(() => {
    if (!isDockedHere) {
      registerSlot(resolvedAppId, null);
      return;
    }

    const updateRect = () => {
      const el = slotRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      registerSlot(resolvedAppId, {
        top: r.top,
        left: r.left,
        width: r.width,
        height: r.height,
      });
    };

    updateRect();
    const ro = new ResizeObserver(updateRect);
    if (slotRef.current) ro.observe(slotRef.current);

    window.addEventListener('scroll', updateRect, { passive: true });
    window.addEventListener('resize', updateRect, { passive: true });
    return () => {
      ro.disconnect();
      window.removeEventListener('scroll', updateRect);
      window.removeEventListener('resize', updateRect);
      registerSlot(resolvedAppId, null);
    };
  }, [isDockedHere, resolvedAppId, registerSlot]);

  if (!isValidId || (isCurrentTrack && hasError)) {
    return (
      <div className="flex aspect-video w-full flex-col items-center justify-center rounded-xl border border-[#E5E0D6] bg-[#11241B] px-6 text-center text-[#FCF1E5]">
        <AlertCircle className="h-9 w-9 text-[#C8AA76]" />
        <h2 className="mt-4 font-display text-2xl font-bold">تعذّر تشغيل هذا الفيديو حاليًا</h2>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-[#FCF1E5]/75">
          قد يكون الفيديو غير متاح مؤقتًا أو خاصًا أو حُذف من القناة المصدر. يرجى المحاولة لاحقًا أو مراجعة القناة الرسمية.
        </p>
        {youtubeUrl && /^https?:\/\//i.test(youtubeUrl) && (
          <a
            href={youtubeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-5 inline-flex items-center gap-2 rounded-md border border-[#FCF1E5]/30 px-4 py-2 text-xs font-medium text-[#FCF1E5] transition-colors hover:bg-[#FCF1E5]/10"
          >
            <span>التحقق من رابط الفيديو</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        )}
      </div>
    );
  }

  const posterSrc =
    posterStage === 'primary'
      ? thumbnailUrl || getYouTubeThumbnailUrl(videoId, 'hqdefault')
      : getYouTubeThumbnailUrl(videoId, 'mqdefault');

  const startPlayback = () => {
    setAudioMode(false);
    setMinimized(false);
    playTrack(
      {
        appVideoId: resolvedAppId,
        youtubeVideoId: videoId,
        title,
        thumbnailUrl: thumbnailUrl || getYouTubeThumbnailUrl(videoId, 'hqdefault'),
        seriesTitle,
        youtubeUrl,
      },
      queue,
    );
  };

  return (
    <div className="space-y-3">
      <div
        ref={slotRef}
        className="relative aspect-video w-full overflow-hidden rounded-xl border border-[#E5E0D6] bg-[#0C1A13] shadow-sm"
      >
        {isDockedHere ? (
          // PersistentPlayer iframe floats cleanly right over this exact rectangle
          <div className="flex h-full w-full items-center justify-center bg-[#0C1A13] text-xs text-[#FCF1E5]/60">
            جارٍ تجهيز المشغل...
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              if (isCurrentTrack) {
                setAudioMode(false);
                setMinimized(false);
                if (!isPlaying) togglePlayPause();
              } else {
                startPlayback();
              }
            }}
            aria-label={`تشغيل الفيديو: ${title}`}
            className="group relative flex h-full w-full cursor-pointer items-center justify-center overflow-hidden bg-[#11241B] text-center focus-visible:outline-offset-[-4px]"
          >
            {posterStage !== 'failed' ? (
              <img
                src={posterSrc}
                alt={title}
                referrerPolicy="no-referrer"
                onError={() =>
                  setPosterStage((prev) => (prev === 'primary' ? 'fallback' : 'failed'))
                }
                className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-[#11241B]">
                <BrandLogo onDark className="w-20" />
              </div>
            )}

            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/30 to-black/15 transition-opacity duration-200 group-hover:opacity-90" />

            <div className="absolute inset-0 flex flex-col items-center justify-center px-4">
              {isCurrentTrack && audioMode ? (
                <div className="flex flex-col items-center gap-3">
                  <span className="pulse-ring flex h-16 w-16 items-center justify-center rounded-full bg-[#11241B]/95 text-[#C8AA76] ring-2 ring-[#C8AA76]/50 sm:h-20 sm:w-20">
                    <Headphones className="h-7 w-7 sm:h-8 sm:w-8" />
                  </span>
                  <span className="text-xs font-semibold text-[#FCF1E5]">
                    {isPlaying ? 'وضع الاستماع الصوتي نشط — اضغط لإظهار الفيديو' : 'متوقف مؤقتاً — اضغط للاستمرار'}
                  </span>
                </div>
              ) : (
                <>
                  <span className="pulse-ring flex h-16 w-16 items-center justify-center rounded-full bg-[#11241B]/90 text-[#FCF1E5] shadow-lg ring-2 ring-[#FCF1E5]/45 transition-transform duration-200 group-hover:scale-105 group-hover:bg-[#173024] sm:h-20 sm:w-20">
                    <Play className="h-7 w-7 -translate-x-0.5 fill-current sm:h-8 sm:w-8" />
                  </span>
                  <span className="mt-4 text-xs font-medium text-[#FCF1E5]/90">
                    {isCurrentTrack && isMinimized
                      ? 'الفيديو يعمل في المشغل المصغر — اضغط لإعادته هنا'
                      : 'اضغط لبدء المشاهدة داخل المنصة'}
                  </span>
                </>
              )}
            </div>
          </button>
        )}
      </div>

      {/* Background Listening Controls Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E5E0D6] bg-white px-3.5 py-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (!isCurrentTrack) {
                playTrack(
                  {
                    appVideoId: resolvedAppId,
                    youtubeVideoId: videoId,
                    title,
                    thumbnailUrl: thumbnailUrl || getYouTubeThumbnailUrl(videoId, 'hqdefault'),
                    seriesTitle,
                    youtubeUrl,
                  },
                  queue,
                );
                setAudioMode(true);
              } else {
                setAudioMode(!audioMode);
              }
            }}
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 font-semibold transition-colors ${
              isCurrentTrack && audioMode
                ? 'bg-[#11241B] text-[#FCF1E5]'
                : 'border border-[#D4CCC0] bg-[#FAF8F4] text-[#11241B] hover:border-[#355442]'
            }`}
          >
            <Headphones className="h-3.5 w-3.5" />
            <span>{isCurrentTrack && audioMode ? 'إظهار الفيديو' : 'وضع الاستماع الصوتي'}</span>
          </button>

          {isCurrentTrack && (
            <>
              <button
                type="button"
                onClick={togglePlayPause}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#D4CCC0] bg-[#FAF8F4] px-3 font-semibold text-[#11241B] transition-colors hover:border-[#355442]"
              >
                {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                <span>{isPlaying ? 'إيقاف مؤقت' : 'استئناف'}</span>
              </button>

              <button
                type="button"
                onClick={() => setMinimized(!isMinimized)}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#D4CCC0] bg-[#FAF8F4] px-3 font-semibold text-[#11241B] transition-colors hover:border-[#355442]"
              >
                <Minimize2 className="h-3.5 w-3.5" />
                <span>{isMinimized ? 'إرجاع المشغل' : 'تصغير وتصفح الموقع'}</span>
              </button>
            </>
          )}

          {wakeLockSupported && (
            <button
              type="button"
              onClick={() => void toggleWakeLock()}
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 font-semibold transition-colors ${
                wakeLockActive
                  ? 'bg-[#355442]/15 text-[#11241B] ring-1 ring-[#355442]/40'
                  : 'border border-[#D4CCC0] bg-[#FAF8F4] text-[#526058] hover:text-[#11241B]'
              }`}
            >
              <Sun className="h-3.5 w-3.5" />
              <span>{wakeLockActive ? 'الشاشة نشطة' : 'إبقاء الشاشة نشطة'}</span>
            </button>
          )}
        </div>

        <p className="text-[11px] text-[#526058]">
          يستمر التشغيل أثناء التنقل داخل المنصة، وتظهر أزرار التحكم على شاشة القفل متى دعم المتصفح ذلك.
        </p>
      </div>
    </div>
  );
}

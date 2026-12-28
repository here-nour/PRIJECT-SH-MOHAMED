import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Play } from 'lucide-react';
import type { VideoRecord } from '../types/content';
import { CATEGORY_LABELS, formatArabicDate } from '../lib/text';
import { getYouTubeThumbnailUrl } from '../lib/youtube';
import { useWatchedVideos } from '../hooks/useWatchedVideos';
import { BrandLogo } from './BrandLogo';
import { FavoriteButton } from './FavoriteButton';

interface VideoCardProps {
  video: VideoRecord;
  seriesTitle?: string;
  compact?: boolean;
}

export function VideoCard({ video, seriesTitle, compact = false }: VideoCardProps) {
  const { isWatched } = useWatchedVideos();
  const watched = isWatched(video.youtubeVideoId);
  const [imgStage, setImgStage] = useState<'primary' | 'fallback' | 'failed'>('primary');
  const src =
    imgStage === 'primary'
      ? video.thumbnailUrl
      : getYouTubeThumbnailUrl(video.youtubeVideoId, 'mqdefault');

  return (
    <article className="card-interactive group flex h-full flex-col overflow-hidden rounded-xl border border-[#E5E0D6] bg-white hover:border-[#C9C0B0]">
      <div className="relative">
        <Link
          to={`/video/${video.id}`}
          className="relative block aspect-video w-full overflow-hidden bg-[#11241B]"
          aria-label={`مشاهدة: ${video.title}`}
        >
          {imgStage !== 'failed' ? (
            <img
              src={src}
              alt={video.title}
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={() =>
                setImgStage((prev) => (prev === 'primary' ? 'fallback' : 'failed'))
              }
              className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.05]"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center bg-[#11241B] p-6 text-center">
              <BrandLogo onDark className="w-12" />
            </div>
          )}

          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent opacity-80 transition-opacity duration-300 group-hover:opacity-95" />

          <span
            aria-hidden="true"
            className="absolute inset-0 flex items-center justify-center"
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#11241B]/85 text-[#FCF1E5] shadow-md ring-1 ring-[#FCF1E5]/30 transition-all duration-300 group-hover:scale-110 group-hover:bg-[#173024] group-active:scale-95">
              <Play className="h-5 w-5 -translate-x-0.5 fill-current" />
            </span>
          </span>
        </Link>

        {watched && (
          <div
            className="pointer-events-none absolute right-2.5 top-2.5 z-10 inline-flex items-center gap-1 rounded-full bg-[#355442]/92 px-2.5 py-1 text-[10px] font-bold text-[#FCF1E5] shadow-sm backdrop-blur-sm"
            aria-label="تم الاستماع"
            title="تم الاستماع"
          >
            <CheckCircle2 className="h-3.5 w-3.5 text-[#C8AA76]" />
            <span>تم</span>
          </div>
        )}

        <div className="absolute left-2.5 top-2.5 z-10">
          <FavoriteButton kind="video" itemId={video.id} variant="overlay" />
        </div>
      </div>

      <div className={`flex flex-1 flex-col ${compact ? 'p-4' : 'p-5'}`}>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#526058]">
          <span className="font-medium text-[#355442]">
            {CATEGORY_LABELS[video.category]}
          </span>
          <span aria-hidden="true">·</span>
          <time dateTime={video.publicationDate} className="tabular-nums">
            {formatArabicDate(video.publicationDate)}
          </time>
          {video.episodeOrder > 0 && seriesTitle && (
            <>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">الحلقة {video.episodeOrder}</span>
            </>
          )}
        </div>

        <h3 className={`mt-2 font-bold leading-snug text-[#171C19] ${compact ? 'text-base' : 'text-lg'}`}>
          <Link
            to={`/video/${video.id}`}
            className="line-clamp-2 transition-colors hover:text-[#234334]"
          >
            {video.title}
          </Link>
        </h3>

        {!compact && video.description && (
          <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-[#526058]">
            {video.description}
          </p>
        )}

        <div className="mt-auto flex items-center justify-between pt-4 text-xs">
          <Link
            to={`/video/${video.id}`}
            className="font-semibold text-[#234334] transition-colors hover:text-[#935649]"
          >
            مشاهدة المادة
          </Link>
          {seriesTitle && video.seriesId && (
            <Link
              to={`/series/${video.seriesId}`}
              className="max-w-[55%] truncate text-[#526058] transition-colors hover:text-[#171C19]"
            >
              {seriesTitle}
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}

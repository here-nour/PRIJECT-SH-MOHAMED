import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import type { SeriesRecord } from '../types/content';
import { SERIES_CATEGORY_LABELS } from '../lib/text';
import { BrandLogo } from './BrandLogo';
import { FavoriteButton } from './FavoriteButton';

interface SeriesCardProps {
  series: SeriesRecord;
  episodeCount: number;
}

export function SeriesCard({ series, episodeCount }: SeriesCardProps) {
  const [coverFailed, setCoverFailed] = useState(false);
  const showCover = Boolean(series.coverUrl) && !coverFailed;

  return (
    <article className="card-interactive group flex h-full flex-col overflow-hidden rounded-xl border border-[#E5E0D6] bg-white hover:border-[#C9C0B0]">
      <div className="relative">
        <Link
          to={`/series/${series.id}`}
          className="relative block aspect-[16/10] w-full overflow-hidden bg-[#11241B]"
          aria-label={`استعراض سلسلة: ${series.title}`}
        >
          {showCover ? (
            <>
              <img
                src={series.coverUrl}
                alt={series.title}
                loading="lazy"
                referrerPolicy="no-referrer"
                onError={() => setCoverFailed(true)}
                className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.05]"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0C1A13]/75 via-[#0C1A13]/20 to-transparent" />
            </>
          ) : (
            <div className="hero-sanctuary flex h-full w-full flex-col items-center justify-center p-6 text-center">
              <BrandLogo
                onDark
                className="w-20 transition-transform duration-300 group-hover:scale-[1.06]"
              />
              <div className="mt-3 h-px w-12 bg-[#B5945B]/50 transition-all duration-300 group-hover:w-16" />
            </div>
          )}
        </Link>

        <div className="absolute left-2.5 top-2.5 z-10">
          <FavoriteButton kind="series" itemId={series.id} variant="overlay" />
        </div>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center gap-2 text-xs text-[#526058]">
          <span className="font-medium text-[#935649]">
            {SERIES_CATEGORY_LABELS[series.category]}
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">
            {episodeCount === 0
              ? 'قريبًا'
              : episodeCount === 1
                ? 'حلقة واحدة'
                : episodeCount === 2
                  ? 'حلقتان'
                  : `${episodeCount} حلقات`}
          </span>
        </div>

        <h3 className="mt-2 text-lg font-bold leading-snug text-[#171C19]">
          <Link
            to={`/series/${series.id}`}
            className="line-clamp-2 transition-colors hover:text-[#234334]"
          >
            {series.title}
          </Link>
        </h3>

        {series.description && (
          <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-[#526058]">
            {series.description}
          </p>
        )}

        <div className="mt-auto pt-4">
          <Link
            to={`/series/${series.id}`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#234334] transition-colors hover:text-[#935649]"
          >
            <span>تصفّح السلسلة</span>
            <ArrowLeft className="h-3.5 w-3.5 transition-transform duration-200 group-hover:-translate-x-1" />
          </Link>
        </div>
      </div>
    </article>
  );
}

import type { MouseEvent } from 'react';
import { Bookmark } from 'lucide-react';
import { useFavorites } from '../context/FavoritesContext';

interface FavoriteButtonProps {
  kind: 'video' | 'series';
  itemId: string;
  variant?: 'overlay' | 'pill';
  className?: string;
}

export function FavoriteButton({
  kind,
  itemId,
  variant = 'overlay',
  className = '',
}: FavoriteButtonProps) {
  const { isVideoSaved, isSeriesSaved, toggleVideo, toggleSeries } = useFavorites();
  const saved = kind === 'video' ? isVideoSaved(itemId) : isSeriesSaved(itemId);

  const handleClick = (e: MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (kind === 'video') {
      toggleVideo(itemId);
    } else {
      toggleSeries(itemId);
    }
  };

  const label = saved
    ? kind === 'video'
      ? 'إزالة من المحفوظات'
      : 'إزالة السلسلة من المحفوظات'
    : kind === 'video'
      ? 'حفظ للمشاهدة لاحقًا'
      : 'حفظ السلسلة لاحقًا';

  if (variant === 'pill') {
    return (
      <button
        type="button"
        onClick={handleClick}
        aria-pressed={saved}
        aria-label={label}
        className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3.5 text-xs font-semibold transition-all duration-200 active:scale-95 ${
          saved
            ? 'border-[#C8AA76]/60 bg-[#C8AA76]/20 text-[#11241B]'
            : 'border-[#D4CCC0] bg-[#FAF8F4] text-[#526058] hover:border-[#355442] hover:text-[#11241B]'
        } ${className}`}
      >
        <Bookmark
          className={`h-3.5 w-3.5 transition-transform duration-200 ${
            saved ? 'scale-110 fill-[#C8AA76] text-[#7A5B21]' : ''
          }`}
        />
        <span>{saved ? 'محفوظ' : 'حفظ لاحقًا'}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-pressed={saved}
      aria-label={label}
      title={label}
      className={`flex h-9 w-9 items-center justify-center rounded-full border backdrop-blur-sm transition-all duration-200 active:scale-90 ${
        saved
          ? 'border-[#C8AA76] bg-[#11241B]/95 text-[#C8AA76] shadow-md'
          : 'border-[#FCF1E5]/30 bg-[#0C1A13]/65 text-[#FCF1E5]/90 hover:border-[#C8AA76]/60 hover:bg-[#11241B]/90 hover:text-[#FCF1E5]'
      } ${className}`}
    >
      <Bookmark className={`h-4 w-4 ${saved ? 'fill-current' : ''}`} />
    </button>
  );
}

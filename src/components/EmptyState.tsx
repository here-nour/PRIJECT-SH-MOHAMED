import { Link } from 'react-router-dom';
import { SocialIcon, getSocialItems } from './SocialIcons';
import { useSettings } from '../context/SettingsContext';
import { BrandLogo } from './BrandLogo';

interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  actionTo?: string;
  showSocialHint?: boolean;
}

export function EmptyState({
  title,
  description,
  actionLabel,
  actionTo,
  showSocialHint = true,
}: EmptyStateProps) {
  const { settings } = useSettings();
  const youtube = getSocialItems(settings).find((s) => s.key === 'youtube');

  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-[#E5E0D6] bg-white px-6 py-16 text-center">
      <BrandLogo className="w-16" />
      <h3 className="mt-5 font-display text-2xl font-bold text-[#11241B]">{title}</h3>
      <p className="mt-2 max-w-lg text-sm leading-relaxed text-[#526058]">{description}</p>

      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        {actionLabel && actionTo && (
          <Link
            to={actionTo}
            className="rounded-md bg-[#11241B] px-5 py-2.5 text-sm font-medium text-[#FCF1E5] transition-colors hover:bg-[#173024]"
          >
            {actionLabel}
          </Link>
        )}
        {showSocialHint && youtube && (
          <a
            href={youtube.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-md border border-[#D4CCC0] px-5 py-2.5 text-sm font-medium text-[#171C19] transition-colors hover:bg-[#F2EFE9]"
          >
            <SocialIcon name="youtube" className="h-4 w-4 text-[#935649]" />
            <span>زيارة قناة يوتيوب الرسمية</span>
          </a>
        )}
      </div>
    </div>
  );
}

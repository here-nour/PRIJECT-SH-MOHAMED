import { OFFICIAL_LOGOS } from '../config/defaults';

interface BrandLogoProps {
  /**
   * Selects logo tone on light surfaces. In dark mode (and when `onDark` is true),
   * the official transparent Warm Ivory (#FCF1E5) calligraphy renders directly
   * on the dark surface with no backing box.
   */
  variant?: 'sage' | 'ivory' | 'umber';
  /** Forces the transparent Warm Ivory logo for always-dark surfaces (footer, overlays, admin rail). */
  onDark?: boolean;
  className?: string;
  alt?: string;
}

/**
 * Renders the official transparent calligraphic logo without distorting, redrawing,
 * or boxing it. Exact transparent-margin crops keep both light (sage) and dark (ivory)
 * marks aligned at the same natural proportions (aspect 13/12).
 */
export function BrandLogo({
  variant = 'sage',
  onDark = false,
  className = 'w-14',
  alt = 'شعار الشيخ محمد حامد جازية — القرآن والسنة',
}: BrandLogoProps) {
  const showIvoryOnly = onDark || variant === 'ivory';

  const ivoryImg = (
    <img
      src={OFFICIAL_LOGOS.ivory}
      alt={alt}
      draggable={false}
      referrerPolicy="no-referrer"
      className="brand-logo-ivory pointer-events-none absolute -left-[85.45%] -top-[86.16%] h-auto w-[257.93%] max-w-none select-none"
    />
  );

  if (showIvoryOnly) {
    return (
      <span className={`relative block aspect-[13/12] shrink-0 overflow-hidden ${className}`}>
        {ivoryImg}
      </span>
    );
  }

  return (
    <span className={`relative block aspect-[13/12] shrink-0 overflow-hidden ${className}`}>
      <img
        src={OFFICIAL_LOGOS.sage}
        alt={alt}
        draggable={false}
        referrerPolicy="no-referrer"
        className="brand-logo-sage pointer-events-none absolute -left-[40.38%] -top-[33.33%] h-auto w-[178.85%] max-w-none select-none"
      />
      <img
        src={OFFICIAL_LOGOS.ivory}
        alt=""
        aria-hidden="true"
        draggable={false}
        referrerPolicy="no-referrer"
        className="brand-logo-ivory brand-logo-auto-ivory pointer-events-none absolute -left-[85.45%] -top-[86.16%] h-auto w-[257.93%] max-w-none select-none"
      />
    </span>
  );
}

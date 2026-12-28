import type { SiteSettings } from '../types/content';

export interface SocialItem {
  key: 'youtube' | 'telegram' | 'whatsapp' | 'facebook' | 'instagram' | 'tiktok';
  label: string;
  handle: string;
  url: string;
}

export function getSocialItems(settings: SiteSettings): SocialItem[] {
  const items: SocialItem[] = [
    {
      key: 'youtube',
      label: 'يوتيوب',
      handle: 'القناة الرسمية',
      url: settings.youtubeUrl,
    },
    {
      key: 'telegram',
      label: 'تيليجرام',
      handle: '@MohamedHamedGazia',
      url: settings.telegramUrl,
    },
    {
      key: 'whatsapp',
      label: 'واتساب',
      handle: 'القناة الرسمية',
      url: settings.whatsappUrl,
    },
    {
      key: 'facebook',
      label: 'فيسبوك',
      handle: 'الصفحة الرسمية',
      url: settings.facebookUrl,
    },
    {
      key: 'instagram',
      label: 'إنستغرام',
      handle: '@mohamedgazia1',
      url: settings.instagramUrl,
    },
    {
      key: 'tiktok',
      label: 'تيك توك',
      handle: '@mohamed_gazia',
      url: settings.tiktokUrl,
    },
  ];
  return items.filter((item) => item.url && /^https?:\/\//i.test(item.url));
}

export const SOCIAL_BRAND_CLASSES: Record<SocialItem['key'], string> = {
  youtube: 'social-brand-youtube',
  telegram: 'social-brand-telegram',
  whatsapp: 'social-brand-whatsapp',
  facebook: 'social-brand-facebook',
  instagram: 'social-brand-instagram',
  tiktok: 'social-brand-tiktok',
};

export function SocialIcon({
  name,
  className = 'h-5 w-5',
}: {
  name: SocialItem['key'];
  className?: string;
}) {
  switch (name) {
    case 'youtube':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
          <path d="M23.5 6.2a3.02 3.02 0 0 0-2.12-2.14C19.5 3.55 12 3.55 12 3.55s-7.5 0-9.38.51A3.02 3.02 0 0 0 .5 6.2C0 8.08 0 12 0 12s0 3.92.5 5.8a3.02 3.02 0 0 0 2.12 2.14c1.88.51 9.38.51 9.38.51s7.5 0 9.38-.51a3.02 3.02 0 0 0 2.12-2.14c.5-1.88.5-5.8.5-5.8s0-3.92-.5-5.8ZM9.6 15.6V8.4l6.24 3.6-6.24 3.6Z" />
        </svg>
      );
    case 'telegram':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
          <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0h-.056Zm5.062 8.21c-.16 1.678-.85 5.752-1.202 7.63-.149.794-.442 1.06-.725 1.086-.617.057-1.085-.408-1.682-.8-.935-.613-1.463-.995-2.37-1.593-1.049-.691-.369-1.071.229-1.692.156-.162 2.874-2.634 2.927-2.859.007-.028.013-.133-.05-.188-.062-.056-.155-.037-.221-.022-.094.022-1.596 1.015-4.507 2.98-.426.293-.812.435-1.158.428-.381-.008-1.115-.216-1.66-.393-.669-.217-1.2-.332-1.154-.7.024-.192.288-.388.792-.588 3.104-1.352 5.174-2.244 6.21-2.675 2.957-1.23 3.572-1.444 3.972-1.451.088-.002.285.02.413.124.108.088.138.206.152.29.014.083.032.273.018.421Z" />
        </svg>
      );
    case 'whatsapp':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
          <path d="M20.52 3.48A11.86 11.86 0 0 0 12.06 0C5.5 0 .16 5.34.16 11.9c0 2.1.55 4.15 1.59 5.96L0 24l6.3-1.65a11.87 11.87 0 0 0 5.76 1.47h.01c6.55 0 11.89-5.34 11.89-11.9 0-3.18-1.24-6.17-3.44-8.44ZM12.06 21.8h-.01a9.87 9.87 0 0 1-5.03-1.38l-.36-.21-3.74.98 1-3.65-.23-.37a9.87 9.87 0 0 1-1.52-5.27c0-5.45 4.44-9.89 9.9-9.89 2.64 0 5.13 1.03 6.99 2.9a9.83 9.83 0 0 1 2.9 7c0 5.45-4.44 9.89-9.9 9.89Zm5.42-7.41c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.16-.17.2-.35.22-.64.07-.3-.15-1.26-.46-2.39-1.48-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.6.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.61-.92-2.21-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.07c.15.2 2.1 3.2 5.08 4.49.71.3 1.26.49 1.69.62.71.23 1.36.2 1.87.12.57-.08 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35Z" />
        </svg>
      );
    case 'facebook':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
          <path d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073C0 18.1 4.388 23.094 10.125 24v-8.437H7.078v-3.49h3.047v-2.66c0-3.025 1.792-4.697 4.533-4.697 1.312 0 2.686.236 2.686.236v2.971H15.83c-1.491 0-1.956.93-1.956 1.886v2.264h3.328l-.532 3.49h-2.796V24C19.612 23.094 24 18.1 24 12.073Z" />
        </svg>
      );
    case 'instagram':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
          <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069ZM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0Zm0 5.838a6.162 6.162 0 1 0 0 12.324 6.162 6.162 0 0 0 0-12.324ZM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8Zm6.406-11.845a1.44 1.44 0 1 0 0 2.881 1.44 1.44 0 0 0 0-2.881Z" />
        </svg>
      );
    case 'tiktok':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
          <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1v-3.5a6.37 6.37 0 0 0-.79-.05A6.34 6.34 0 0 0 3.15 15.2a6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.34-6.34V8.71a8.21 8.21 0 0 0 4.76 1.52v-3.4a4.85 4.85 0 0 1-1-.14Z" />
        </svg>
      );
  }
}

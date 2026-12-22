import type { SiteSettings } from '../types/content';

/**
 * Official logo asset paths provided by the platform owner.
 * Originals are preserved untouched and displayed proportionally.
 */
export const OFFICIAL_LOGOS = {
  /** High-resolution (4096×4096) Warm Ivory (#FCF1E5) logo for dark green / charcoal backgrounds */
  ivory: '/assets/aistudio/___________77175021.png',
  /** High-resolution (4096×4096) Muted Umber (#935649) logo for light archival backgrounds */
  umber: '/assets/aistudio/___________5388a8bb.png',
  /** Compact Deep Sage Green (#587863) logo suited for light header navigation */
  sage: '/assets/aistudio/______________9b6a6827.png',
} as const;

export const QURAN_PLAYLIST_SERIES_ID = 'ser-0exsb5nvxo';

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  siteName: 'منصة الشيخ محمد حامد جازية',
  brandTagline: 'القرآن والسنة',
  sheikhName: 'الشيخ محمد حامد جازية',
  heroSubtitle: 'المكتبة المرئية الرسمية للدروس العلمية والمحاضرات وخطب الجمعة والسلاسل المنهجية على هدي الكتاب والسنة.',
  platformIntroTitle: 'عن المنصة العلمية',
  platformIntroBody:
    'أُنشئت هذه المنصة لتكون مرجعًا منظمًا وموثوقًا يجمع الدروس والمحاضرات وخطب الجمعة والسلاسل العلمية للشيخ محمد حامد جازية في مكان واحد، مع إمكانية البحث والتصنيف والمشاهدة المباشرة داخل الموقع بكل يسر ووضوح.',
  biographyText: '',
  featuredVideoId: '',
  facebookUrl: 'https://www.facebook.com/profile.php?id=61584846085090',
  instagramUrl: 'https://www.instagram.com/mohamedgazia1/',
  telegramUrl: 'https://t.me/MohamedHamedGazia',
  whatsappUrl: 'https://whatsapp.com/channel/0029Vb7L1wqFi8xU6b68qD25',
  youtubeUrl: 'https://www.youtube.com/channel/UC4l1GzcG6gxF5mFrCyQ-vaQ',
  tiktokUrl: 'https://www.tiktok.com/@mohamed_gazia',
  footerNote: 'جميع المواد العلمية منشورة عبر القنوات الرسمية لمنصة الشيخ محمد حامد جازية.',
};

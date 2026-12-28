import type { SiteSettings } from '../types/content';

/**
 * Official logo asset paths provided by the platform owner.
 * Originals are preserved untouched and displayed proportionally.
 */
export const OFFICIAL_LOGOS = {
  /** Optimized Warm Ivory (#FCF1E5) WebP logo for dark green / charcoal backgrounds */
  ivory: '/assets/logo-ivory-v2.webp',
  /** Optimized Muted Umber (#935649) WebP logo for light archival backgrounds */
  umber: '/assets/logo-umber-v2.webp',
  /** Compact Deep Sage Green (#587863) logo suited for light header navigation */
  sage: '/assets/aistudio/______________9b6a6827.png',
} as const;

export const QURAN_PLAYLIST_SERIES_ID = 'ser-0exsb5nvxo';
export const SHORT_RECITATIONS_SERIES_ID = 'ser-2tnpl1inqi';

/** Temporary notice flag while Quran audio files (Basmala & review) are being finalized */
export const QURAN_UNDER_REVISION = false;
export const QURAN_UNDER_REVISION_LABEL = 'تحت التعديل';
export const QURAN_UNDER_REVISION_MESSAGE =
  'ختمة المصحف المرتل تحت المراجعة حاليًا لضمان دقتها وجودتها، وتم إيقاف الاستماع والتحميل والمصحف المرئي مؤقتًا لحين الانتهاء بإذن الله. ونرجو لمن سبق له تحميل الختمة السابقة كاملة أو سور منها أن يحذفها حتى نعيد رفع السور مرة أخرى بعد مراجعتها إن شاء الله.';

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

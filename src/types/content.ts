export type VideoCategory = 'lesson' | 'lecture' | 'sermon';
export type SeriesCategory = VideoCategory | 'series';
export type ContentStatus = 'published' | 'draft';

export interface VideoRecord {
  id: string;
  title: string;
  slug: string;
  description: string;
  keywords: string;
  youtubeUrl: string;
  youtubeVideoId: string;
  thumbnailUrl: string;
  category: VideoCategory;
  seriesId: string;
  episodeOrder: number;
  publicationDate: string;
  status: ContentStatus;
  featured: boolean;
  searchTokens: string[];
  authorId: string;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface VideoInput {
  title: string;
  slug: string;
  description: string;
  keywords: string;
  youtubeUrl: string;
  youtubeVideoId: string;
  thumbnailUrl: string;
  category: VideoCategory;
  seriesId: string;
  episodeOrder: number;
  publicationDate: string;
  status: ContentStatus;
  featured: boolean;
}

export interface SeriesRecord {
  id: string;
  title: string;
  slug: string;
  description: string;
  coverUrl: string;
  category: SeriesCategory;
  status: ContentStatus;
  featured: boolean;
  order: number;
  authorId: string;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface SeriesInput {
  title: string;
  slug: string;
  description: string;
  coverUrl: string;
  category: SeriesCategory;
  status: ContentStatus;
  featured: boolean;
  order: number;
}

export interface SiteSettings {
  siteName: string;
  brandTagline: string;
  sheikhName: string;
  heroSubtitle: string;
  platformIntroTitle: string;
  platformIntroBody: string;
  biographyText: string;
  featuredVideoId: string;
  facebookUrl: string;
  instagramUrl: string;
  telegramUrl: string;
  whatsappUrl: string;
  youtubeUrl: string;
  tiktokUrl: string;
  footerNote: string;
  updatedBy?: string;
  updatedAt?: Date | null;
}

export interface AdminRecord {
  uid: string;
  email: string;
  displayName: string;
  addedBy: string;
  createdAt: Date | null;
}

export type QuestionCategory =
  | 'general'
  | 'aqeedah'
  | 'fiqh'
  | 'quran'
  | 'hadith'
  | 'family'
  | 'ethics';

export type QuestionStatus = 'pending' | 'answered' | 'archived';

export interface QuestionRecord {
  id: string;
  askerName: string;
  contact: string;
  category: QuestionCategory;
  questionText: string;
  status: QuestionStatus;
  answerText: string;
  publishedAnswerId: string;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface QuestionInput {
  askerName: string;
  contact: string;
  category: QuestionCategory;
  questionText: string;
}

export interface PublishedAnswerRecord {
  id: string;
  askerName: string;
  category: QuestionCategory;
  questionText: string;
  answerText: string;
  authorId: string;
  publishedAt: Date | null;
  updatedAt: Date | null;
}

export const QUESTION_CATEGORY_LABELS: Record<QuestionCategory, string> = {
  general: 'سؤال عام',
  aqeedah: 'العقيدة',
  fiqh: 'الفقه والعبادات',
  quran: 'القرآن الكريم والتفسير',
  hadith: 'الحديث والسيرة',
  family: 'الأسرة والتربية',
  ethics: 'الآداب والتزكية',
};

export const BLUEPRINT_LIMITS = {
  TITLE_MAX: 180,
  SLUG_MAX: 180,
  DESCRIPTION_MAX: 4000,
  KEYWORDS_MAX: 500,
  URL_MAX: 500,
  THUMB_URL_MAX: 600,
  SEARCH_TOKENS_MAX: 40,
  SEARCH_TOKEN_LEN_MAX: 80,
  SITE_NAME_MAX: 120,
  TAGLINE_MAX: 120,
  HERO_SUBTITLE_MAX: 400,
  INTRO_TITLE_MAX: 160,
  INTRO_BODY_MAX: 3000,
  BIOGRAPHY_MAX: 4000,
  SOCIAL_URL_MAX: 400,
  FOOTER_NOTE_MAX: 400,
  ORDER_MAX: 10000,
  ASKER_NAME_MAX: 100,
  CONTACT_MAX: 200,
  QUESTION_TEXT_MIN: 10,
  QUESTION_TEXT_MAX: 2000,
  ANSWER_TEXT_MAX: 4000,
} as const;

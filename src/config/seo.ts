export const SITE_URL = 'https://mohamedgazia1.ai.studio';
export const DEFAULT_OG_IMAGE_PATH = '/assets/sheikh-portrait.jpg';
export const DEFAULT_OG_IMAGE = `${SITE_URL}${DEFAULT_OG_IMAGE_PATH}`;
export const DEFAULT_LOGO_URL = `${SITE_URL}/assets/aistudio/______________9b6a6827.png`;

export function normalizeCanonicalPath(pathname: string): string {
  const clean = pathname.split('?')[0].split('#')[0] || '/';
  if (clean === '/') return '/';
  return clean.replace(/\/+$/, '') || '/';
}

export function buildCanonicalUrl(pathname: string): string {
  return `${SITE_URL}${normalizeCanonicalPath(pathname)}`;
}

export function toAbsoluteAssetUrl(url: string | undefined): string {
  if (!url) return DEFAULT_OG_IMAGE;
  if (/^https?:\/\//i.test(url)) return url;
  return `${SITE_URL}${url.startsWith('/') ? url : `/${url}`}`;
}

export function toIsoUploadDate(dateStr: string | undefined): string {
  if (!dateStr) return '2026-01-01T00:00:00Z';
  const trimmed = dateStr.trim();
  if (/^\d{4}-\d{2}-\d{2}T/.test(trimmed)) return trimmed;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return `${trimmed}T00:00:00Z`;
  return '2026-01-01T00:00:00Z';
}

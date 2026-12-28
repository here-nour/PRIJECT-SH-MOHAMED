import {
  QURAN_SERIES_ID,
  SITE_URL,
  escapeXml,
  type SeoLibrarySnapshot,
} from './seo.ts';
import { QURAN_UNDER_REVISION } from './src/config/defaults.ts';

export function buildSitemapXml(lib: SeoLibrarySnapshot): string {
  const today = new Date().toISOString().slice(0, 10);
  const allDates = Array.from(lib.videosById.values())
    .map((v) => v.publicationDate)
    .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
    .sort()
    .reverse();
  const latestSiteDate = allDates[0] ?? today;

  const entries: { loc: string; lastmod: string; changefreq: string; priority: string }[] = [
    { loc: `${SITE_URL}/`, lastmod: latestSiteDate, changefreq: 'daily', priority: '1.0' },
    ...(QURAN_UNDER_REVISION
      ? []
      : [{ loc: `${SITE_URL}/quran`, lastmod: latestSiteDate, changefreq: 'weekly', priority: '0.9' }]),
    { loc: `${SITE_URL}/tahajjud`, lastmod: latestSiteDate, changefreq: 'daily', priority: '0.8' },
    { loc: `${SITE_URL}/shorts`, lastmod: latestSiteDate, changefreq: 'daily', priority: '0.8' },
    { loc: `${SITE_URL}/lessons`, lastmod: latestSiteDate, changefreq: 'daily', priority: '0.9' },
    { loc: `${SITE_URL}/series`, lastmod: latestSiteDate, changefreq: 'weekly', priority: '0.9' },
    { loc: `${SITE_URL}/ask`, lastmod: latestSiteDate, changefreq: 'weekly', priority: '0.8' },
    { loc: `${SITE_URL}/adhkar`, lastmod: latestSiteDate, changefreq: 'monthly', priority: '0.8' },
    { loc: `${SITE_URL}/privacy`, lastmod: latestSiteDate, changefreq: 'yearly', priority: '0.4' },
  ];

  for (const s of lib.series) {
    if (s.id === QURAN_SERIES_ID) continue; // Already indexed via dedicated /quran route when active
    const sLatest =
      s.videos
        .map((v) => v.publicationDate)
        .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
        .sort()
        .reverse()[0] ?? latestSiteDate;
    entries.push({
      loc: `${SITE_URL}/series/${s.id}`,
      lastmod: sLatest,
      changefreq: 'weekly',
      priority: '0.8',
    });
  }

  const sortedVideos = Array.from(lib.videosById.values())
    .filter((v) => !QURAN_UNDER_REVISION || v.seriesId !== QURAN_SERIES_ID)
    .sort((a, b) => b.publicationDate.localeCompare(a.publicationDate));
  for (const v of sortedVideos) {
    entries.push({
      loc: `${SITE_URL}/video/${v.id}`,
      lastmod: v.publicationDate,
      changefreq: 'monthly',
      priority: '0.7',
    });
  }

  const urlsXml = entries
    .map(
      (e) =>
        `  <url>\n    <loc>${escapeXml(e.loc)}</loc>\n    <lastmod>${escapeXml(e.lastmod)}</lastmod>\n    <changefreq>${e.changefreq}</changefreq>\n    <priority>${e.priority}</priority>\n  </url>`,
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urlsXml}\n</urlset>\n`;
}

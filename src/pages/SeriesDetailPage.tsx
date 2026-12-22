import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowRight, Play } from 'lucide-react';
import { useSettings } from '../context/SettingsContext';
import { useSeoMeta } from '../hooks/useSeoMeta';
import { SITE_URL, buildCanonicalUrl } from '../config/seo';
import { fetchSeriesDetailPublic } from '../services/contentService';
import type { SeriesRecord, VideoRecord } from '../types/content';
import { SERIES_CATEGORY_LABELS, formatArabicDate } from '../lib/text';
import { BrandLogo } from '../components/BrandLogo';
import { EmptyState } from '../components/EmptyState';

interface SeriesDetailPageProps {
  seriesIdOverride?: string;
  backTo?: string;
  backLabel?: string;
  listHeading?: string;
  startLabel?: string;
  seoTitle?: string;
  seoDescription?: string;
  canonicalPathOverride?: string;
}

export function SeriesDetailPage({
  seriesIdOverride,
  backTo = '/series',
  backLabel = 'العودة إلى السلاسل العلمية',
  listHeading = 'قائمة الحلقات',
  startLabel = 'بدء المشاهدة من الحلقة الأولى',
  seoTitle,
  seoDescription,
  canonicalPathOverride,
}: SeriesDetailPageProps = {}) {
  const { id: routeId } = useParams<{ id: string }>();
  const id = seriesIdOverride ?? routeId;
  const { settings } = useSettings();
  const [series, setSeries] = useState<SeriesRecord | null>(null);
  const [episodes, setEpisodes] = useState<VideoRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [coverFailed, setCoverFailed] = useState(false);

  const canonicalPath = canonicalPathOverride ?? (id ? `/series/${id}` : '/series');
  const resolvedDescription =
    seoDescription ||
    (series
      ? `${series.description || series.title} — ${episodes.length > 0 ? `${episodes.length} حلقة متتابعة` : 'سلسلة علمية'} ضمن ${settings.siteName}.`
      : settings.heroSubtitle);

  useSeoMeta({
    title:
      seoTitle ||
      (series ? `${series.title} — ${settings.siteName}` : `سلسلة علمية — ${settings.siteName}`),
    description: resolvedDescription,
    ogImage: series?.coverUrl || (episodes[0]?.thumbnailUrl || undefined),
    canonicalPath,
  });

  useEffect(() => {
    if (!series) return;
    const scriptId = 'series-json-ld';
    let script = document.getElementById(scriptId) as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement('script');
      script.id = scriptId;
      script.type = 'application/ld+json';
      document.head.appendChild(script);
    }
    const pageUrl = buildCanonicalUrl(canonicalPath);
    script.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      '@id': `${pageUrl}#collection`,
      url: pageUrl,
      name: seoTitle ? seoTitle.replace(` — ${settings.siteName}`, '') : series.title,
      description: resolvedDescription,
      inLanguage: 'ar',
      isPartOf: { '@id': `${SITE_URL}/#website` },
      mainEntity: {
        '@type': 'ItemList',
        numberOfItems: episodes.length,
        itemListElement: episodes.slice(0, 50).map((ep, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          url: buildCanonicalUrl(`/video/${ep.id}`),
          name: ep.title,
        })),
      },
    });
    return () => {
      script?.remove();
    };
  }, [series, episodes, canonicalPath, resolvedDescription, seoTitle, settings.siteName]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setCoverFailed(false);

    async function load() {
      if (!id) {
        setLoading(false);
        return;
      }
      try {
        const { series: ser, episodes: eps } = await fetchSeriesDetailPublic(id);
        if (!active) return;
        setSeries(ser);
        setEpisodes(ser ? eps : []);
      } catch {
        if (!active) return;
        setSeries(null);
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="h-64 animate-pulse rounded-xl bg-[#EAE5DC]" />
        <div className="mt-8 space-y-3">
          <div className="h-14 animate-pulse rounded-lg bg-[#EAE5DC]" />
          <div className="h-14 animate-pulse rounded-lg bg-[#EAE5DC]" />
          <div className="h-14 animate-pulse rounded-lg bg-[#EAE5DC]" />
        </div>
      </div>
    );
  }

  if (!series) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <EmptyState
          title="السلسلة غير متاحة"
          description="قد تكون هذه السلسلة غير منشورة أو غير موجودة. يمكنك تصفح بقية السلاسل العلمية المتاحة."
          actionLabel="العودة إلى السلاسل العلمية"
          actionTo="/series"
          showSocialHint={false}
        />
      </div>
    );
  }

  const showCover = Boolean(series.coverUrl) && !coverFailed;

  return (
    <div>
      {/* Series Header Banner */}
      <section className="hero-sanctuary border-b border-[#234334] text-[#FCF1E5]">
        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8 lg:py-16">
          <Link
            to={backTo}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#FCF1E5]/75 transition-colors hover:text-[#FCF1E5]"
          >
            <ArrowRight className="h-3.5 w-3.5" />
            <span>{backLabel}</span>
          </Link>

          <div className="mt-6 grid grid-cols-1 items-center gap-6 sm:mt-8 sm:gap-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <div className="overflow-hidden rounded-xl border border-[#FCF1E5]/15 bg-[#0C1A13]">
                {showCover ? (
                  <img
                    src={series.coverUrl}
                    alt={series.title}
                    referrerPolicy="no-referrer"
                    onError={() => setCoverFailed(true)}
                    className="aspect-[16/10] w-full object-cover"
                  />
                ) : (
                  <div className="flex aspect-[16/10] w-full flex-col items-center justify-center p-8">
                    <BrandLogo onDark className="w-20" />
                  </div>
                )}
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="flex items-center gap-2 text-xs text-[#C8AA76]">
                <span className="font-semibold">
                  {SERIES_CATEGORY_LABELS[series.category]}
                </span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  {episodes.length === 0
                    ? 'لم تُنشر حلقات بعد'
                    : episodes.length === 1
                      ? 'حلقة واحدة'
                      : episodes.length === 2
                        ? 'حلقتان'
                        : `${episodes.length} حلقات`}
                </span>
              </div>

              <h1 className="mt-3 font-display text-3xl font-bold leading-snug text-[#FCF1E5] sm:text-4xl lg:text-5xl">
                {series.title}
              </h1>

              {series.description && (
                <p className="mt-5 whitespace-pre-line text-base leading-loose text-[#FCF1E5]/85">
                  {series.description}
                </p>
              )}

              {episodes.length > 0 && (
                <div className="mt-6 sm:mt-7">
                  <Link
                    to={`/video/${episodes[0].id}`}
                    className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#FCF1E5] px-6 text-sm font-bold text-[#11241B] transition-all duration-200 hover:bg-[#F2E3D1] active:scale-[0.98] sm:w-auto"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    <span>{startLabel}</span>
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Ordered Episode List */}
      <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8 lg:py-16">
        <h2 className="border-b border-[#E5E0D6] pb-4 font-display text-2xl font-bold text-[#11241B] sm:text-3xl">
          {listHeading}
        </h2>

        {episodes.length > 0 ? (
          <ol className="mt-6 divide-y divide-[#E5E0D6] overflow-hidden rounded-xl border border-[#E5E0D6] bg-white">
            {episodes.map((ep, idx) => (
              <li key={ep.id}>
                <Link
                  to={`/video/${ep.id}`}
                  className="group flex flex-col gap-3.5 p-4 transition-all duration-200 hover:bg-[#FAF8F4] active:scale-[0.99] active:bg-[#F2EFE9] sm:flex-row sm:items-center sm:gap-4 sm:p-5"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[#F2EFE9] text-sm font-bold text-[#11241B] tabular-nums transition-colors group-hover:bg-[#11241B] group-hover:text-[#FCF1E5]">
                    {ep.episodeOrder > 0 ? ep.episodeOrder : idx + 1}
                  </span>

                  <div className="relative aspect-video w-full shrink-0 overflow-hidden rounded-md bg-[#11241B] sm:w-40">
                    <img
                      src={ep.thumbnailUrl}
                      alt={ep.title}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    <h3 className="text-base font-bold text-[#171C19] transition-colors group-hover:text-[#234334]">
                      {ep.title}
                    </h3>
                    {ep.description && (
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#526058]">
                        {ep.description}
                      </p>
                    )}
                    <p className="mt-2 text-xs text-[#717D76] tabular-nums">
                      {formatArabicDate(ep.publicationDate)}
                    </p>
                  </div>

                  <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold text-[#234334] sm:self-center">
                    <Play className="h-3.5 w-3.5 fill-current" />
                    <span>مشاهدة</span>
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        ) : (
          <div className="mt-8">
            <EmptyState
              title="لم تُضف حلقات لهذه السلسلة بعد"
              description="تُضاف الحلقات وتُرتَّب عبر لوحة إدارة المنصة."
              showSocialHint={false}
            />
          </div>
        )}
      </section>
    </div>
  );
}

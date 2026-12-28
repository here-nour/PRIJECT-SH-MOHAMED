import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, Layers } from 'lucide-react';
import { useSettings } from '../context/SettingsContext';
import { QURAN_PLAYLIST_SERIES_ID } from '../config/defaults';
import {
  DEFAULT_LOGO_URL,
  SITE_URL,
  buildCanonicalUrl,
  toIsoUploadDate,
} from '../config/seo';
import { useSeoMeta } from '../hooks/useSeoMeta';
import { useWatchedVideos } from '../hooks/useWatchedVideos';
import {
  fetchPublicLibrary,
  fetchVideoDetailPublic,
} from '../services/contentService';
import type { SeriesRecord, VideoRecord } from '../types/content';
import { CATEGORY_LABELS, formatArabicDate } from '../lib/text';
import { YouTubePlayer } from '../components/YouTubePlayer';
import { VideoCard } from '../components/VideoCard';
import { EmptyState } from '../components/EmptyState';
import { FavoriteButton } from '../components/FavoriteButton';
import { ShareButton } from '../components/ShareButton';
import { VideoNotes } from '../components/VideoNotes';

export function VideoDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { settings } = useSettings();
  const { isWatched, toggleWatched } = useWatchedVideos();
  const [video, setVideo] = useState<VideoRecord | null>(null);
  const [series, setSeries] = useState<SeriesRecord | null>(null);
  const [seriesEpisodes, setSeriesEpisodes] = useState<VideoRecord[]>([]);
  const [relatedVideos, setRelatedVideos] = useState<VideoRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const uniqueDescription = video
    ? `${video.title} — ${
        video.seriesId === QURAN_PLAYLIST_SERIES_ID
          ? 'تلاوة مرتلة من القرآن الكريم بصوت الشيخ محمد حامد جازية'
          : series
            ? `من سلسلة «${series.title}» للشيخ محمد حامد جازية`
            : `${CATEGORY_LABELS[video.category]} للشيخ محمد حامد جازية`
      }. شاهد مباشرة داخل ${settings.siteName}.`
    : settings.heroSubtitle;

  const videoCanonicalPath = video ? `/video/${video.id}` : id ? `/video/${id}` : '/';

  useSeoMeta({
    title: video ? `${video.title} — ${settings.siteName}` : `مشاهدة المادة — ${settings.siteName}`,
    description: uniqueDescription,
    ogImage: video?.thumbnailUrl || undefined,
    ogType: video ? 'video.other' : 'website',
    canonicalPath: videoCanonicalPath,
  });

  // Inject VideoObject JSON-LD structured data for rich search results
  useEffect(() => {
    if (!video) return;
    const scriptId = 'video-json-ld';
    let script = document.getElementById(scriptId) as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement('script');
      script.id = scriptId;
      script.type = 'application/ld+json';
      document.head.appendChild(script);
    }
    const pageUrl = buildCanonicalUrl(`/video/${video.id}`);
    script.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'VideoObject',
      '@id': `${pageUrl}#video`,
      url: pageUrl,
      name: video.title,
      description: uniqueDescription,
      thumbnailUrl: [video.thumbnailUrl],
      uploadDate: toIsoUploadDate(video.publicationDate),
      embedUrl: `https://www.youtube-nocookie.com/embed/${video.youtubeVideoId}`,
      contentUrl: video.youtubeUrl || `https://www.youtube.com/watch?v=${video.youtubeVideoId}`,
      inLanguage: 'ar',
      author: {
        '@type': 'Person',
        name: settings.sheikhName,
      },
      publisher: {
        '@type': 'Organization',
        '@id': `${SITE_URL}/#organization`,
        name: settings.siteName,
        logo: {
          '@type': 'ImageObject',
          url: DEFAULT_LOGO_URL,
        },
      },
    });
    return () => {
      script?.remove();
    };
  }, [video, uniqueDescription, settings.sheikhName, settings.siteName]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setSeries(null);
    setSeriesEpisodes([]);

    async function load() {
      if (!id) {
        setLoading(false);
        return;
      }
      try {
        const [vid, lib] = await Promise.all([
          fetchVideoDetailPublic(id),
          fetchPublicLibrary(),
        ]);
        if (!active) return;
        setVideo(vid);

        if (!vid) {
          setRelatedVideos([]);
          setLoading(false);
          return;
        }

        const parentSeries = vid.seriesId
          ? lib.series.find((s) => s.id === vid.seriesId) ?? null
          : null;
        const eps = parentSeries
          ? lib.videos
              .filter((item) => item.seriesId === parentSeries.id)
              .sort((a, b) => a.episodeOrder - b.episodeOrder || a.publicationDate.localeCompare(b.publicationDate))
          : [];

        setSeries(parentSeries);
        setSeriesEpisodes(eps);

        const related = lib.videos
          .filter((item) => item.id !== vid.id)
          .sort((a, b) => {
            const aScore = (a.seriesId && a.seriesId === vid.seriesId ? 2 : 0) + (a.category === vid.category ? 1 : 0);
            const bScore = (b.seriesId && b.seriesId === vid.seriesId ? 2 : 0) + (b.category === vid.category ? 1 : 0);
            return bScore - aScore;
          })
          .slice(0, 3);
        setRelatedVideos(related);
      } catch {
        if (!active) return;
        setVideo(null);
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [id]);

  const { prevEpisode, nextEpisode } = useMemo(() => {
    if (!video || seriesEpisodes.length < 2) return { prevEpisode: null, nextEpisode: null };
    const idx = seriesEpisodes.findIndex((e) => e.id === video.id);
    if (idx === -1) return { prevEpisode: null, nextEpisode: null };
    return {
      prevEpisode: idx > 0 ? seriesEpisodes[idx - 1] : null,
      nextEpisode: idx < seriesEpisodes.length - 1 ? seriesEpisodes[idx + 1] : null,
    };
  }, [video, seriesEpisodes]);

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="aspect-video w-full animate-pulse rounded-xl bg-[#EAE5DC]" />
        <div className="mt-6 h-8 w-2/3 animate-pulse rounded bg-[#EAE5DC]" />
        <div className="mt-4 h-4 w-full animate-pulse rounded bg-[#F2EFE9]" />
      </div>
    );
  }

  if (!video) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <EmptyState
          title="المادة غير متاحة"
          description="قد يكون هذا الفيديو غير منشور أو أُزيل. يمكنك العودة إلى المكتبة العلمية لتصفح المواد المتاحة."
          actionLabel="العودة إلى الرئيسية"
          actionTo="/"
          showSocialHint={false}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10 lg:px-8 lg:py-14">
      {/* Breadcrumb */}
      <nav aria-label="مسار التنقل" className="mb-4 flex flex-wrap items-center gap-2 text-xs text-[#526058] sm:mb-6">
        <Link to="/" className="hover:text-[#11241B]">
          الرئيسية
        </Link>
        <span aria-hidden="true">/</span>
        {video.seriesId === QURAN_PLAYLIST_SERIES_ID ? (
          <Link to="/quran" className="hover:text-[#11241B]">
            القرآن الكريم
          </Link>
        ) : (
          <Link to="/lessons" className="hover:text-[#11241B]">
            دروس وخطب
          </Link>
        )}
        {series && video.seriesId !== QURAN_PLAYLIST_SERIES_ID && (
          <>
            <span aria-hidden="true">/</span>
            <Link to={`/series/${series.id}`} className="hover:text-[#11241B]">
              {series.title}
            </Link>
          </>
        )}
      </nav>

      {/* Main Video Player */}
      <YouTubePlayer
        key={video.id}
        appVideoId={video.id}
        videoId={video.youtubeVideoId}
        title={video.title}
        thumbnailUrl={video.thumbnailUrl}
        seriesTitle={series?.title}
        youtubeUrl={video.youtubeUrl}
        queue={
          seriesEpisodes.length > 0
            ? seriesEpisodes.map((ep) => ({
                appVideoId: ep.id,
                youtubeVideoId: ep.youtubeVideoId,
                title: ep.title,
                thumbnailUrl: ep.thumbnailUrl,
                seriesTitle: series?.title,
                youtubeUrl: ep.youtubeUrl,
              }))
            : undefined
        }
      />

      {/* Video Metadata & Description */}
      <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#526058]">
            <Link
              to={video.seriesId === QURAN_PLAYLIST_SERIES_ID ? '/quran' : '/lessons'}
              className="font-semibold text-[#355442] hover:underline"
            >
              {video.seriesId === QURAN_PLAYLIST_SERIES_ID
                ? 'القرآن الكريم'
                : CATEGORY_LABELS[video.category]}
            </Link>
            <span aria-hidden="true">·</span>
            <time dateTime={video.publicationDate} className="tabular-nums">
              {formatArabicDate(video.publicationDate)}
            </time>
            {series && video.episodeOrder > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">الحلقة {video.episodeOrder}</span>
              </>
            )}
          </div>

          <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
            <h1 className="font-display text-3xl font-bold leading-snug text-[#11241B] sm:text-4xl">
              {video.title}
            </h1>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => toggleWatched(video.youtubeVideoId)}
                aria-pressed={isWatched(video.youtubeVideoId)}
                className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3.5 text-xs font-semibold transition-all duration-200 active:scale-95 ${
                  isWatched(video.youtubeVideoId)
                    ? 'border-[#355442] bg-[#355442] text-[#FCF1E5]'
                    : 'border-[#D4CCC0] bg-[#FAF8F4] text-[#526058] hover:border-[#355442] hover:text-[#11241B]'
                }`}
              >
                <CheckCircle2
                  className={`h-3.5 w-3.5 ${
                    isWatched(video.youtubeVideoId) ? 'text-[#C8AA76]' : ''
                  }`}
                />
                <span>{isWatched(video.youtubeVideoId) ? 'تم الاستماع' : 'تحديد كمسموع'}</span>
              </button>
              <ShareButton
                title={video.title}
                subtitle={series?.title ?? settings.sheikhName}
                url={buildCanonicalUrl(`/video/${video.id}`)}
              />
              <FavoriteButton kind="video" itemId={video.id} variant="pill" />
            </div>
          </div>

          {video.description && (
            <div className="mt-6 border-t border-[#E5E0D6] pt-6">
              <h2 className="text-sm font-bold text-[#11241B]">نبذة عن المادة</h2>
              <p className="mt-3 max-w-3xl whitespace-pre-line text-base leading-loose text-[#37413C]">
                {video.description}
              </p>
            </div>
          )}

          <VideoNotes videoId={video.id} />

          {/* Next / Previous Episode Navigation */}
          {(prevEpisode || nextEpisode) && (
            <div className="mt-8 grid grid-cols-1 gap-4 border-t border-[#E5E0D6] pt-6 sm:grid-cols-2">
              {prevEpisode ? (
                <Link
                  to={`/video/${prevEpisode.id}`}
                  className="card-interactive flex flex-col rounded-xl border border-[#E5E0D6] bg-white p-4 transition-colors hover:border-[#355442]"
                >
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-[#526058]">
                    <ArrowRight className="h-3.5 w-3.5" />
                    <span>الحلقة السابقة</span>
                  </span>
                  <span className="mt-1.5 line-clamp-1 text-sm font-bold text-[#11241B]">
                    {prevEpisode.title}
                  </span>
                </Link>
              ) : (
                <div className="hidden sm:block" />
              )}

              {nextEpisode && (
                <Link
                  to={`/video/${nextEpisode.id}`}
                  className="card-interactive flex flex-col items-end rounded-xl border border-[#E5E0D6] bg-white p-4 text-left transition-colors hover:border-[#355442]"
                >
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-[#526058]">
                    <span>الحلقة التالية</span>
                    <ArrowLeft className="h-3.5 w-3.5" />
                  </span>
                  <span className="mt-1.5 line-clamp-1 text-sm font-bold text-[#11241B]">
                    {nextEpisode.title}
                  </span>
                </Link>
              )}
            </div>
          )}
        </div>

        {/* Series Sidebar */}
        <aside className="lg:col-span-4">
          {series ? (
            <div className="rounded-xl border border-[#E5E0D6] bg-white p-5">
              <div className="flex items-center gap-2 text-xs font-bold text-[#935649]">
                <Layers className="h-4 w-4" />
                <span>ضمن السلسلة العلمية</span>
              </div>
              <h2 className="mt-2 font-display text-xl font-bold text-[#11241B]">
                <Link to={`/series/${series.id}`} className="hover:text-[#234334]">
                  {series.title}
                </Link>
              </h2>
              <p className="mt-1 text-xs text-[#526058] tabular-nums">
                إجمالي الحلقات المنشورة: {seriesEpisodes.length}
              </p>

              <ol className="mt-4 max-h-96 divide-y divide-[#E5E0D6] overflow-y-auto border-t border-[#E5E0D6]">
                {seriesEpisodes.map((ep, idx) => {
                  const active = ep.id === video.id;
                  return (
                    <li key={ep.id}>
                      <Link
                        to={`/video/${ep.id}`}
                        className={`flex items-start gap-3 py-3 text-sm transition-colors ${
                          active
                            ? 'font-bold text-[#11241B]'
                            : 'text-[#526058] hover:text-[#11241B]'
                        }`}
                      >
                        <span
                          className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded text-xs tabular-nums ${
                            active
                              ? 'bg-[#11241B] text-[#FCF1E5]'
                              : 'bg-[#F2EFE9] text-[#526058]'
                          }`}
                        >
                          {ep.episodeOrder > 0 ? ep.episodeOrder : idx + 1}
                        </span>
                        <span className="line-clamp-2 leading-snug">{ep.title}</span>
                      </Link>
                    </li>
                  );
                })}
              </ol>
            </div>
          ) : (
            <div className="rounded-xl border border-[#E5E0D6] bg-white p-5">
              <p className="text-xs font-bold text-[#526058]">تفاصيل المادة</p>
              <dl className="mt-3 divide-y divide-[#E5E0D6] text-sm">
                <div className="flex items-center justify-between py-2.5">
                  <dt className="text-[#526058]">التصنيف</dt>
                  <dd className="font-semibold text-[#11241B]">
                    {CATEGORY_LABELS[video.category]}
                  </dd>
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <dt className="text-[#526058]">تاريخ النشر</dt>
                  <dd className="font-semibold text-[#11241B] tabular-nums">
                    {formatArabicDate(video.publicationDate)}
                  </dd>
                </div>
              </dl>
            </div>
          )}
        </aside>
      </div>

      {/* Related Videos */}
      {relatedVideos.length > 0 && (
        <section aria-labelledby="related-heading" className="mt-16 border-t border-[#E5E0D6] pt-12">
          <h2 id="related-heading" className="font-display text-2xl font-bold text-[#11241B] sm:text-3xl">
            مواد ذات صلة
          </h2>
          <div className="mt-7 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {relatedVideos.map((item) => (
              <VideoCard
                key={item.id}
                video={item}
                seriesTitle={series && item.seriesId === series.id ? series.title : undefined}
                compact
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

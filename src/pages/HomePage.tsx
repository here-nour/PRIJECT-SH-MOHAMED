import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, BookOpen, MessageSquarePlus, Mic, Layers } from 'lucide-react';
import { useSettings } from '../context/SettingsContext';
import { QURAN_PLAYLIST_SERIES_ID } from '../config/defaults';
import { useSeoMeta } from '../hooks/useSeoMeta';
import { fetchPublicLibrary } from '../services/contentService';
import type { SeriesRecord, VideoRecord } from '../types/content';
import { BrandLogo } from '../components/BrandLogo';
import { VideoCard } from '../components/VideoCard';
import { SeriesCard } from '../components/SeriesCard';
import { SocialIcon, getSocialItems } from '../components/SocialIcons';
import { EmptyState } from '../components/EmptyState';
import { Reveal } from '../components/Reveal';

function GridSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="overflow-hidden rounded-lg border border-[#E5E0D6] bg-white"
        >
          <div className="aspect-video w-full animate-pulse bg-[#EAE5DC]" />
          <div className="space-y-3 p-5">
            <div className="h-3 w-1/3 animate-pulse rounded bg-[#EAE5DC]" />
            <div className="h-5 w-4/5 animate-pulse rounded bg-[#EAE5DC]" />
            <div className="h-4 w-full animate-pulse rounded bg-[#F2EFE9]" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function HomePage() {
  const { settings } = useSettings();
  const [videos, setVideos] = useState<VideoRecord[]>([]);
  const [seriesList, setSeriesList] = useState<SeriesRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useSeoMeta({
    title: `${settings.siteName} — ${settings.brandTagline}`,
    description:
      'المنصة الرسمية للشيخ محمد حامد جازية: تلاوات المصحف المرتل، والدروس والخطب والمحاضرات، والسلاسل العلمية المرتبة على منهج القرآن والسنة.',
    canonicalPath: '/',
  });

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const { videos: vids, series: sers } = await fetchPublicLibrary();
        if (!active) return;
        setVideos(vids);
        setSeriesList(sers);
        setLoadError(null);
      } catch {
        if (!active) return;
        setLoadError('تعذّر تحميل أحدث المواد العلمية حاليًا. يرجى إعادة المحاولة.');
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  const seriesMap = useMemo(() => {
    const map = new Map<string, string>();
    seriesList.forEach((s) => map.set(s.id, s.title));
    return map;
  }, [seriesList]);

  const episodeCounts = useMemo(() => {
    const counts = new Map<string, number>();
    videos.forEach((v) => {
      if (v.seriesId) {
        counts.set(v.seriesId, (counts.get(v.seriesId) ?? 0) + 1);
      }
    });
    return counts;
  }, [videos]);

  const quranSeries = useMemo(
    () => seriesList.find((s) => s.id === QURAN_PLAYLIST_SERIES_ID) ?? null,
    [seriesList],
  );
  const quranVideos = useMemo(
    () =>
      videos
        .filter((v) => v.seriesId === QURAN_PLAYLIST_SERIES_ID)
        .sort((a, b) => a.episodeOrder - b.episodeOrder || a.publicationDate.localeCompare(b.publicationDate)),
    [videos],
  );
  const nonQuranVideos = useMemo(
    () => videos.filter((v) => v.seriesId !== QURAN_PLAYLIST_SERIES_ID),
    [videos],
  );
  const lessonsAndSermons = nonQuranVideos.slice(0, 9);
  const featuredSeries = seriesList
    .filter((s) => s.id !== QURAN_PLAYLIST_SERIES_ID)
    .slice(0, 6);
  const socialItems = getSocialItems(settings);

  const sectionLinks = [
    { to: '/quran', title: 'القرآن الكريم (المصحف المرتل)', desc: 'تلاوات مرتلة للقرآن الكريم بصوت الشيخ', icon: Mic },
    { to: '/lessons', title: 'دروس وخطب', desc: 'الدروس العلمية والمحاضرات وخطب الجمعة', icon: BookOpen },
    { to: '/series', title: 'السلاسل العلمية', desc: 'برامج علمية مرتبة بالحلقات', icon: Layers },
  ];

  return (
    <div>
      {/* 1. Hero Section — Serene Islamic Minimalist Sanctuary */}
      <section className="hero-sanctuary border-b border-[#234334] text-[#FCF1E5]">
        {/* Calm ambient drifting light & subtle geometric star */}
        <div className="hero-orb hero-orb-1" aria-hidden="true" />
        <div className="hero-orb hero-orb-2" aria-hidden="true" />
        <svg
          aria-hidden="true"
          viewBox="0 0 200 200"
          className="hero-geo-spin pointer-events-none absolute -top-24 -left-24 h-80 w-80 text-[#C8AA76]/[0.07] sm:h-[28rem] sm:w-[28rem]"
          fill="none"
          stroke="currentColor"
          strokeWidth="0.9"
        >
          <rect x="40" y="40" width="120" height="120" />
          <rect x="40" y="40" width="120" height="120" transform="rotate(45 100 100)" />
          <circle cx="100" cy="100" r="85" />
          <circle cx="100" cy="100" r="58" />
        </svg>

        <div className="relative mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-16 md:py-24 lg:px-8 lg:py-28">
          <div className="grid grid-cols-1 items-center gap-8 sm:gap-12 lg:grid-cols-12 lg:gap-16">
            <div className="text-center lg:col-span-7 lg:text-right">
              <p className="animate-stagger-1 text-sm font-semibold text-[#C8AA76]">
                {settings.brandTagline}
              </p>

              <h1 className="animate-stagger-2 mt-3 font-display text-3xl font-bold leading-tight text-[#FCF1E5] sm:mt-4 sm:text-5xl lg:text-6xl">
                {settings.siteName}
              </h1>

              <div className="animate-stagger-3 mx-auto mt-5 h-px w-20 bg-[#B5945B]/60 sm:mt-6 lg:mx-0" />

              <p className="animate-stagger-3 mx-auto mt-5 max-w-2xl text-sm leading-loose text-[#FCF1E5]/85 sm:mt-6 sm:text-lg lg:mx-0">
                {settings.heroSubtitle}
              </p>

              <div className="animate-stagger-4 mt-7 grid grid-cols-2 gap-3 sm:mt-9 sm:flex sm:flex-wrap sm:items-center sm:justify-center sm:gap-4 lg:justify-start">
                <Link
                  to="/lessons"
                  className="btn-shimmer inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-[#FCF1E5] px-4 text-sm font-bold text-[#11241B] transition-all duration-200 hover:bg-[#F2E3D1] active:scale-[0.98] sm:px-7"
                >
                  <span>دروس وخطب</span>
                  <ArrowLeft className="h-4 w-4" />
                </Link>
                <Link
                  to="/quran"
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-[#FCF1E5]/30 px-4 text-sm font-semibold text-[#FCF1E5] transition-all duration-200 hover:border-[#FCF1E5]/60 hover:bg-[#173024] active:scale-[0.98] sm:px-7"
                >
                  <span>القرآن الكريم</span>
                </Link>
              </div>
            </div>

            {/* Official Sheikh Mohamed Hamed Gazia portrait on the left (top-left in RTL) */}
            <div className="order-first flex justify-center lg:order-last lg:col-span-5 lg:justify-end">
              <div className="portrait-float">
                <figure className="animate-portrait w-full max-w-[200px] overflow-hidden rounded-2xl border border-[#FCF1E5]/20 bg-white shadow-2xl sm:max-w-[260px] lg:max-w-sm">
                <div className="aspect-square w-full overflow-hidden bg-white">
                  <img
                    src="/assets/sheikh-portrait.jpg"
                    alt={settings.sheikhName}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover object-top"
                  />
                </div>
                <figcaption className="border-t border-[#E5E0D6] bg-[#FAF8F4] px-3 py-3 text-center sm:px-5 sm:py-4">
                  <p className="font-display text-base font-bold text-[#11241B] sm:text-xl">
                    {settings.sheikhName}
                  </p>
                  <p className="mt-0.5 text-[11px] font-semibold text-[#587863] sm:text-xs">
                    {settings.brandTagline}
                  </p>
                </figcaption>
                </figure>
              </div>
            </div>
          </div>

          {/* Clean section navigation ribbon */}
          <div className="animate-stagger-4 mt-10 grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-[#FCF1E5]/12 bg-[#FCF1E5]/12 sm:mt-14 sm:grid-cols-3">
            {sectionLinks.map(({ to, title, desc, icon: Icon }) => (
              <Link
                key={to}
                to={to}
                className="group flex items-start gap-3.5 bg-[#11241B] px-5 py-4 transition-colors duration-200 hover:bg-[#173024] active:bg-[#173024] sm:py-5"
              >
                <Icon className="mt-0.5 h-5 w-5 shrink-0 text-[#C8AA76] transition-transform duration-200 group-hover:-translate-x-0.5" />
                <div>
                  <p className="text-sm font-bold text-[#FCF1E5] transition-colors group-hover:text-white">
                    {title}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[#FCF1E5]/65">
                    {desc}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 2. Platform Introduction Section (Editable in /admin/settings) */}
      <section className="border-b border-[#E5E0D6] bg-white">
        <Reveal className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8 lg:py-20">
          <div className="grid grid-cols-1 items-center gap-8 sm:gap-12 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <p className="text-xs font-bold text-[#935649]">
                تعريف بالمنصة
              </p>
              <h2 className="mt-2 font-display text-2xl font-bold text-[#11241B] sm:text-4xl">
                {settings.platformIntroTitle}
              </h2>
              <p className="mt-4 max-w-3xl whitespace-pre-line text-sm leading-loose text-[#37413C] sm:mt-5 sm:text-base">
                {settings.platformIntroBody}
              </p>
              {settings.biographyText && (
                <div className="mt-6 border-t border-[#E5E0D6] pt-5 sm:mt-8 sm:pt-6">
                  <h3 className="text-sm font-bold text-[#11241B]">نبذة معتمدة</h3>
                  <p className="mt-2 max-w-3xl whitespace-pre-line text-sm leading-loose text-[#526058]">
                    {settings.biographyText}
                  </p>
                </div>
              )}
            </div>
            <div className="flex justify-center lg:col-span-4 lg:justify-end">
              <div className="flex flex-col items-center rounded-2xl border border-[#E5E0D6] bg-[#FAF8F4] px-8 py-7 text-center sm:px-10 sm:py-9">
                <BrandLogo className="w-28 sm:w-36" alt={settings.siteName} />
                <div className="mt-4 h-px w-12 bg-[#D4CCC0]" />
                <p className="mt-3 text-xs font-semibold text-[#587863]">
                  {settings.siteName}
                </p>
              </div>
            </div>
          </div>
        </Reveal>
      </section>

      {/* Content Archives */}
      <div className="mx-auto max-w-7xl space-y-14 px-4 py-10 sm:space-y-20 sm:px-6 sm:py-16 lg:px-8 lg:py-20">
        {loadError && (
          <div className="rounded-xl border border-[#935649]/30 bg-[#935649]/5 px-5 py-4 text-sm text-[#7B4539]">
            {loadError}
          </div>
        )}

        {/* 3. Dedicated Top Section — القرآن الكريم (المصحف المرتل) */}
        {!loading && quranVideos.length > 0 && (
          <Reveal>
            <section
              aria-labelledby="quran-heading"
              className="overflow-hidden rounded-2xl border border-[#234334]/20 bg-white p-4 shadow-sm sm:p-8 lg:p-10"
            >
              <div className="flex flex-col items-start justify-between gap-4 border-b border-[#E5E0D6] pb-5 sm:flex-row sm:items-end">
                <div>
                  <p className="text-xs font-bold text-[#587863]">المصحف المرتل</p>
                  <h2 id="quran-heading" className="mt-1 font-display text-2xl font-bold text-[#11241B] sm:text-3xl">
                    {quranSeries?.title ?? 'القرآن الكريم (المصحف المرتل)'}
                  </h2>
                  <p className="mt-1.5 text-sm text-[#526058]">
                    {quranSeries?.description ?? 'تلاوات مرتلة للقرآن الكريم بصوت الشيخ محمد حامد جازية.'}
                  </p>
                </div>
                <Link
                  to="/quran"
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#11241B] px-5 text-sm font-semibold text-[#FCF1E5] transition-all duration-200 hover:bg-[#173024] active:scale-[0.98] sm:h-10 sm:w-auto sm:shrink-0"
                >
                  <span className="tabular-nums">جميع التلاوات ({quranVideos.length})</span>
                  <ArrowLeft className="h-4 w-4" />
                </Link>
              </div>

              <div className="mt-6 grid grid-cols-1 gap-4 sm:mt-8 sm:gap-6 md:grid-cols-2 lg:grid-cols-3">
                {quranVideos.slice(0, 6).map((video) => (
                  <VideoCard
                    key={video.id}
                    video={video}
                    seriesTitle={quranSeries?.title ?? 'القرآن الكريم (المصحف المرتل)'}
                    compact
                  />
                ))}
              </div>
            </section>
          </Reveal>
        )}

        {/* 4. Merged Lessons, Lectures & Sermons Section — دروس وخطب */}
        <Reveal>
          <section aria-labelledby="lessons-sermons-heading">
            <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#E5E0D6] pb-4">
              <div>
                <h2 id="lessons-sermons-heading" className="font-display text-2xl font-bold text-[#11241B] sm:text-3xl">
                  دروس وخطب
                </h2>
                <p className="mt-1 text-sm text-[#526058]">
                  أحدث الدروس العلمية والمحاضرات وخطب الجمعة للشيخ محمد حامد جازية في مكان واحد
                </p>
              </div>
              <Link
                to="/lessons"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#234334] transition-colors hover:text-[#935649]"
              >
                <span>جميع الدروس والخطب</span>
                <ArrowLeft className="h-4 w-4" />
              </Link>
            </div>
            <div className="mt-6 sm:mt-8">
              {loading ? (
                <GridSkeleton count={6} />
              ) : lessonsAndSermons.length > 0 ? (
                <div className="grid grid-cols-1 gap-4 sm:gap-6 md:grid-cols-2 lg:grid-cols-3">
                  {lessonsAndSermons.map((video) => (
                    <VideoCard
                      key={video.id}
                      video={video}
                      seriesTitle={seriesMap.get(video.seriesId)}
                    />
                  ))}
                </div>
              ) : (
                <EmptyState
                  title="المكتبة العلمية قيد التجهيز"
                  description="لم تُنشر مواد مرئية داخل المنصة بعد. فور نشر الدروس والخطب من لوحة الإدارة ستظهر هنا مباشرة."
                />
              )}
            </div>
          </section>
        </Reveal>

        {/* 6. Educational Series */}
        {!loading && featuredSeries.length > 0 && (
          <Reveal>
            <section aria-labelledby="series-heading">
              <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#E5E0D6] pb-4">
                <div>
                  <h2 id="series-heading" className="font-display text-2xl font-bold text-[#11241B] sm:text-3xl">
                    السلاسل العلمية
                  </h2>
                  <p className="mt-1 text-sm text-[#526058]">
                    سلاسل منهجية مرتبة بالحلقات لمتابعة متصلة
                  </p>
                </div>
                <Link
                  to="/series"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#234334] transition-colors hover:text-[#935649]"
                >
                  <span>جميع السلاسل</span>
                  <ArrowLeft className="h-4 w-4" />
                </Link>
              </div>
              <div className="mt-6 grid grid-cols-1 gap-4 sm:mt-8 sm:gap-6 md:grid-cols-2 lg:grid-cols-3">
                {featuredSeries.map((series) => (
                  <SeriesCard
                    key={series.id}
                    series={series}
                    episodeCount={episodeCounts.get(series.id) ?? 0}
                  />
                ))}
              </div>
            </section>
          </Reveal>
        )}
        {/* 7. Ask the Sheikh Invitation Banner */}
        <Reveal>
          <section
            aria-labelledby="ask-cta-heading"
            className="hero-sanctuary overflow-hidden rounded-2xl border border-[#234334] px-6 py-9 text-[#FCF1E5] shadow-lg sm:px-10 sm:py-12"
          >
            <div className="hero-orb hero-orb-1" aria-hidden="true" />
            <div className="relative flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
              <div className="max-w-xl">
                <p className="inline-flex items-center gap-2 text-xs font-bold text-[#C8AA76]">
                  <MessageSquarePlus className="h-4 w-4" />
                  <span>اسأل الشيخ</span>
                </p>
                <h2 id="ask-cta-heading" className="mt-2 font-display text-2xl font-bold text-[#FCF1E5] sm:text-3xl">
                  هل لديك سؤال علمي أو شرعي؟
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#FCF1E5]/80">
                  أرسل سؤالك بسرية تامة ليُعرض على الشيخ محمد حامد جازية وتُجاب عنه بإذن الله، كما يمكنك الاطلاع على الإجابات المنشورة.
                </p>
              </div>
              <Link
                to="/ask"
                className="btn-shimmer inline-flex h-12 w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-[#FCF1E5] px-7 text-sm font-bold text-[#11241B] transition-all duration-200 hover:bg-[#F2E3D1] active:scale-[0.98] md:w-auto"
              >
                <MessageSquarePlus className="h-4 w-4" />
                <span>أرسل سؤالك الآن</span>
              </Link>
            </div>
          </section>
        </Reveal>
      </div>

      {/* 8. Official Social Media Section */}
      {socialItems.length > 0 && (
        <section
          aria-labelledby="social-heading"
          className="border-t border-[#E5E0D6] bg-[#F2EFE9]"
        >
          <Reveal className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
            <div className="max-w-2xl">
              <h2 id="social-heading" className="font-display text-2xl font-bold text-[#11241B] sm:text-3xl">
                تابع المنصة على القنوات الرسمية
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#526058]">
                للاطلاع على المقاطع القصيرة والإعلانات وجديد الدروس فور نشرها.
              </p>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-3 sm:mt-8 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
              {socialItems.map((item) => (
                <a
                  key={item.key}
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="card-interactive group flex items-center gap-3.5 rounded-xl border border-[#E5E0D6] bg-white px-5 py-4 transition-colors hover:border-[#355442]"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#FAF8F4] text-[#11241B] transition-colors duration-200 group-hover:bg-[#11241B] group-hover:text-[#FCF1E5]">
                    <SocialIcon name={item.key} className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-[#171C19]">
                      {item.label}
                    </p>
                    <p className="truncate text-xs text-[#526058]" dir="ltr">
                      {item.handle}
                    </p>
                  </div>
                </a>
              ))}
            </div>
          </Reveal>
        </section>
      )}
    </div>
  );
}

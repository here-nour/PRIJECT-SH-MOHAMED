import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Eye,
  Play,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import {
  PAUSE_QURAN_EVENT,
  PAUSE_TAHAJJUD_EVENT,
  PAUSE_VIDEO_EVENT,
} from '../context/QuranAudioContext';
import { useSettings } from '../context/SettingsContext';
import { useSeoMeta } from '../hooks/useSeoMeta';
import { normalizeArabic } from '../lib/text';

interface ShortItem {
  youtubeVideoId: string;
  title: string;
  viewsText: string;
  thumbnailUrl: string;
  publicationDate?: string;
}

interface ShortsResponse {
  updatedAt: string;
  channelId: string;
  shorts: ShortItem[];
}

const YOUTUBE_SHORTS_URL = 'https://www.youtube.com/channel/UC4l1GzcG6gxF5mFrCyQ-vaQ/shorts';

export function ShortsPage() {
  const { settings } = useSettings();
  const [shorts, setShorts] = useState<ShortItem[]>([]);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refreshNotice, setRefreshNotice] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [visibleCount, setVisibleCount] = useState(36);
  const lastLoadedAtRef = useRef(0);

  useSeoMeta({
    title: `المقاطع القصيرة — ${settings.siteName}`,
    description: `مختارات وتلاوات وفوائد سريعة تُجلب تلقائيًا من قناة ${settings.sheikhName} الرسمية على YouTube.`,
    canonicalPath: '/shorts',
  });

  const loadShorts = useCallback(async (forceRefresh = false, silent = false) => {
    if (forceRefresh) {
      setRefreshing(true);
      setRefreshNotice(null);
    } else if (!silent) {
      setLoading(true);
    }
    if (!silent) setError(null);

    try {
      const res = await fetch(`/api/youtube/shorts${forceRefresh ? '?refresh=1' : ''}`);
      if (forceRefresh && res.headers.get('X-Refresh-Limited') === '1') {
        setRefreshNotice('تم عرض آخر تحديث محفوظ؛ يمكنك التحديث مجددًا بعد قليل.');
      }
      if (!res.ok) {
        throw new Error('Failed to load shorts');
      }
      const data = (await res.json()) as ShortsResponse;
      setShorts(Array.isArray(data.shorts) ? data.shorts : []);
      setUpdatedAt(data.updatedAt ?? null);
      lastLoadedAtRef.current = Date.now();
    } catch {
      if (!silent) {
        setError('تعذّر تحميل المقاطع القصيرة حاليًا. حاول مرة أخرى أو تصفّحها مباشرة على YouTube.');
      }
    } finally {
      if (!silent) setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadShorts(false);
  }, [loadShorts]);

  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadShorts(false, true);
      }
    }, 10 * 60 * 1000);
    const onVisibility = () => {
      if (
        document.visibilityState === 'visible' &&
        Date.now() - lastLoadedAtRef.current > 5 * 60 * 1000
      ) {
        void loadShorts(false, true);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [loadShorts]);

  const filteredShorts = useMemo(() => {
    const q = normalizeArabic(query);
    if (!q) return shorts;
    return shorts.filter((s) => normalizeArabic(s.title).includes(q));
  }, [shorts, query]);

  const displayedShorts = useMemo(
    () => (query.trim() ? filteredShorts : filteredShorts.slice(0, visibleCount)),
    [filteredShorts, query, visibleCount],
  );

  useEffect(() => {
    setVisibleCount(36);
  }, [query]);

  const activeShort =
    activeIndex !== null && activeIndex >= 0 && activeIndex < filteredShorts.length
      ? filteredShorts[activeIndex]
      : null;

  const openShort = (idx: number) => {
    window.dispatchEvent(new Event(PAUSE_QURAN_EVENT));
    window.dispatchEvent(new Event(PAUSE_VIDEO_EVENT));
    window.dispatchEvent(new Event(PAUSE_TAHAJJUD_EVENT));
    setActiveIndex(idx);
  };

  useEffect(() => {
    if (activeShort === null) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveIndex(null);
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
        setActiveIndex((prev) => (prev !== null && prev > 0 ? prev - 1 : prev));
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
        setActiveIndex((prev) =>
          prev !== null && prev < filteredShorts.length - 1 ? prev + 1 : prev,
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [activeShort, filteredShorts.length]);

  const formattedUpdatedAt = useMemo(() => {
    if (!updatedAt) return null;
    try {
      return new Intl.DateTimeFormat('ar-EG', {
        hour: '2-digit',
        minute: '2-digit',
        day: 'numeric',
        month: 'short',
      }).format(new Date(updatedAt));
    } catch {
      return null;
    }
  }, [updatedAt]);

  return (
    <div>
      {/* Hero Banner */}
      <section className="hero-sanctuary border-b border-[#234334] text-[#FCF1E5]">
        <div className="hero-orb hero-orb-1" aria-hidden="true" />
        <div className="hero-orb hero-orb-2" aria-hidden="true" />
        <div className="relative mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
          <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#C8AA76]">
                <Play className="h-3.5 w-3.5" />
                <span>YouTube Shorts · تحديث تلقائي مباشر</span>
              </p>
              <h1 className="mt-2 font-display text-3xl font-bold text-[#FCF1E5] sm:text-4xl lg:text-5xl">
                المقاطع القصيرة
              </h1>
              <p className="mt-3 max-w-2xl text-sm leading-loose text-[#FCF1E5]/85 sm:text-base">
                مختارات وتلاوات وفوائد سريعة تُجلب تلقائيًا من قناة {settings.sheikhName} الرسمية على
                YouTube، ويُضاف كل مقطع جديد فور نشره دون أي تدخل يدوي.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => void loadShorts(true)}
                disabled={refreshing}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-[#FCF1E5]/25 bg-[#173024] px-4 text-sm font-semibold text-[#FCF1E5] transition-colors hover:border-[#C8AA76]/60 hover:bg-[#1E3C2E] disabled:opacity-60"
              >
                <RefreshCw className={`h-4 w-4 text-[#C8AA76] ${refreshing ? 'animate-spin' : ''}`} />
                <span>{refreshing ? 'جارٍ التحديث...' : 'تحديث الآن'}</span>
              </button>

              <a
                href={YOUTUBE_SHORTS_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#FCF1E5] px-4 text-sm font-bold text-[#11241B] transition-colors hover:bg-[#F2E3D1]"
              >
                <ExternalLink className="h-4 w-4" />
                <span>قناة Shorts على YouTube</span>
              </a>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        {/* Search & status strip */}
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-md">
            <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7670]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ابحث في عنوان المقطع القصير..."
              className="h-11 w-full rounded-xl border border-[#D4CCC0] bg-white pr-10 pl-4 text-sm text-[#11241B] placeholder:text-[#8A928D] focus:border-[#355442] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#526058]">
            {shorts.length > 0 && (
              <span className="font-semibold text-[#11241B] tabular-nums">
                {filteredShorts.length} مقطع
              </span>
            )}
            {formattedUpdatedAt && (
              <span>آخر مزامنة: {formattedUpdatedAt}</span>
            )}
          </div>
        </div>

        {refreshNotice && (
          <p className="mb-4 rounded-xl border border-[#C8AA76]/50 bg-[#FDF6E7] px-4 py-2.5 text-xs font-medium text-[#6E4F16]">
            {refreshNotice}
          </p>
        )}

        {error && (
          <div className="rounded-2xl border border-[#E5E0D6] bg-white p-8 text-center">
            <p className="text-sm font-medium text-[#526058]">{error}</p>
            <div className="mt-4 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => void loadShorts(true)}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#11241B] px-5 text-sm font-semibold text-[#FCF1E5]"
              >
                <RefreshCw className="h-4 w-4" />
                إعادة المحاولة
              </button>
              <a
                href={YOUTUBE_SHORTS_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#D4CCC0] px-5 text-sm font-semibold text-[#11241B]"
              >
                <ExternalLink className="h-4 w-4" />
                فتح YouTube
              </a>
            </div>
          </div>
        )}

        {loading && !error && (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div
                key={i}
                className="aspect-[9/16] animate-pulse rounded-2xl border border-[#E5E0D6] bg-[#EAE5DC]"
              />
            ))}
          </div>
        )}

        {!loading && !error && filteredShorts.length === 0 && (
          <div className="rounded-2xl border border-[#E5E0D6] bg-white p-10 text-center">
            <p className="font-display text-lg font-bold text-[#11241B]">
              لا توجد مقاطع مطابقة للبحث
            </p>
            <p className="mt-1 text-sm text-[#526058]">
              جرّب كلمات أخرى أو امسح مربع البحث لعرض جميع المقاطع القصيرة.
            </p>
          </div>
        )}

        {!loading && !error && filteredShorts.length > 0 && (
          <>
            <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4">
              {displayedShorts.map((item, idx) => (
                <button
                  key={item.youtubeVideoId}
                  type="button"
                  onClick={() => openShort(idx)}
                  className="group relative aspect-[9/16] w-full overflow-hidden rounded-2xl border border-[#234334]/20 bg-[#11241B] text-right shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-[#C8AA76]/70 hover:shadow-xl focus:outline-none focus:ring-2 focus:ring-[#C8AA76]"
                >
                  <img
                    src={item.thumbnailUrl}
                    alt={item.title}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    onError={(e) => {
                      const img = e.currentTarget;
                      if (!img.dataset.fallback) {
                        img.dataset.fallback = '1';
                        img.src = `https://i.ytimg.com/vi/${item.youtubeVideoId}/hqdefault.jpg`;
                      }
                    }}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#09140E]/95 via-[#09140E]/25 to-transparent" />

                  {/* Center play icon */}
                  <span
                    aria-hidden="true"
                    className="absolute left-1/2 top-1/2 flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-[#FCF1E5]/40 bg-[#11241B]/75 text-[#FCF1E5] backdrop-blur-sm transition-transform duration-300 group-hover:scale-110 group-hover:border-[#C8AA76] group-hover:bg-[#C8AA76] group-hover:text-[#11241B]"
                  >
                    <Play className="h-5 w-5 -translate-x-0.5 fill-current" />
                  </span>

                  {/* Bottom info */}
                  <div className="absolute inset-x-0 bottom-0 p-3 sm:p-3.5">
                    <p className="line-clamp-2 text-sm font-bold leading-snug text-[#FCF1E5]">
                      {item.title}
                    </p>
                    {item.viewsText && (
                      <p className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-[#C8AA76]">
                        <Eye className="h-3 w-3" />
                        <span>{item.viewsText}</span>
                      </p>
                    )}
                  </div>
                </button>
              ))}
            </div>

            {!query.trim() && visibleCount < filteredShorts.length && (
              <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setVisibleCount((prev) => prev + 48)}
                  className="inline-flex h-11 items-center justify-center rounded-xl bg-[#11241B] px-6 text-sm font-bold text-[#FCF1E5] transition-colors hover:bg-[#1B3A2C]"
                >
                  عرض المزيد ({filteredShorts.length - visibleCount} متبقٍ)
                </button>
                <button
                  type="button"
                  onClick={() => setVisibleCount(filteredShorts.length)}
                  className="inline-flex h-11 items-center justify-center rounded-xl border border-[#D4CCC0] bg-white px-5 text-sm font-semibold text-[#11241B] transition-colors hover:border-[#355442]"
                >
                  عرض الكل ({filteredShorts.length})
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Vertical Shorts Modal Player */}
      {activeShort &&
        activeIndex !== null &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={activeShort.title}
            className="fixed inset-0 z-[90] flex h-[100dvh] w-full items-center justify-center bg-black/88 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))] backdrop-blur-sm sm:p-6"
            onClick={() => setActiveIndex(null)}
          >
          <div
            className="relative flex w-full max-w-sm flex-col items-center gap-3 sm:max-w-[390px]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header bar */}
            <div className="flex w-full items-center justify-between gap-2 text-[#FCF1E5]">
              <div className="min-w-0 flex-1">
                <p className="truncate font-display text-sm font-bold sm:text-base">
                  {activeShort.title}
                </p>
                {activeShort.viewsText && (
                  <p className="text-[11px] text-[#C8AA76]">{activeShort.viewsText}</p>
                )}
              </div>
              <a
                href={`https://www.youtube.com/shorts/${activeShort.youtubeVideoId}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/20 bg-white/10 text-[#FCF1E5] hover:bg-white/20"
                title="فتح على YouTube"
                aria-label="فتح على YouTube"
              >
                <ExternalLink className="h-4 w-4" />
              </a>
              <button
                type="button"
                onClick={() => setActiveIndex(null)}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/20 bg-white/10 text-[#FCF1E5] hover:bg-white/20"
                aria-label="إغلاق المشغل"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* 9:16 Player */}
            <div className="relative aspect-[9/16] max-h-[68dvh] w-full overflow-hidden rounded-2xl border border-[#C8AA76]/40 bg-black shadow-2xl sm:max-h-[75dvh]">
              <iframe
                key={activeShort.youtubeVideoId}
                src={`https://www.youtube-nocookie.com/embed/${activeShort.youtubeVideoId}?autoplay=1&rel=0&playsinline=1&modestbranding=1`}
                title={activeShort.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
                className="h-full w-full"
              />
            </div>

            {/* Prev / Next Navigation */}
            <div className="flex w-full items-center justify-between gap-2 text-xs font-semibold text-[#FCF1E5]">
              <button
                type="button"
                disabled={activeIndex <= 0}
                onClick={() => setActiveIndex((prev) => (prev !== null && prev > 0 ? prev - 1 : prev))}
                className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 transition-colors hover:bg-white/20 disabled:opacity-35"
              >
                <ChevronRight className="h-4 w-4" />
                <span>المقطع السابق</span>
              </button>
              <span className="shrink-0 px-2 text-[#C8AA76] tabular-nums">
                {activeIndex + 1} / {filteredShorts.length}
              </span>
              <button
                type="button"
                disabled={activeIndex >= filteredShorts.length - 1}
                onClick={() =>
                  setActiveIndex((prev) =>
                    prev !== null && prev < filteredShorts.length - 1 ? prev + 1 : prev,
                  )
                }
                className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 transition-colors hover:bg-white/20 disabled:opacity-35"
              >
                <span>المقطع التالي</span>
                <ChevronLeft className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>,
          document.body,
        )}
    </div>
  );
}

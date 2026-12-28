import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Clock,
  ExternalLink,
  Headphones,
  Moon,
  Play,
  RefreshCw,
  Search,
  Volume2,
  X,
} from 'lucide-react';
import {
  PAUSE_QURAN_EVENT,
  PAUSE_TAHAJJUD_EVENT,
  PAUSE_VIDEO_EVENT,
} from '../context/QuranAudioContext';
import { useSettings } from '../context/SettingsContext';
import { useSeoMeta } from '../hooks/useSeoMeta';
import { BrandLogo } from '../components/BrandLogo';
import { normalizeArabic } from '../lib/text';
import { trackTahajjudPlay } from '../services/analyticsService';

interface TahajjudTrack {
  id: number;
  title: string;
  nightNumber: number | null;
  hijriYear: string | null;
  durationSeconds: number;
  createdAt: string;
  permalinkUrl: string;
  artworkUrl: string | null;
  playbackCount: number;
  likesCount: number;
}

interface TahajjudResponse {
  updatedAt: string;
  profileUrl: string;
  tracks: TahajjudTrack[];
}

type SortMode = 'newest' | 'night-asc' | 'night-desc' | 'longest';

const SOUNDCLOUD_PROFILE_URL = 'https://soundcloud.com/quranandsunnah_channel';
const TAHAJJUD_CACHE_KEY = 'sc_tahajjud_v1';
const AUTO_REFRESH_INTERVAL_MS = 10 * 60 * 1000;
const STALE_FOCUS_MS = 5 * 60 * 1000;

function readCachedTahajjud(): TahajjudResponse | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(TAHAJJUD_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as TahajjudResponse;
    if (!parsed || !Array.isArray(parsed.tracks)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeCachedTahajjud(data: TahajjudResponse): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(TAHAJJUD_CACHE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage restrictions
  }
}

function formatDuration(totalSec: number): string {
  if (!totalSec || totalSec <= 0) return '--:--';
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${m}:${String(s).padStart(2, '0')}`;
}

function buildSoundCloudEmbedUrl(permalinkUrl: string): string {
  const params = new URLSearchParams({
    url: permalinkUrl,
    color: '#C8AA76',
    auto_play: 'true',
    hide_related: 'true',
    show_comments: 'false',
    show_user: 'false',
    show_reposts: 'false',
    show_teaser: 'false',
    visual: 'false',
  });
  return `https://w.soundcloud.com/player/?${params.toString()}`;
}

export function TahajjudPage() {
  const { settings } = useSettings();
  const [tracks, setTracks] = useState<TahajjudTrack[]>(() => readCachedTahajjud()?.tracks ?? []);
  const [updatedAt, setUpdatedAt] = useState<string | null>(() => readCachedTahajjud()?.updatedAt ?? null);
  const [loading, setLoading] = useState(() => (readCachedTahajjud()?.tracks.length ?? 0) === 0);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refreshNotice, setRefreshNotice] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('night-desc');
  const [activeTrack, setActiveTrack] = useState<TahajjudTrack | null>(null);
  const lastLoadedAtRef = useRef(0);
  const hasTracksRef = useRef(tracks.length > 0);
  hasTracksRef.current = tracks.length > 0;

  useSeoMeta({
    title: `تلاوات التهجد — ${settings.siteName}`,
    description: `تسجيلات ليالي التهجد والقيام بصوت ${settings.sheikhName}، تُجلب تلقائيًا من الحساب الرسمي على SoundCloud.`,
    canonicalPath: '/tahajjud',
  });

  const loadTracks = useCallback(async (opts?: { forceRefresh?: boolean; silent?: boolean }) => {
    const forceRefresh = Boolean(opts?.forceRefresh);
    const silent = Boolean(opts?.silent);
    if (forceRefresh) {
      setRefreshing(true);
      setRefreshNotice(null);
    } else if (!silent && !hasTracksRef.current) {
      setLoading(true);
    }
    if (!silent) setError(null);

    try {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 16000);
      try {
        const res = await fetch(`/api/soundcloud/tahajjud${forceRefresh ? '?refresh=1' : ''}`, {
          signal: controller.signal,
        });
        if (forceRefresh && res.headers.get('X-Refresh-Limited') === '1') {
          setRefreshNotice('تم عرض آخر تحديث محفوظ؛ يمكنك التحديث مجددًا بعد قليل.');
        }
        if (!res.ok) throw new Error('Failed to load tahajjud tracks');
        const data = (await res.json()) as TahajjudResponse;
        const safeTracks = Array.isArray(data.tracks) ? data.tracks : [];
        setTracks(safeTracks);
        setUpdatedAt(data.updatedAt ?? null);
        lastLoadedAtRef.current = Date.now();
        if (safeTracks.length > 0) {
          writeCachedTahajjud({
            updatedAt: data.updatedAt ?? new Date().toISOString(),
            profileUrl: data.profileUrl ?? SOUNDCLOUD_PROFILE_URL,
            tracks: safeTracks,
          });
        }
      } finally {
        window.clearTimeout(timer);
      }
    } catch {
      if (!silent && !hasTracksRef.current) {
        setError('تعذّر جلب تلاوات التهجد حاليًا. حاول مرة أخرى أو استمع إليها مباشرة عبر SoundCloud.');
      } else if (forceRefresh) {
        setRefreshNotice('تعذّر الاتصال بـ SoundCloud حاليًا؛ تم الإبقاء على آخر قائمة محفوظة.');
      }
    } finally {
      if (!silent) setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadTracks();
  }, [loadTracks]);

  // Automatic background refresh while tab is open or when user returns to it
  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadTracks({ silent: true });
      }
    }, AUTO_REFRESH_INTERVAL_MS);

    const onVisibility = () => {
      if (
        document.visibilityState === 'visible' &&
        Date.now() - lastLoadedAtRef.current > STALE_FOCUS_MS
      ) {
        void loadTracks({ silent: true });
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [loadTracks]);

  // Stop SoundCloud widget if Quran, YouTube, or Shorts starts playing
  useEffect(() => {
    const onPauseTahajjud = () => {
      setActiveTrack(null);
    };
    window.addEventListener(PAUSE_TAHAJJUD_EVENT, onPauseTahajjud);
    return () => window.removeEventListener(PAUSE_TAHAJJUD_EVENT, onPauseTahajjud);
  }, []);

  const playTrack = (track: TahajjudTrack) => {
    window.dispatchEvent(new Event(PAUSE_QURAN_EVENT));
    window.dispatchEvent(new Event(PAUSE_VIDEO_EVENT));
    trackTahajjudPlay({ id: track.id, title: track.title });
    setActiveTrack(track);
  };

  const filteredTracks = useMemo(() => {
    const q = normalizeArabic(query);
    const list = q
      ? tracks.filter(
          (t) =>
            normalizeArabic(t.title).includes(q) ||
            (t.nightNumber !== null && String(t.nightNumber).includes(q)) ||
            (t.hijriYear && t.hijriYear.includes(q)),
        )
      : [...tracks];

    if (sortMode === 'night-asc') {
      list.sort((a, b) => {
        const yDiff = Number(a.hijriYear ?? 9999) - Number(b.hijriYear ?? 9999);
        if (yDiff !== 0) return yDiff;
        return (a.nightNumber ?? 999) - (b.nightNumber ?? 999);
      });
    } else if (sortMode === 'night-desc') {
      list.sort((a, b) => {
        const yDiff = Number(b.hijriYear ?? 0) - Number(a.hijriYear ?? 0);
        if (yDiff !== 0) return yDiff;
        return (b.nightNumber ?? -1) - (a.nightNumber ?? -1);
      });
    } else if (sortMode === 'longest') {
      list.sort((a, b) => b.durationSeconds - a.durationSeconds);
    } else {
      list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    }
    return list;
  }, [tracks, query, sortMode]);

  const totalSeconds = useMemo(
    () => tracks.reduce((sum, t) => sum + t.durationSeconds, 0),
    [tracks],
  );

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
    <div className={activeTrack ? 'pb-40' : ''}>
      {/* Hero Banner */}
      <section className="hero-sanctuary border-b border-[#234334] text-[#FCF1E5]">
        <div className="hero-orb hero-orb-1" aria-hidden="true" />
        <div className="hero-orb hero-orb-2" aria-hidden="true" />
        <div className="relative mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
          <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#C8AA76]">
                <Moon className="h-3.5 w-3.5" />
                <span>SoundCloud · تسجيلات مباشرة</span>
              </p>
              <h1 className="mt-2 font-display text-3xl font-bold text-[#FCF1E5] sm:text-4xl lg:text-5xl">
                تلاوات التهجد
              </h1>
              <p className="mt-3 max-w-2xl text-sm leading-loose text-[#FCF1E5]/85 sm:text-base">
                تسجيلات ليالي التهجد والقيام بصوت {settings.sheikhName}، تُجلب مباشرة من الحساب الرسمي
                على SoundCloud لتتجدد تلقائيًا مع كل ليلة جديدة تُرفع.
              </p>
              {tracks.length > 0 && (
                <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#FCF1E5]/75">
                  <span className="tabular-nums">{tracks.length} تسجيلًا متاحًا</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    نحو {Math.max(1, Math.round(totalSeconds / 3600))} ساعة استماع
                  </span>
                  {formattedUpdatedAt && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>آخر مزامنة: {formattedUpdatedAt}</span>
                    </>
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => void loadTracks({ forceRefresh: true })}
                disabled={refreshing}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-[#FCF1E5]/25 bg-[#173024] px-4 text-sm font-semibold text-[#FCF1E5] transition-colors hover:border-[#C8AA76]/60 hover:bg-[#1E3C2E] disabled:opacity-60"
              >
                <RefreshCw className={`h-4 w-4 text-[#C8AA76] ${refreshing ? 'animate-spin' : ''}`} />
                <span>{refreshing ? 'جارٍ التحديث...' : 'تحديث القائمة'}</span>
              </button>

              <a
                href={SOUNDCLOUD_PROFILE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#FCF1E5] px-4 text-sm font-bold text-[#11241B] transition-colors hover:bg-[#F2E3D1]"
              >
                <ExternalLink className="h-4 w-4" />
                <span>حساب SoundCloud</span>
              </a>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        {/* Controls */}
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-md">
            <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7670]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ابحث برقم الليلة أو عنوان التلاوة..."
              className="h-11 w-full rounded-xl border border-[#D4CCC0] bg-white pr-10 pl-4 text-sm text-[#11241B] placeholder:text-[#8A928D] focus:border-[#355442] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'night-desc', label: 'الأحدث (الليالي)' },
                { id: 'night-asc', label: 'من ليلة 1' },
                { id: 'longest', label: 'الأطول مدة' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSortMode(opt.id)}
                className={`h-9 rounded-lg border px-3 text-xs font-bold transition-colors ${
                  sortMode === opt.id
                    ? 'border-[#11241B] bg-[#11241B] text-[#FCF1E5]'
                    : 'border-[#D4CCC0] bg-white text-[#526058] hover:border-[#355442] hover:text-[#11241B]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {refreshNotice && (
          <p className="mb-4 rounded-xl border border-[#C8AA76]/40 bg-[#FCF1E5] px-4 py-2.5 text-xs font-medium text-[#11241B]">
            {refreshNotice}
          </p>
        )}

        {error && (
          <div className="rounded-2xl border border-[#E5E0D6] bg-white p-8 text-center">
            <p className="text-sm font-medium text-[#526058]">{error}</p>
            <div className="mt-4 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => void loadTracks({ forceRefresh: true })}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#11241B] px-5 text-sm font-semibold text-[#FCF1E5]"
              >
                <RefreshCw className="h-4 w-4" />
                إعادة المحاولة
              </button>
              <a
                href={SOUNDCLOUD_PROFILE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#D4CCC0] px-5 text-sm font-semibold text-[#11241B]"
              >
                <ExternalLink className="h-4 w-4" />
                فتح SoundCloud
              </a>
            </div>
          </div>
        )}

        {loading && !error && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="h-32 animate-pulse rounded-2xl border border-[#E5E0D6] bg-[#EAE5DC]"
              />
            ))}
          </div>
        )}

        {!loading && !error && filteredTracks.length === 0 && (
          <div className="rounded-2xl border border-[#E5E0D6] bg-white p-10 text-center">
            <p className="font-display text-lg font-bold text-[#11241B]">
              لا توجد تسجيلات مطابقة للبحث
            </p>
            <p className="mt-1 text-sm text-[#526058]">
              جرّب رقم ليلة آخر أو امسح البحث لعرض جميع تسجيلات التهجد.
            </p>
          </div>
        )}

        {!loading && !error && filteredTracks.length > 0 && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredTracks.map((track) => {
              const isActive = activeTrack?.id === track.id;
              return (
                <article
                  key={track.id}
                  className={`group flex flex-col justify-between overflow-hidden rounded-2xl border transition-all duration-200 ${
                    isActive
                      ? 'border-[#C8AA76] bg-[#11241B] text-[#FCF1E5] shadow-lg'
                      : 'border-[#E5E0D6] bg-white text-[#11241B] hover:border-[#355442]/50 hover:shadow-md'
                  }`}
                >
                  <div className="flex items-start gap-3.5 p-4">
                    {/* Artwork */}
                    <button
                      type="button"
                      onClick={() => playTrack(track)}
                      aria-label={`تشغيل ${track.title}`}
                      className="relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#C8AA76]/35 bg-gradient-to-br from-[#1B3A2C] to-[#0B1711]"
                    >
                      {track.artworkUrl ? (
                        <img
                          src={track.artworkUrl}
                          alt={track.title}
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <BrandLogo onDark className="w-12" alt={track.title} />
                      )}
                      <span
                        className={`absolute inset-0 flex items-center justify-center transition-opacity ${
                          isActive
                            ? 'bg-[#11241B]/65 opacity-100'
                            : 'bg-[#11241B]/45 opacity-0 group-hover:opacity-100'
                        }`}
                      >
                        {isActive ? (
                          <Volume2 className="h-6 w-6 text-[#C8AA76]" />
                        ) : (
                          <Play className="h-6 w-6 -translate-x-0.5 fill-current text-[#FCF1E5]" />
                        )}
                      </span>
                    </button>

                    <div className="min-w-0 flex-1">
                      {track.nightNumber !== null && (
                        <p
                          className={`text-[11px] font-bold ${
                            isActive ? 'text-[#C8AA76]' : 'text-[#355442]'
                          }`}
                        >
                          ليلة {track.nightNumber}
                          {track.hijriYear ? ` · رمضان ${track.hijriYear} هـ` : ''}
                        </p>
                      )}
                      <h2 className="mt-1 line-clamp-2 font-display text-base font-bold leading-snug">
                        {track.title}
                      </h2>
                      <div
                        className={`mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs ${
                          isActive ? 'text-[#FCF1E5]/75' : 'text-[#526058]'
                        }`}
                      >
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Clock className="h-3.5 w-3.5" />
                          {formatDuration(track.durationSeconds)}
                        </span>
                        {track.playbackCount > 0 && (
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Headphones className="h-3.5 w-3.5" />
                            {track.playbackCount.toLocaleString('ar-EG')}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div
                    className={`flex items-center gap-2 border-t px-4 py-3 ${
                      isActive ? 'border-[#234334]' : 'border-[#E5E0D6]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => playTrack(track)}
                      className={`inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold transition-colors ${
                        isActive
                          ? 'bg-[#C8AA76] text-[#11241B]'
                          : 'bg-[#11241B] text-[#FCF1E5] hover:bg-[#1B3A2C]'
                      }`}
                    >
                      {isActive ? (
                        <>
                          <Volume2 className="h-3.5 w-3.5" />
                          <span>يعمل الآن</span>
                        </>
                      ) : (
                        <>
                          <Play className="h-3.5 w-3.5 fill-current" />
                          <span>استماع</span>
                        </>
                      )}
                    </button>

                    <a
                      href={track.permalinkUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="فتح على SoundCloud"
                      aria-label={`فتح ${track.title} على SoundCloud`}
                      className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-colors ${
                        isActive
                          ? 'border-[#FCF1E5]/25 text-[#FCF1E5] hover:bg-[#1B3A2C]'
                          : 'border-[#D4CCC0] text-[#526058] hover:border-[#355442] hover:text-[#11241B]'
                      }`}
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Docked SoundCloud Official Player */}
      {activeTrack && (
        <aside
          aria-label="مشغل تلاوة التهجد"
          className="fixed inset-x-3 bottom-[calc(68px+env(safe-area-inset-bottom))] z-40 mx-auto max-w-3xl overflow-hidden rounded-2xl border border-[#C8AA76]/45 bg-[#11241B] shadow-2xl md:inset-x-6 md:bottom-5"
        >
          <div className="flex items-center justify-between gap-2 border-b border-[#234334] px-4 py-2 text-[#FCF1E5]">
            <div className="flex min-w-0 items-center gap-2">
              <Moon className="h-4 w-4 shrink-0 text-[#C8AA76]" />
              <p className="truncate font-display text-sm font-bold">{activeTrack.title}</p>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <a
                href={activeTrack.permalinkUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-7 w-7 items-center justify-center rounded-full text-[#FCF1E5]/80 hover:bg-[#1B3A2C] hover:text-[#FCF1E5]"
                aria-label="فتح على SoundCloud"
                title="فتح على SoundCloud"
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
              <button
                type="button"
                onClick={() => setActiveTrack(null)}
                className="flex h-7 w-7 items-center justify-center rounded-full text-[#FCF1E5]/80 hover:bg-[#935649]/40 hover:text-[#FCF1E5]"
                aria-label="إغلاق المشغل"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
          <div className="bg-[#0F2018]">
            <iframe
              key={activeTrack.id}
              title={activeTrack.title}
              width="100%"
              height="120"
              scrolling="no"
              frameBorder="no"
              allow="autoplay"
              src={buildSoundCloudEmbedUrl(activeTrack.permalinkUrl)}
            />
          </div>
        </aside>
      )}
    </div>
  );
}

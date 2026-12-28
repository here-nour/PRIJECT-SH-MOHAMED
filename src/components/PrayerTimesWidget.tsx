import { Fragment, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { Clock, MapPin, Navigation, RefreshCw, X } from 'lucide-react';
import { hasReminderModal } from '../data/reminderDetails';
import { getHijriDateInfo } from '../lib/hijri';
import { usePrayerTimes } from '../hooks/usePrayerTimes';
import { useReminderModal } from './ReminderModalContext';
import {
  FIVE_PRAYERS,
  PRAYER_CITIES,
  formatTimeArabic12h,
  getActiveReminders,
  getLastThirdOfNight,
  getNextPrayer,
  getNextPrayerCountdown,
  getSharaiMidnight,
  type PrayerLocationPref,
} from '../lib/prayerTimes';

/**
 * Compact, unobtrusive header widget displaying the next prayer time.
 * On mobile (< sm) it opens a clean viewport-safe sheet via portal so it never clips
 * against the header edges; on desktop (sm+) it opens an anchored dropdown.
 */
export function PrayerTimesWidget() {
  const [open, setOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false,
  );
  const { location, data, loading, error, setError, now, updateLocation } = usePrayerTimes();
  const { openReminder } = useReminderModal();
  const [locating, setLocating] = useState(false);
  const [tickNow, setTickNow] = useState<Date>(() => new Date());
  const containerRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const hijri = getHijriDateInfo();

  // Live 1-second countdown tick only while the panel is open
  useEffect(() => {
    if (!open) return;
    setTickNow(new Date());
    const id = window.setInterval(() => setTickNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, [open]);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(max-width: 639px)');
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  // Close popover on outside click or Escape
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (containerRef.current?.contains(target)) return;
      if (panelRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const handleSelectCity = (cityId: string) => {
    const city = PRAYER_CITIES.find((c) => c.id === cityId);
    if (!city) return;
    updateLocation(city);
  };

  const handleUseMyLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setError('المتصفح لا يدعم تحديد الموقع.');
      return;
    }
    setLocating(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nextLoc: PrayerLocationPref = {
          id: 'gps',
          label: 'موقعي الحالي',
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          method: 5,
        };
        updateLocation(nextLoc);
        setLocating(false);
      },
      () => {
        setLocating(false);
        setError('لم يتم منح إذن الموقع — يمكنك اختيار مدينتك من القائمة.');
      },
      { timeout: 8000 },
    );
  };

  const nextPrayer = data ? getNextPrayer(data.timings, now) : null;
  const countdown = data && open ? getNextPrayerCountdown(data.timings, tickNow) : null;
  const sharaiMidnight = data ? getSharaiMidnight(data.timings) : null;
  const lastThirdOfNight = data ? getLastThirdOfNight(data.timings) : null;
  const activeReminders = data ? getActiveReminders(data.timings, now) : [];

  const panelBody = (
    <>
      <div className="flex items-start justify-between border-b border-[#234334] bg-[#11241B] px-4 py-3.5 text-[#FCF1E5]">
        <div className="min-w-0">
          <p className="text-xs font-bold text-[#C8AA76]">مواقيت الصلاة</p>
          <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-[#FCF1E5]/85">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#C8AA76]" />
            <span className="truncate">{location.label}</span>
          </p>
          {hijri && <p className="mt-1 text-[11px] text-[#FCF1E5]/65">{hijri.formattedAr}</p>}
        </div>
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="إغلاق مواقيت الصلاة"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#FCF1E5]/75 transition-colors hover:bg-[#173024] hover:text-[#FCF1E5] active:scale-95"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="overflow-y-auto p-4">
        {error && (
          <p className="mb-3 rounded-lg border border-[#935649]/30 bg-[#935649]/10 px-3 py-2 text-[11px] text-[#7B4539]">
            {error}
          </p>
        )}

        {countdown && (
          <div className="mb-3 flex items-center justify-between gap-2 rounded-xl border border-[#355442]/25 bg-[#355442]/10 px-3.5 py-2.5">
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-[#526058]">
                المتبقي لصلاة <span className="font-bold text-[#11241B]">{countdown.label}</span>
              </p>
              <p className="mt-0.5 text-[11px] text-[#717D76] tabular-nums">
                {formatTimeArabic12h(countdown.time)}
              </p>
            </div>
            <span
              dir="ltr"
              className="rounded-lg bg-[#11241B] px-2.5 py-1.5 font-mono text-sm font-bold tracking-wider text-[#C8AA76] tabular-nums"
            >
              {countdown.formatted}
            </span>
          </div>
        )}

        {activeReminders.length > 0 && (
          <div className="mb-3 space-y-1.5 rounded-xl border border-[#C8AA76]/40 bg-[#C8AA76]/12 px-3 py-2.5">
            <p className="text-[11px] font-bold text-[#7A5B21]">تذكيرات الآن</p>
            {activeReminders.map((r) => {
              if (hasReminderModal(r.id)) {
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      openReminder(r.id);
                    }}
                    className="block w-full text-right text-xs text-[#11241B] hover:opacity-80"
                  >
                    <span className="font-semibold underline decoration-[#C8AA76]/70 underline-offset-4">
                      {r.title}
                    </span>
                    {r.untilLabel && (
                      <span className="mr-1.5 text-[11px] text-[#526058] tabular-nums">
                        — {r.untilLabel}
                      </span>
                    )}
                  </button>
                );
              }
              return r.href ? (
                <Link
                  key={r.id}
                  to={r.href}
                  onClick={() => setOpen(false)}
                  className="block text-xs text-[#11241B] hover:opacity-80"
                >
                  <span className="font-semibold underline decoration-[#C8AA76]/70 underline-offset-4">
                    {r.title}
                  </span>
                  {r.untilLabel && (
                    <span className="mr-1.5 text-[11px] text-[#526058] tabular-nums">
                      — {r.untilLabel}
                    </span>
                  )}
                </Link>
              ) : (
                <div key={r.id} className="text-xs text-[#11241B]">
                  <span className="font-semibold">{r.title}</span>
                  {r.untilLabel && (
                    <span className="mr-1.5 text-[11px] text-[#526058] tabular-nums">
                      — {r.untilLabel}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {loading && !data ? (
          <div className="space-y-2 py-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-9 animate-pulse rounded-lg bg-[#F2EFE9]" />
            ))}
          </div>
        ) : data ? (
          <ul className="divide-y divide-[#E5E0D6] text-sm">
            {FIVE_PRAYERS.map((p) => {
              const isNext = nextPrayer?.key === p.key;
              return (
                <Fragment key={p.key}>
                  <li
                    className={`flex items-center justify-between px-2.5 py-2.5 ${
                      isNext
                        ? 'rounded-lg bg-[#355442]/10 font-bold text-[#11241B]'
                        : 'text-[#37413C]'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      {isNext && (
                        <span className="h-1.5 w-1.5 rounded-full bg-[#C8AA76]" aria-hidden="true" />
                      )}
                      <span>{p.label}</span>
                      {isNext && (
                        <span className="text-[10px] font-semibold text-[#587863]">القادمة</span>
                      )}
                    </span>
                    <span className="tabular-nums text-xs font-semibold">
                      {formatTimeArabic12h(data.timings[p.key])}
                    </span>
                  </li>
                  {p.key === 'Fajr' && (
                    <li className="flex items-center justify-between px-2.5 py-2 text-xs text-[#717D76]">
                      <span>الشروق</span>
                      <span className="tabular-nums">{formatTimeArabic12h(data.timings.Sunrise)}</span>
                    </li>
                  )}
                </Fragment>
              );
            })}
            {sharaiMidnight && (
              <li className="flex items-center justify-between px-2.5 py-2 text-xs text-[#717D76]">
                <span>منتصف الليل</span>
                <span className="tabular-nums">{formatTimeArabic12h(sharaiMidnight)}</span>
              </li>
            )}
            {lastThirdOfNight && (
              <li className="flex items-center justify-between px-2.5 py-2 text-xs text-[#717D76]">
                <span>الثلث الأخير من الليل</span>
                <span className="tabular-nums">{formatTimeArabic12h(lastThirdOfNight)}</span>
              </li>
            )}
          </ul>
        ) : null}

        <div className="mt-4 space-y-2.5 border-t border-[#E5E0D6] pt-3">
          <label htmlFor="prayer-city-select" className="sr-only">
            اختر المدينة
          </label>
          <select
            id="prayer-city-select"
            value={PRAYER_CITIES.some((c) => c.id === location.id) ? location.id : ''}
            onChange={(e) => handleSelectCity(e.target.value)}
            className="h-10 w-full rounded-lg border border-[#D4CCC0] bg-[#FAF8F4] px-3 text-xs text-[#11241B] focus:border-[#355442] focus:outline-none sm:h-9"
          >
            {location.id === 'gps' && <option value="">{location.label}</option>}
            {PRAYER_CITIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleUseMyLocation}
            disabled={locating}
            className="flex h-10 w-full items-center justify-center gap-1.5 rounded-lg border border-[#D4CCC0] bg-white text-xs font-semibold text-[#11241B] transition-colors hover:border-[#355442] active:scale-[0.99] disabled:opacity-50 sm:h-9"
          >
            {locating ? (
              <RefreshCw className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Navigation className="h-3.5 w-3.5 text-[#355442]" />
            )}
            <span>{locating ? 'جارٍ تحديد الموقع...' : 'استخدام موقعي الحالي'}</span>
          </button>
        </div>
      </div>
    </>
  );

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label="مواقيت الصلاة"
        title="مواقيت الصلاة"
        className={`flex h-9 w-9 items-center justify-center gap-1.5 rounded-lg border text-xs font-semibold transition-all duration-200 active:scale-95 sm:h-10 sm:w-10 xl:w-auto xl:px-2.5 ${
          open
            ? 'border-[#355442] bg-[#11241B] text-[#FCF1E5]'
            : 'border-[#D4CCC0] bg-white text-[#11241B] hover:border-[#355442]'
        }`}
      >
        <Clock className={`h-4 w-4 shrink-0 ${open ? 'text-[#C8AA76]' : 'text-[#355442]'}`} />
        {nextPrayer ? (
          <span className="hidden items-center gap-1 whitespace-nowrap xl:inline-flex">
            <span>{nextPrayer.label}</span>
            <span className="tabular-nums text-[11px] opacity-80">
              {formatTimeArabic12h(nextPrayer.time)}
            </span>
          </span>
        ) : (
          <span className="hidden whitespace-nowrap xl:inline">الصلاة</span>
        )}
      </button>

      {open &&
        isMobile &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 z-[70] flex items-end justify-center p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:hidden">
            <button
              type="button"
              aria-label="إغلاق مواقيت الصلاة"
              onClick={() => setOpen(false)}
              className="backdrop-enter absolute inset-0 touch-none bg-[#0C1A13]/50 backdrop-blur-[2px]"
            />
            <div
              ref={panelRef}
              role="dialog"
              aria-modal="true"
              aria-label="لوحة مواقيت الصلاة"
              className="drawer-enter relative flex max-h-[85dvh] w-full max-w-sm flex-col overflow-hidden overscroll-contain rounded-2xl border border-[#E5E0D6] bg-white shadow-2xl"
            >
              {panelBody}
            </div>
          </div>,
          document.body,
        )}

      {open && !isMobile && (
        <div
          ref={panelRef}
          role="dialog"
          aria-label="لوحة مواقيت الصلاة"
          className="drawer-enter absolute left-0 top-12 z-50 flex max-h-[80dvh] w-[320px] max-w-[calc(100vw-1.5rem)] flex-col overflow-hidden rounded-2xl border border-[#E5E0D6] bg-white shadow-2xl"
        >
          {panelBody}
        </div>
      )}
    </div>
  );
}

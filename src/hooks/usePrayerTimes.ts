import { useEffect, useState } from 'react';
import {
  PRAYER_LOCATION_EVENT,
  fetchPrayerTimes,
  loadSavedPrayerLocation,
  readCachedPrayerTimes,
  savePrayerLocation,
  type PrayerLocationPref,
  type PrayerTimesResult,
} from '../lib/prayerTimes';

/**
 * Shared hook keeping prayer location, cached AlAdhan timings, and the current minute
 * synchronized across the header widget and daily reminders bar.
 */
export function usePrayerTimes() {
  const [location, setLocation] = useState<PrayerLocationPref>(() => loadSavedPrayerLocation());
  const [data, setData] = useState<PrayerTimesResult | null>(() =>
    readCachedPrayerTimes(loadSavedPrayerLocation()),
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState<Date>(() => new Date());

  // Sync location across components in the same tab
  useEffect(() => {
    const onLocationChange = (e: Event) => {
      const next = (e as CustomEvent<PrayerLocationPref>).detail;
      if (next && typeof next.lat === 'number' && typeof next.lng === 'number') {
        setLocation(next);
        setData(readCachedPrayerTimes(next));
      } else {
        const saved = loadSavedPrayerLocation();
        setLocation(saved);
        setData(readCachedPrayerTimes(saved));
      }
    };
    window.addEventListener(PRAYER_LOCATION_EVENT, onLocationChange);
    return () => window.removeEventListener(PRAYER_LOCATION_EVENT, onLocationChange);
  }, []);

  const todayKey = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;

  // Re-fetch when location or calendar day changes (served from daily localStorage cache when valid)
  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetchPrayerTimes(location);
        if (!active) return;
        setData(res);
      } catch {
        if (!active) return;
        setError('تعذّر جلب المواقيت حاليًا.');
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [location, todayKey]);

  // Tick every minute so reminders & next prayer update automatically without reload
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const updateLocation = (next: PrayerLocationPref) => {
    savePrayerLocation(next);
    setLocation(next);
  };

  return {
    location,
    data,
    loading,
    error,
    setError,
    now,
    updateLocation,
  };
}

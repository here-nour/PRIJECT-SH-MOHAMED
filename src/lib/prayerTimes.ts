/**
 * Prayer times client backed by the public AlAdhan API (https://api.aladhan.com).
 *
 * Why AlAdhan API:
 * - Free, public, requires no API key or user account.
 * - Supports the Egyptian General Authority of Survey (method 5), Umm al-Qura (method 4),
 *   and other standard authorities directly.
 * - Cached per city & date in localStorage so repeat views load instantly with minimal network calls.
 */
import { getHijriDateInfo } from './hijri';

export interface PrayerCity {
  id: string;
  label: string;
  lat: number;
  lng: number;
  method: number;
}

export const PRAYER_CITIES: PrayerCity[] = [
  { id: 'cairo', label: 'القاهرة، مصر', lat: 30.0444, lng: 31.2357, method: 5 },
  { id: 'alexandria', label: 'الإسكندرية، مصر', lat: 31.2001, lng: 29.9187, method: 5 },
  { id: 'giza', label: 'الجيزة، مصر', lat: 30.0131, lng: 31.2089, method: 5 },
  { id: 'mansoura', label: 'المنصورة، مصر', lat: 31.0409, lng: 31.3785, method: 5 },
  { id: 'tanta', label: 'طنطا، مصر', lat: 30.7865, lng: 31.0004, method: 5 },
  { id: 'makkah', label: 'مكة المكرمة', lat: 21.3891, lng: 39.8579, method: 4 },
  { id: 'madinah', label: 'المدينة المنورة', lat: 24.5247, lng: 39.5692, method: 4 },
  { id: 'riyadh', label: 'الرياض', lat: 24.7136, lng: 46.6753, method: 4 },
  { id: 'jeddah', label: 'جدة', lat: 21.4858, lng: 39.1925, method: 4 },
  { id: 'dubai', label: 'دبي', lat: 25.2048, lng: 55.2708, method: 16 },
  { id: 'amman', label: 'عمّان', lat: 31.9454, lng: 35.9284, method: 23 },
  { id: 'istanbul', label: 'إسطنبول', lat: 41.0082, lng: 28.9784, method: 13 },
  { id: 'london', label: 'لندن', lat: 51.5072, lng: -0.1276, method: 3 },
];

export const DEFAULT_PRAYER_CITY =
  PRAYER_CITIES.find((c) => c.id === 'mansoura') ?? PRAYER_CITIES[0]; // Mansoura, Egypt

export interface PrayerTimings {
  Fajr: string;
  Sunrise: string;
  Dhuhr: string;
  Asr: string;
  Maghrib: string;
  Isha: string;
}

export interface PrayerLocationPref {
  id: string;
  label: string;
  lat: number;
  lng: number;
  method: number;
}

export interface PrayerTimesResult {
  dateKey: string;
  location: PrayerLocationPref;
  timings: PrayerTimings;
}

const PREF_KEY = 'mohamedgazia-prayer-location';
const CACHE_KEY = 'mohamedgazia-prayer-cache';

function getTodayParts(date: Date = new Date()) {
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = String(date.getFullYear());
  return { apiDate: `${dd}-${mm}-${yyyy}`, dateKey: `${yyyy}-${mm}-${dd}` };
}

function cleanTime(value: string): string {
  const m = String(value ?? '').match(/(\d{1,2}):(\d{2})/);
  if (!m) return '--:--';
  return `${m[1].padStart(2, '0')}:${m[2]}`;
}

export function formatTimeArabic12h(hhmm: string): string {
  const m = hhmm.match(/^(\d{2}):(\d{2})$/);
  if (!m) return hhmm;
  const h24 = parseInt(m[1], 10);
  const mins = m[2];
  const period = h24 >= 12 ? 'م' : 'ص';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${mins} ${period}`;
}

export function loadSavedPrayerLocation(): PrayerLocationPref {
  try {
    const raw = localStorage.getItem(PREF_KEY);
    if (!raw) return DEFAULT_PRAYER_CITY;
    const parsed = JSON.parse(raw) as Partial<PrayerLocationPref>;
    if (
      typeof parsed.lat === 'number' &&
      typeof parsed.lng === 'number' &&
      typeof parsed.label === 'string' &&
      typeof parsed.method === 'number'
    ) {
      return {
        id: typeof parsed.id === 'string' ? parsed.id : 'custom',
        label: parsed.label,
        lat: parsed.lat,
        lng: parsed.lng,
        method: parsed.method,
      };
    }
  } catch {
    // localStorage unavailable or corrupted
  }
  return DEFAULT_PRAYER_CITY;
}

export const PRAYER_LOCATION_EVENT = 'mohamedgazia:prayer-location-changed';

export function savePrayerLocation(loc: PrayerLocationPref): void {
  try {
    localStorage.setItem(PREF_KEY, JSON.stringify(loc));
  } catch {
    // ignore storage errors
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(PRAYER_LOCATION_EVENT, { detail: loc }));
  }
}

export function readCachedPrayerTimes(loc: PrayerLocationPref): PrayerTimesResult | null {
  try {
    const { dateKey } = getTodayParts();
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PrayerTimesResult;
    if (
      parsed.dateKey === dateKey &&
      Math.abs(parsed.location.lat - loc.lat) < 0.05 &&
      Math.abs(parsed.location.lng - loc.lng) < 0.05 &&
      parsed.location.method === loc.method &&
      parsed.timings?.Fajr
    ) {
      return parsed;
    }
  } catch {
    // ignore
  }
  return null;
}

export async function fetchPrayerTimes(loc: PrayerLocationPref): Promise<PrayerTimesResult> {
  const cached = readCachedPrayerTimes(loc);
  if (cached) return cached;

  const { apiDate, dateKey } = getTodayParts();
  const url = `https://api.aladhan.com/v1/timings/${apiDate}?latitude=${encodeURIComponent(
    loc.lat.toFixed(4),
  )}&longitude=${encodeURIComponent(loc.lng.toFixed(4))}&method=${encodeURIComponent(
    String(loc.method),
  )}`;

  const res = await fetch(url);
  if (!res.ok) {
    throw new Error('Prayer times API error');
  }
  const json = (await res.json()) as {
    data?: { timings?: Record<string, string> };
  };
  const t = json.data?.timings;
  if (!t || !t.Fajr) {
    throw new Error('Invalid prayer times payload');
  }

  const result: PrayerTimesResult = {
    dateKey,
    location: loc,
    timings: {
      Fajr: cleanTime(t.Fajr),
      Sunrise: cleanTime(t.Sunrise),
      Dhuhr: cleanTime(t.Dhuhr),
      Asr: cleanTime(t.Asr),
      Maghrib: cleanTime(t.Maghrib),
      Isha: cleanTime(t.Isha),
    },
  };

  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(result));
  } catch {
    // ignore
  }

  return result;
}

export const FIVE_PRAYERS: { key: keyof PrayerTimings; label: string }[] = [
  { key: 'Fajr', label: 'الفجر' },
  { key: 'Dhuhr', label: 'الظهر' },
  { key: 'Asr', label: 'العصر' },
  { key: 'Maghrib', label: 'المغرب' },
  { key: 'Isha', label: 'العشاء' },
];

export function getNextPrayer(timings: PrayerTimings, now: Date = new Date()): {
  key: keyof PrayerTimings;
  label: string;
  time: string;
} {
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  for (const p of FIVE_PRAYERS) {
    const total = parseTimeToMinutes(timings[p.key]);
    if (total === null) continue;
    if (total > nowMinutes) {
      return { key: p.key, label: p.label, time: timings[p.key] };
    }
  }
  return { key: 'Fajr', label: 'الفجر', time: timings.Fajr };
}

export function getNextPrayerCountdown(
  timings: PrayerTimings,
  now: Date = new Date(),
): {
  key: keyof PrayerTimings;
  label: string;
  time: string;
  remainingSeconds: number;
  formatted: string;
} | null {
  const nowSeconds = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
  let target: { key: keyof PrayerTimings; label: string; time: string; seconds: number } | null =
    null;

  for (const p of FIVE_PRAYERS) {
    const mins = parseTimeToMinutes(timings[p.key]);
    if (mins === null) continue;
    const sec = mins * 60;
    if (sec > nowSeconds) {
      target = { key: p.key, label: p.label, time: timings[p.key], seconds: sec };
      break;
    }
  }

  if (!target) {
    const fajrMins = parseTimeToMinutes(timings.Fajr);
    if (fajrMins === null) return null;
    target = {
      key: 'Fajr',
      label: 'الفجر',
      time: timings.Fajr,
      seconds: fajrMins * 60 + 86400,
    };
  }

  const remainingSeconds = Math.max(0, target.seconds - nowSeconds);
  const h = String(Math.floor(remainingSeconds / 3600)).padStart(2, '0');
  const m = String(Math.floor((remainingSeconds % 3600) / 60)).padStart(2, '0');
  const s = String(remainingSeconds % 60).padStart(2, '0');

  return {
    key: target.key,
    label: target.label,
    time: target.time,
    remainingSeconds,
    formatted: `${h}:${m}:${s}`,
  };
}

export function parseTimeToMinutes(hhmm: string): number | null {
  const m = hhmm.match(/^(\d{2}):(\d{2})$/);
  if (!m) return null;
  return parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
}

function minutesToHHMM(totalMinutes: number): string {
  const normalized = ((Math.floor(totalMinutes) % 1440) + 1440) % 1440;
  const h = String(Math.floor(normalized / 60)).padStart(2, '0');
  const m = String(normalized % 60).padStart(2, '0');
  return `${h}:${m}`;
}

function isMinuteInWindow(now: number, start: number, end: number): boolean {
  const s = ((start % 1440) + 1440) % 1440;
  const e = ((end % 1440) + 1440) % 1440;
  if (s <= e) return now >= s && now < e;
  return now >= s || now < e;
}

/**
 * Islamic midnight: the exact midpoint between Maghrib and Fajr.
 * Returns HH:MM (24h) or null if timings cannot be parsed.
 */
export function getSharaiMidnight(timings: PrayerTimings): string | null {
  const maghrib = parseTimeToMinutes(timings.Maghrib);
  const fajr = parseTimeToMinutes(timings.Fajr);
  if (maghrib === null || fajr === null) return null;
  const nightDuration = (1440 - maghrib) + fajr;
  return minutesToHHMM(maghrib + Math.floor(nightDuration / 2));
}

/**
 * Last third of the night: Maghrib + 2/3 of the night duration (Maghrib to Fajr).
 * Returns HH:MM (24h) or null if timings cannot be parsed.
 */
export function getLastThirdOfNight(timings: PrayerTimings): string | null {
  const maghrib = parseTimeToMinutes(timings.Maghrib);
  const fajr = parseTimeToMinutes(timings.Fajr);
  if (maghrib === null || fajr === null) return null;
  const nightDuration = (1440 - maghrib) + fajr;
  return minutesToHHMM(maghrib + Math.floor((nightDuration * 2) / 3));
}

export type DailyReminderId =
  | 'fasting-mon'
  | 'fasting-thu'
  | 'fasting-white-days'
  | 'fasting-arafah'
  | 'arafah-day'
  | 'fasting-tasua'
  | 'fasting-ashura'
  | 'eid'
  | 'friday-sunnah'
  | 'friday-ghusl'
  | 'friday-hour'
  | 'kahf'
  | 'morning-adhkar'
  | 'duha'
  | 'evening-adhkar'
  | 'qiyam';

export interface DailyReminder {
  id: DailyReminderId;
  title: string;
  note: string;
  untilLabel?: string;
  href?: string;
}

function isVoluntaryFastForbiddenOrRamadan(month: number, day: number): boolean {
  if (month === 9) return true; // Ramadan (obligatory fast already)
  if (month === 10 && day === 1) return true; // Eid al-Fitr
  if (month === 12 && day >= 10 && day <= 13) return true; // Eid al-Adha & Tashreeq
  return false;
}

/**
 * Evaluates all active daily, weekly, and Hijri-calendar worship reminders
 * based on current local time and the selected city's prayer timings.
 */
export function getActiveReminders(
  timings: PrayerTimings,
  now: Date = new Date(),
): DailyReminder[] {
  const fajr = parseTimeToMinutes(timings.Fajr);
  const sunrise = parseTimeToMinutes(timings.Sunrise);
  const dhuhr = parseTimeToMinutes(timings.Dhuhr);
  const asr = parseTimeToMinutes(timings.Asr);
  const maghrib = parseTimeToMinutes(timings.Maghrib);
  const isha = parseTimeToMinutes(timings.Isha);
  const midnightHHMM = getSharaiMidnight(timings);
  const midnight = midnightHHMM ? parseTimeToMinutes(midnightHHMM) : null;

  if (
    fajr === null ||
    sunrise === null ||
    dhuhr === null ||
    asr === null ||
    maghrib === null ||
    isha === null ||
    midnight === null ||
    !midnightHHMM
  ) {
    return [];
  }

  const nowMin = now.getHours() * 60 + now.getMinutes();
  const day = now.getDay(); // 0=Sun, 1=Mon, 2=Tue, 3=Wed, 4=Thu, 5=Fri, 6=Sat
  const dhuhrMinus15 = dhuhr - 15;
  const sunrisePlus15 = sunrise + 15;

  const todayHijri = getHijriDateInfo(now);
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 12, 0, 0);
  const tomorrowHijri = getHijriDateInfo(tomorrow);

  const list: DailyReminder[] = [];

  // Special Hijri fasting reminders (evaluated before generic ones)
  const addFastingForDay = (
    hijri: { month: number; day: number; monthNameAr: string } | null,
    isTomorrow: boolean,
  ): boolean => {
    if (!hijri) return false;
    const when = isTomorrow ? 'غدٍ' : 'اليوم';
    const until = isTomorrow
      ? `حتى فجر الغد (${formatTimeArabic12h(timings.Fajr)})`
      : `حتى الفجر (${formatTimeArabic12h(timings.Fajr)})`;
    const note = isTomorrow
      ? 'اغتنم السنة بالنية والسحور.'
      : 'لا تنسَ النية والسحور قبل أذان الفجر.';

    if (hijri.month === 12 && hijri.day === 9) {
      list.push({
        id: 'fasting-arafah',
        title: `تذكير بصيام يوم عرفة ${when}`,
        note: 'يكفّر السنة الماضية والباقية بإذن الله.',
        untilLabel: until,
      });
      return true;
    }
    if (hijri.month === 1 && hijri.day === 9) {
      list.push({
        id: 'fasting-tasua',
        title: `تذكير بصيام يوم تاسوعاء ${when} (9 محرم)`,
        note: 'استحب النبي ﷺ صيام التاسع مع العاشر.',
        untilLabel: until,
      });
      return true;
    }
    if (hijri.month === 1 && hijri.day === 10) {
      list.push({
        id: 'fasting-ashura',
        title: `تذكير بصيام يوم عاشوراء ${when} (10 محرم)`,
        note: 'يكفّر السنة التي قبله بإذن الله.',
        untilLabel: until,
      });
      return true;
    }
    if (
      !isVoluntaryFastForbiddenOrRamadan(hijri.month, hijri.day) &&
      (hijri.day === 13 || hijri.day === 14 || hijri.day === 15)
    ) {
      list.push({
        id: 'fasting-white-days',
        title: `تذكير بصيام ${when} (${hijri.day} ${hijri.monthNameAr} — الأيام البيض)`,
        note,
        untilLabel: until,
      });
      return true;
    }
    return false;
  };

  if (nowMin >= asr) {
    addFastingForDay(tomorrowHijri, true);
  } else if (nowMin < fajr) {
    addFastingForDay(todayHijri, false);
  }

  // Day of Arafah daytime remembrance (Fajr -> Maghrib on 9 Dhul-Hijjah)
  if (
    todayHijri?.month === 12 &&
    todayHijri.day === 9 &&
    nowMin >= fajr &&
    nowMin < maghrib
  ) {
    list.push({
      id: 'arafah-day',
      title: 'يوم عرفة',
      note: 'خير الدعاء دعاء يوم عرفة — أكثر من التهليل والذكر.',
      untilLabel: `حتى المغرب (${formatTimeArabic12h(timings.Maghrib)})`,
    });
  }

  // Weekly fasting reminders (Sun after Asr -> Mon Fajr, Wed after Asr -> Thu Fajr)
  // Skip when the target day is Ramadan, Eid, or Tashreeq
  const canFastTomorrow =
    !tomorrowHijri || !isVoluntaryFastForbiddenOrRamadan(tomorrowHijri.month, tomorrowHijri.day);
  const canFastToday =
    !todayHijri || !isVoluntaryFastForbiddenOrRamadan(todayHijri.month, todayHijri.day);

  if (day === 0 && nowMin >= asr && canFastTomorrow) {
    list.push({
      id: 'fasting-mon',
      title: 'تذكير بصيام غدٍ الاثنين',
      note: 'اغتنم سنة النبي ﷺ بالنية والسحور.',
      untilLabel: `حتى فجر الاثنين (${formatTimeArabic12h(timings.Fajr)})`,
    });
  } else if (day === 1 && nowMin < fajr && canFastToday) {
    list.push({
      id: 'fasting-mon',
      title: 'تذكير بصيام اليوم الاثنين',
      note: 'لا تنسَ النية والسحور قبل أذان الفجر.',
      untilLabel: `حتى الفجر (${formatTimeArabic12h(timings.Fajr)})`,
    });
  } else if (day === 3 && nowMin >= asr && canFastTomorrow) {
    list.push({
      id: 'fasting-thu',
      title: 'تذكير بصيام غدٍ الخميس',
      note: 'تُعرض الأعمال يومي الاثنين والخميس.',
      untilLabel: `حتى فجر الخميس (${formatTimeArabic12h(timings.Fajr)})`,
    });
  } else if (day === 4 && nowMin < fajr && canFastToday) {
    list.push({
      id: 'fasting-thu',
      title: 'تذكير بصيام اليوم الخميس',
      note: 'لا تنسَ النية والسحور قبل أذان الفجر.',
      untilLabel: `حتى الفجر (${formatTimeArabic12h(timings.Fajr)})`,
    });
  }

  // Eid reminders (Eid al-Fitr: 1 Shawwal, Eid al-Adha: 10 Dhul-Hijjah)
  if (todayHijri && ((todayHijri.month === 10 && todayHijri.day === 1) || (todayHijri.month === 12 && todayHijri.day === 10))) {
    const isFitr = todayHijri.month === 10;
    list.push({
      id: 'eid',
      title: isFitr ? 'عيد الفطر المبارك — سنن وآداب العيد' : 'عيد الأضحى المبارك — سنن وآداب العيد',
      note: 'تقبّل الله منا ومنكم صالح الأعمال — اضغط لسنن وآداب وأحكام العيد.',
    });
  }

  // Surah Al-Kahf: Thursday Maghrib -> Friday Maghrib
  if ((day === 4 && nowMin >= maghrib) || (day === 5 && nowMin < maghrib)) {
    list.push({
      id: 'kahf',
      title: 'سورة الكهف',
      note: 'نورٌ ما بين الجمعتين — اضغط لقراءتها من المصحف.',
      untilLabel: `حتى مغرب الجمعة (${formatTimeArabic12h(timings.Maghrib)})`,
    });
  }

  // Friday sunnahs & virtues: Friday (Fajr -> Maghrib)
  if (day === 5 && nowMin < maghrib) {
    list.push({
      id: 'friday-sunnah',
      title: 'سنن يوم الجمعة وفضائله',
      note: 'اغتنم الغسل والتبكير والصلاة على النبي ﷺ.',
      untilLabel: `حتى المغرب (${formatTimeArabic12h(timings.Maghrib)})`,
    });
  }

  // Friday Ghusl: starts at Fajr on Friday (does not suffice before Fajr)
  if (day === 5 && nowMin >= fajr && nowMin < maghrib) {
    list.push({
      id: 'friday-ghusl',
      title: 'غسل يوم الجمعة (وقته وحكمه وصفته)',
      note: 'يبدأ وقته من طلوع الفجر والأكمل عند الرواح للصلاة.',
      untilLabel: `يبدأ من الفجر (${formatTimeArabic12h(timings.Fajr)})`,
    });
  }

  // Friday answered hour of du'a: Friday Asr -> Maghrib
  if (day === 5 && nowMin >= asr && nowMin < maghrib) {
    list.push({
      id: 'friday-hour',
      title: 'ساعة الاستجابة يوم الجمعة',
      note: 'لا يوافقها عبد مسلم يسأل الله خيرًا إلا أعطاه إياه — أكثر من الدعاء.',
      untilLabel: `حتى المغرب (${formatTimeArabic12h(timings.Maghrib)})`,
    });
  }

  // Morning Adhkar: Fajr -> 15 min before Dhuhr
  if (nowMin >= fajr && nowMin < dhuhrMinus15) {
    list.push({
      id: 'morning-adhkar',
      title: 'أذكار الصباح',
      note: 'حصّن يومك بذكر الله وطمأنينة القلب.',
      untilLabel: `حتى ${formatTimeArabic12h(minutesToHHMM(dhuhrMinus15))}`,
      href: '/adhkar?tab=morning',
    });
  }

  // Duha prayer: Sunrise + 15 min -> 15 min before Dhuhr
  if (nowMin >= sunrisePlus15 && nowMin < dhuhrMinus15) {
    list.push({
      id: 'duha',
      title: 'صلاة الضحى',
      note: 'صلاة الأوابين — ركعتان صدقة عن كل سُلامى.',
      untilLabel: `حتى ${formatTimeArabic12h(minutesToHHMM(dhuhrMinus15))}`,
    });
  }

  // Evening Adhkar: Asr -> Shar'i midnight (midpoint between Maghrib and Fajr)
  if (isMinuteInWindow(nowMin, asr, midnight)) {
    list.push({
      id: 'evening-adhkar',
      title: 'أذكار المساء',
      note: 'أمسِ في حفظ الله ورعايته بذكره.',
      untilLabel: `حتى منتصف الليل (${formatTimeArabic12h(midnightHHMM)})`,
      href: '/adhkar?tab=evening',
    });
  }

  // Qiyam al-Layl: Isha -> Fajr (highlight the Last Third of the Night once entered)
  if (isMinuteInWindow(nowMin, isha, fajr)) {
    const lastThirdHHMM = getLastThirdOfNight(timings);
    const lastThirdMin = lastThirdHHMM ? parseTimeToMinutes(lastThirdHHMM) : null;
    const inLastThird = lastThirdMin !== null && isMinuteInWindow(nowMin, lastThirdMin, fajr);
    list.push(
      inLastThird
        ? {
            id: 'qiyam',
            title: 'الثلث الأخير من الليل — قيام الليل',
            note: 'وقت إجابة واستغفار بالأسحار — اغتنم ما بقي قبل الفجر.',
            untilLabel: `حتى الفجر (${formatTimeArabic12h(timings.Fajr)})`,
          }
        : {
            id: 'qiyam',
            title: 'قيام الليل',
            note: lastThirdHHMM
              ? `شرف المؤمن قيامه بالليل — يبدأ الثلث الأخير ${formatTimeArabic12h(lastThirdHHMM)}.`
              : 'شرف المؤمن قيامه بالليل ولو بركعات يسيرة.',
            untilLabel: `حتى الفجر (${formatTimeArabic12h(timings.Fajr)})`,
          },
    );
  }

  return list;
}

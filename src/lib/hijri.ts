export type IslamicSeasonKey = 'ramadan' | 'eid-fitr' | 'dhul-hijjah-10' | 'eid-adha';

export interface IslamicSeason {
  key: IslamicSeasonKey;
  label: string;
  subtitle: string;
}

export interface HijriDateInfo {
  year: number;
  month: number;
  day: number;
  monthNameAr: string;
  formattedAr: string;
  season: IslamicSeason | null;
}

const HIJRI_MONTHS_AR = [
  '',
  'محرم',
  'صفر',
  'ربيع الأول',
  'ربيع الآخر',
  'جمادى الأولى',
  'جمادى الآخرة',
  'رجب',
  'شعبان',
  'رمضان',
  'شوال',
  'ذو القعدة',
  'ذو الحجة',
] as const;

export const SEASONAL_SERIES_ID = 'ser-seasonal';

function parseHijriParts(date: Date): { year: number; month: number; day: number } | null {
  const locales = ['en-u-ca-islamic-umalqura', 'en-u-ca-islamic'];
  for (const locale of locales) {
    try {
      const formatter = new Intl.DateTimeFormat(locale, {
        year: 'numeric',
        month: 'numeric',
        day: 'numeric',
      });
      const parts = formatter.formatToParts(date);
      const day = Number(parts.find((p) => p.type === 'day')?.value);
      const month = Number(parts.find((p) => p.type === 'month')?.value);
      const year = Number(parts.find((p) => p.type === 'year')?.value);
      if (Number.isFinite(day) && Number.isFinite(month) && Number.isFinite(year) && month >= 1 && month <= 12) {
        return { year, month, day };
      }
    } catch {
      // Try fallback calendar identifier
    }
  }
  return null;
}

export function detectIslamicSeason(month: number, day: number): IslamicSeason | null {
  if (month === 9) {
    return {
      key: 'ramadan',
      label: 'رمضان المبارك',
      subtitle: 'مختارات موسمية منتقاة لشهر القرآن والرحمة والمغفرة',
    };
  }
  if (month === 10 && day >= 1 && day <= 3) {
    return {
      key: 'eid-fitr',
      label: 'عيد الفطر المبارك',
      subtitle: 'تقبّل الله منا ومنكم صالح الأعمال — مختارات العيد والمناسبات',
    };
  }
  if (month === 12 && day >= 1 && day <= 9) {
    return {
      key: 'dhul-hijjah-10',
      label: 'العشر الأوائل من ذي الحجة',
      subtitle: 'أفضل أيام الدنيا — دروس ومواعظ موسمية معينة على الطاعة',
    };
  }
  if (month === 12 && day >= 10 && day <= 13) {
    return {
      key: 'eid-adha',
      label: 'عيد الأضحى المبارك',
      subtitle: 'كل عام وأنتم بخير — مختارات الأضحى وأيام التشريق',
    };
  }
  return null;
}

export function getHijriDateInfo(date: Date = new Date()): HijriDateInfo | null {
  const parts = parseHijriParts(date);
  if (!parts) return null;
  const monthNameAr = HIJRI_MONTHS_AR[parts.month] ?? '';
  return {
    year: parts.year,
    month: parts.month,
    day: parts.day,
    monthNameAr,
    formattedAr: `${parts.day} ${monthNameAr} ${parts.year} هـ`,
    season: detectIslamicSeason(parts.month, parts.day),
  };
}

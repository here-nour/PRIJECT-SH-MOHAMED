import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { BookOpen, CheckCircle2, Shield } from 'lucide-react';
import { PRIMARY_ADMIN_EMAIL } from '../../config/admin';
import { useSettings } from '../../context/SettingsContext';
import { fetchPublicLibrary, saveSiteSettingsAdmin } from '../../services/contentService';
import {
  encodeLessonOfDayOverride,
  parseLessonOfDayOverride,
} from '../../lib/lessonOfTheDay';
import { normalizeArabic } from '../../lib/text';
import { BLUEPRINT_LIMITS, type SiteSettings, type VideoRecord } from '../../types/content';

export function AdminSettings() {
  const { settings, refreshSettings } = useSettings();
  const [form, setForm] = useState<SiteSettings>(settings);
  const [allVideos, setAllVideos] = useState<VideoRecord[]>([]);
  const [overrideVideoId, setOverrideVideoId] = useState('');
  const [overrideDate, setOverrideDate] = useState('');
  const [overrideFilter, setOverrideFilter] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setForm(settings);
    const parsed = parseLessonOfDayOverride(settings.featuredVideoId);
    setOverrideVideoId(parsed?.videoId ?? '');
    setOverrideDate(parsed?.date ?? '');
  }, [settings]);

  const [overrideLoadError, setOverrideLoadError] = useState(false);

  useEffect(() => {
    let active = true;
    fetchPublicLibrary()
      .then((lib) => {
        if (active) {
          setAllVideos(lib.videos);
          setOverrideLoadError(false);
        }
      })
      .catch(() => {
        if (active) setOverrideLoadError(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const filteredOverrideVideos = useMemo(() => {
    const q = normalizeArabic(overrideFilter);
    const list = q
      ? allVideos.filter((v) => normalizeArabic(v.title).includes(q))
      : allVideos;
    return list.slice(0, 80);
  }, [allVideos, overrideFilter]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);

    const socialFields: Array<readonly [keyof SiteSettings, string]> = [
      ['youtubeUrl', 'يوتيوب'],
      ['telegramUrl', 'تيليجرام'],
      ['whatsappUrl', 'واتساب'],
      ['facebookUrl', 'فيسبوك'],
      ['instagramUrl', 'إنستغرام'],
      ['tiktokUrl', 'تيك توك'],
    ];
    for (const [key, label] of socialFields) {
      const val = String(form[key] ?? '').trim();
      if (val && !/^https?:\/\/.+/i.test(val)) {
        setError(`رابط ${label} يجب أن يبدأ بـ https:// أو http://.`);
        return;
      }
    }

    setSaving(true);
    try {
      const nextSettings: SiteSettings = {
        ...form,
        featuredVideoId: encodeLessonOfDayOverride(overrideVideoId, overrideDate),
      };
      await saveSiteSettingsAdmin(nextSettings);
      await refreshSettings();
      setFeedback('تم حفظ إعدادات المنصة وتحديث الموقع العام بنجاح.');
    } catch {
      setError('تعذّر حفظ الإعدادات. يرجى التحقق من صحة الروابط والمحاولة مجددًا.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="animate-enter space-y-6">
      <div className="border-b border-[#E5E0D6] pb-6">
        <h1 className="font-display text-3xl font-bold text-[#11241B]">إعدادات المنصة</h1>
        <p className="mt-1 text-sm text-[#526058]">
          تحكم في النصوص التعريفية، اسم المنصة، السيرة المعتمدة (إن وُجدت)، وروابط الحسابات الرسمية.
        </p>
      </div>

      {feedback && (
        <div className="flex items-center gap-2 rounded-lg border border-[#355442]/30 bg-[#355442]/10 px-4 py-3 text-sm font-medium text-[#11241B]">
          <CheckCircle2 className="h-4 w-4 text-[#234334]" />
          <span>{feedback}</span>
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-[#935649]/40 bg-[#935649]/10 px-4 py-3 text-sm text-[#7B4539]">
          {error}
        </div>
      )}

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-8">
        {/* Platform Identity */}
        <section className="space-y-5 rounded-xl border border-[#E5E0D6] bg-white p-6">
          <h2 className="text-base font-bold text-[#11241B]">هوية المنصة والنصوص الرئيسية</h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="s-name" className="block text-sm font-semibold text-[#171C19]">
                اسم المنصة
              </label>
              <input
                id="s-name"
                type="text"
                required
                maxLength={BLUEPRINT_LIMITS.SITE_NAME_MAX}
                value={form.siteName}
                onChange={(e) => setForm((f) => ({ ...f, siteName: e.target.value }))}
                className="mt-1.5 h-11 w-full rounded-md border border-[#D4CCC0] px-3.5 text-sm focus:border-[#355442] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="s-sheikh" className="block text-sm font-semibold text-[#171C19]">
                اسم الشيخ الظاهر في الشريط العلوي
              </label>
              <input
                id="s-sheikh"
                type="text"
                required
                maxLength={BLUEPRINT_LIMITS.SITE_NAME_MAX}
                value={form.sheikhName}
                onChange={(e) => setForm((f) => ({ ...f, sheikhName: e.target.value }))}
                className="mt-1.5 h-11 w-full rounded-md border border-[#D4CCC0] px-3.5 text-sm focus:border-[#355442] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="s-tagline" className="block text-sm font-semibold text-[#171C19]">
              الشعار النصي
            </label>
            <input
              id="s-tagline"
              type="text"
              maxLength={BLUEPRINT_LIMITS.TAGLINE_MAX}
              value={form.brandTagline}
              onChange={(e) => setForm((f) => ({ ...f, brandTagline: e.target.value }))}
              className="mt-1.5 h-11 w-full rounded-md border border-[#D4CCC0] px-3.5 text-sm focus:border-[#355442] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="s-hero" className="block text-sm font-semibold text-[#171C19]">
              النص التعريفي في الواجهة الرئيسية
            </label>
            <textarea
              id="s-hero"
              rows={2}
              maxLength={BLUEPRINT_LIMITS.HERO_SUBTITLE_MAX}
              value={form.heroSubtitle}
              onChange={(e) => setForm((f) => ({ ...f, heroSubtitle: e.target.value }))}
              className="mt-1.5 w-full rounded-md border border-[#D4CCC0] p-3 text-sm leading-relaxed focus:border-[#355442] focus:outline-none"
            />
          </div>
        </section>

        {/* Introduction & Optional Approved Biography */}
        <section className="space-y-5 rounded-xl border border-[#E5E0D6] bg-white p-6">
          <h2 className="text-base font-bold text-[#11241B]">التعريف بالمنصة والسيرة المعتمدة</h2>

          <div>
            <label htmlFor="s-intro-title" className="block text-sm font-semibold text-[#171C19]">
              عنوان قسم التعريف
            </label>
            <input
              id="s-intro-title"
              type="text"
              maxLength={BLUEPRINT_LIMITS.INTRO_TITLE_MAX}
              value={form.platformIntroTitle}
              onChange={(e) => setForm((f) => ({ ...f, platformIntroTitle: e.target.value }))}
              className="mt-1.5 h-11 w-full rounded-md border border-[#D4CCC0] px-3.5 text-sm focus:border-[#355442] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="s-intro-body" className="block text-sm font-semibold text-[#171C19]">
              نص التعريف بالمنصة
            </label>
            <textarea
              id="s-intro-body"
              rows={4}
              maxLength={BLUEPRINT_LIMITS.INTRO_BODY_MAX}
              value={form.platformIntroBody}
              onChange={(e) => setForm((f) => ({ ...f, platformIntroBody: e.target.value }))}
              className="mt-1.5 w-full rounded-md border border-[#D4CCC0] p-3 text-sm leading-relaxed focus:border-[#355442] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="s-bio" className="block text-sm font-semibold text-[#171C19]">
              نبذة أو سيرة ذاتية معتمدة (اختياري — اتركه فارغًا إن لم تتوفر)
            </label>
            <textarea
              id="s-bio"
              rows={4}
              maxLength={BLUEPRINT_LIMITS.BIOGRAPHY_MAX}
              value={form.biographyText}
              onChange={(e) => setForm((f) => ({ ...f, biographyText: e.target.value }))}
              placeholder="لن يُعرض هذا الحقل في الموقع العام ما دام فارغًا."
              className="mt-1.5 w-full rounded-md border border-[#D4CCC0] p-3 text-sm leading-relaxed focus:border-[#355442] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="s-footer" className="block text-sm font-semibold text-[#171C19]">
              ملاحظة تذييل الصفحة
            </label>
            <input
              id="s-footer"
              type="text"
              maxLength={BLUEPRINT_LIMITS.FOOTER_NOTE_MAX}
              value={form.footerNote}
              onChange={(e) => setForm((f) => ({ ...f, footerNote: e.target.value }))}
              className="mt-1.5 h-11 w-full rounded-md border border-[#D4CCC0] px-3.5 text-sm focus:border-[#355442] focus:outline-none"
            />
          </div>
        </section>

        {/* Lesson of the Day Optional Manual Override */}
        <section className="space-y-4 rounded-xl border border-[#E5E0D6] bg-white p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-[#11241B]">
                <BookOpen className="h-4 w-4 text-[#C8AA76]" />
                <span>درس اليوم (تخصيص اختياري)</span>
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#526058]">
                في الوضع الافتراضي يختار الموقع درسًا مختلفًا تلقائيًا كل يوم عند منتصف الليل لجميع الزوار. يمكنك هنا اختيار مادة محددة ليوم بعينه أو تثبيتها يدويًا.
              </p>
            </div>
            {(overrideVideoId || overrideDate) && (
              <button
                type="button"
                onClick={() => {
                  setOverrideVideoId('');
                  setOverrideDate('');
                  setOverrideFilter('');
                }}
                className="h-9 rounded-md border border-[#D4CCC0] bg-[#FAF8F4] px-3 text-xs font-semibold text-[#7B4539] hover:border-[#935649]"
              >
                العودة للاختيار التلقائي
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
            <div className="md:col-span-4">
              <label htmlFor="lotd-filter" className="block text-xs font-semibold text-[#171C19]">
                تصفية قائمة الدروس
              </label>
              <input
                id="lotd-filter"
                type="search"
                value={overrideFilter}
                onChange={(e) => setOverrideFilter(e.target.value)}
                placeholder="ابحث بالعنوان..."
                className="mt-1.5 h-10 w-full rounded-md border border-[#D4CCC0] px-3 text-sm focus:border-[#355442] focus:outline-none"
              />
            </div>

            <div className="md:col-span-5">
              <label htmlFor="lotd-video" className="block text-xs font-semibold text-[#171C19]">
                الفيديو المميز يدويًا
              </label>
              <select
                id="lotd-video"
                value={overrideVideoId}
                onChange={(e) => setOverrideVideoId(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-md border border-[#D4CCC0] bg-white px-3 text-sm focus:border-[#355442] focus:outline-none"
              >
                <option value="">— اختيار تلقائي يومي —</option>
                {overrideVideoId &&
                  !filteredOverrideVideos.some((v) => v.id === overrideVideoId) && (
                    <option value={overrideVideoId}>
                      {allVideos.find((v) => v.id === overrideVideoId)?.title ?? overrideVideoId}
                    </option>
                  )}
                {filteredOverrideVideos.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3">
              <label htmlFor="lotd-date" className="block text-xs font-semibold text-[#171C19]">
                تاريخ محدد (اختياري)
              </label>
              <input
                id="lotd-date"
                type="date"
                dir="ltr"
                value={overrideDate}
                onChange={(e) => setOverrideDate(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-md border border-[#D4CCC0] px-3 text-sm focus:border-[#355442] focus:outline-none"
              />
            </div>
          </div>

          <p className="text-[11px] text-[#717D76]">
            {overrideLoadError
              ? 'تعذّر جلب قائمة الدروس حاليًا، ويمكنك الحفاظ على الإعداد الحالي أو إعادة تحميل الصفحة.'
              : overrideVideoId
                ? overrideDate
                  ? `سيُعرض الفيديو المحدد يوم ${overrideDate} فقط، وفي باقي الأيام يعود للاختيار التلقائي.`
                  : 'سيُعرض الفيديو المحدد طوال الوقت حتى تقوم بإلغائه أو تحديد تاريخ له.'
                : 'مفعل حاليًا: الاختيار التلقائي اليومي.'}
          </p>
        </section>

        {/* Official Social Media Links */}
        <section className="space-y-4 rounded-xl border border-[#E5E0D6] bg-white p-6">
          <h2 className="text-base font-bold text-[#11241B]">روابط الحسابات الرسمية</h2>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {(
              [
                ['youtubeUrl', 'يوتيوب (YouTube)'],
                ['telegramUrl', 'تيليجرام (Telegram)'],
                ['whatsappUrl', 'قناة واتساب (WhatsApp)'],
                ['facebookUrl', 'فيسبوك (Facebook)'],
                ['instagramUrl', 'إنستغرام (Instagram)'],
                ['tiktokUrl', 'تيك توك (TikTok)'],
              ] as const
            ).map(([key, label]) => (
              <div key={key}>
                <label htmlFor={key} className="block text-sm font-semibold text-[#171C19]">
                  {label}
                </label>
                <input
                  id={key}
                  type="url"
                  dir="ltr"
                  maxLength={BLUEPRINT_LIMITS.SOCIAL_URL_MAX}
                  value={form[key]}
                  onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
                  className="mt-1.5 h-10 w-full rounded-md border border-[#D4CCC0] px-3 text-left text-sm focus:border-[#355442] focus:outline-none"
                />
              </div>
            ))}
          </div>
        </section>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="h-12 rounded-md bg-[#11241B] px-8 text-sm font-bold text-[#FCF1E5] transition-colors hover:bg-[#173024] disabled:opacity-60"
          >
            {saving ? 'جارٍ الحفظ...' : 'حفظ جميع الإعدادات'}
          </button>
        </div>
      </form>

      {/* Admin Access Documentation Card */}
      <section className="rounded-xl border border-[#E5E0D6] bg-[#FAF8F4] p-6">
        <div className="flex items-start gap-3">
          <Shield className="mt-0.5 h-5 w-5 shrink-0 text-[#234334]" />
          <div className="text-sm leading-relaxed text-[#37413C]">
            <h2 className="font-bold text-[#11241B]">حساب الإدارة المعتمد</h2>
            <p className="mt-1">
              البريد الإلكتروني المسموح له حاليًا بإدارة المنصة هو:{' '}
              <span dir="ltr" className="font-semibold text-[#11241B]">
                {PRIMARY_ADMIN_EMAIL}
              </span>
            </p>
            <p className="mt-2 text-xs text-[#526058]">
              يُطبَّق هذا التقييد داخل قواعد أمان Firestore نفسها (ولا يعتمد على الواجهة فقط). عند الرغبة في تغييره قبل الإطلاق العام، يُحدَّث البريد في كلٍّ من <code className="font-mono text-[#11241B]">src/config/admin.ts</code> و<code className="font-mono text-[#11241B]">firestore.rules</code> ثم تُعاد نشر القواعد.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}

import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Database,
  Globe,
  HardDrive,
  Lock,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import { useSettings } from '../context/SettingsContext';
import { useSeoMeta } from '../hooks/useSeoMeta';
import { QURAN_UNDER_REVISION } from '../config/defaults';

export function PrivacyPage() {
  const { settings } = useSettings();

  useSeoMeta({
    title: `سياسة الخصوصية — ${settings.siteName}`,
    description: `توضيح شفاف ودقيق لما تخزّنه ${settings.siteName} محليًا في متصفحك وما ترسله إلى Firebase والخدمات الخارجية.`,
    canonicalPath: '/privacy',
  });

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#587863] transition-colors hover:text-[#11241B]"
      >
        <ArrowRight className="h-3.5 w-3.5" />
        <span>العودة إلى الرئيسية</span>
      </Link>

      <header className="mt-5 border-b border-[#E5E0D6] pb-6">
        <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#587863]">
          <ShieldCheck className="h-4 w-4 text-[#C8AA76]" />
          <span>الشفافية وحماية بيانات الزوار</span>
        </p>
        <h1 className="mt-2 font-display text-3xl font-bold text-[#11241B] sm:text-4xl">
          سياسة الخصوصية
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-loose text-[#526058]">
          توضّح هذه الصفحة بدقة وشفافية ما تجمعه {settings.siteName} فعليًا، وما يُحفظ محليًا في
          متصفحك، وما يُرسل إلى خدمات الطرف الثالث اللازمة لتشغيل المحتوى.
        </p>
      </header>

      <div className="mt-8 space-y-6">
        {/* Summary */}
        <section className="rounded-2xl border border-[#C8AA76]/50 bg-[#FDF6E7] p-5 text-sm leading-loose text-[#6E4F16] sm:p-6">
          <p className="font-bold text-[#52380B]">باختصار</p>
          <p className="mt-1.5">
            لا تحتوي المنصة على إعلانات، ولا تتطلب إنشاء حساب أو تسجيل دخول للزوار، ولا تستخدم
            بيكسلات تتبّع إعلانية أو ملفات تعريف ارتباط تسويقية. تسجيل الدخول عبر Google مخصّص فقط
            لمسؤولي إدارة المنصة في لوحة التحكم.
          </p>
        </section>

        {/* Browser Storage */}
        <section className="rounded-2xl border border-[#E5E0D6] bg-white p-5 shadow-xs sm:p-6">
          <div className="flex items-center gap-2.5">
            <HardDrive className="h-5 w-5 shrink-0 text-[#355442]" />
            <h2 className="text-lg font-bold text-[#11241B]">
              1. البيانات المحفوظة محليًا في متصفحك فقط
            </h2>
          </div>
          <p className="mt-2.5 text-sm leading-relaxed text-[#526058]">
            تُحفظ التفضيلات التالية داخل متصفحك (localStorage و sessionStorage) ولا تُرسل إلى
            خادم المنصة ولا يراها غيرك:
          </p>
          <ul className="mt-3 list-disc space-y-1.5 pr-5 text-sm leading-relaxed text-[#37413C]">
            <li>تفضيل المظهر (الوضع النهاري أو الليلي).</li>
            <li>قائمة المحفوظات والمشاهدة لاحقًا، والدروس التي شاهدتها أو استمعت إليها.</li>
            <li>مواضع التوقف وسرعة التشغيل الخاصة بالدروس المرئية والملاحظات الشخصية لكل درس.</li>
            <li>تفضيلات قسم القرآن (مواضع التوقف، السور المسموعة والمفضلة، سرعة التلاوة، وتفضيلات المصحف المرئي ومحاذاة الآيات).</li>
            <li>تقدّمك في عدّادات الأذكار اليومية (الصباح، المساء، النوم).</li>
            <li>المدينة المختارة لمواقيت الصلاة ونسخة مؤقتة يومية من المواقيت لتسريع التحميل.</li>
            <li>نسخة مؤقتة من قوائم الدروس والمقاطع وتلاوات التهجد وسورة الكهف لتقليل طلبات الشبكة.</li>
            <li>
              بيانات جلسة مؤقتة (sessionStorage) لإخفاء شريط التذكير اليومي بعد إغلاقه ولمنع تكرار
              احتساب التشغيل نفسه في نفس الجلسة.
            </li>
            <li>
              ذاكرة التخزين المؤقت للعمل دون اتصال (Service Worker): تحفظ ملفات الواجهة الثابتة
              وآخر صفحة عامة ناجحة تحت الرابط الرئيسي لتصفّح المنصة عند انقطاع الإنترنت. لا يتم
              تخزين صفحات الإدارة أو واجهات البرمجة مطلقًا.
            </li>
          </ul>
        </section>

        {/* Firebase / Firestore */}
        <section className="rounded-2xl border border-[#E5E0D6] bg-white p-5 shadow-xs sm:p-6">
          <div className="flex items-center gap-2.5">
            <Database className="h-5 w-5 shrink-0 text-[#355442]" />
            <h2 className="text-lg font-bold text-[#11241B]">
              2. البيانات المُرسَلة إلى قاعدة البيانات (Google Firebase)
            </h2>
          </div>
          <ul className="mt-3 list-disc space-y-2 pr-5 text-sm leading-relaxed text-[#37413C]">
            <li>
              <strong className="text-[#11241B]">نموذج «اسأل الشيخ»:</strong> عند إرسال سؤال طوعيًا،
              تُحفظ البيانات التي تدخلها (الاسم الاختياري، وسيلة التواصل الاختيارية، التصنيف، ونص
              السؤال) مع وقت الإرسال. لا يمكن لأي زائر قراءة الأسئلة الواردة؛ بل يطّلع عليها مسؤولو
              المنصة فقط. وعند اعتماد إجابة للنشر العام، يُنشر السؤال والإجابة في القسم العام بدون
              وسيلة التواصل.
            </li>
            <li>
              <strong className="text-[#11241B]">إحصائيات مجمّعة مجهولة الهوية:</strong> تُسجّل عدّادات
              رقمية عامة فقط لعدد مرات تشغيل الدروس وتلاوات التهجد (مرة واحدة لكل جلسة تصفّح)،
              {QURAN_UNDER_REVISION
                ? ' وعدد مرات تشغيل/تحميل السور والختمة عند إعادة فتح قسم القرآن الكريم.'
                : ' وعدد مرات تشغيل/تحميل السور والختمة الكاملة.'}{' '}
              لا تحتوي هذه العدّادات على اسمك أو بريدك أو عنوان IP أو أي معرّف شخصي.
            </li>
            <li>
              <strong className="text-[#11241B]">تسجيل دخول الإدارة:</strong> عند دخول المسؤول إلى{' '}
              <span dir="ltr" className="font-mono text-xs">/admin</span> عبر Google Sign-In، تُستخدم
              خدمة Firebase Authentication للتحقق من صلاحية الحساب المصرّح له فقط.
            </li>
            <li>
              <strong className="text-[#11241B]">حماية الطلبات (اختياري):</strong> في حال تفعيل
              مفتاح Firebase App Check، تُرسل خدمة Google reCAPTCHA v3 رمز تحقق تلقائي لحماية
              قاعدة البيانات من الإرسال الآلي المسيء.
            </li>
          </ul>
        </section>

        {/* Server Proxy & Rate Limiting */}
        <section className="rounded-2xl border border-[#E5E0D6] bg-white p-5 shadow-xs sm:p-6">
          <div className="flex items-center gap-2.5">
            <Lock className="h-5 w-5 shrink-0 text-[#355442]" />
            <h2 className="text-lg font-bold text-[#11241B]">
              3. خادم المنصة وحدود الاستخدام المؤقتة
            </h2>
          </div>
          <p className="mt-2.5 text-sm leading-relaxed text-[#37413C]">
            يحتفظ خادم المنصة مؤقتًا في الذاكرة (وليس في قاعدة بيانات دائمة) بتوقيت آخر طلب لكل عنوان
            IP فقط لغرض تنظيم التحديث المتكرر لقوائم YouTube وSoundCloud
            {QURAN_UNDER_REVISION
              ? ' (ومزامنة المصحف عند إعادة فتح القسم).'
              : ' ومزامنة المصحف.'}{' '}
            تُضاف في بيئة الإنتاج ترويسات أمان قياسية (
            <span dir="ltr" className="font-mono text-xs">X-Content-Type-Options</span>، و
            <span dir="ltr" className="font-mono text-xs">Referrer-Policy</span>، و
            <span dir="ltr" className="font-mono text-xs">Strict-Transport-Security</span>).
          </p>
        </section>

        {/* Third Parties */}
        <section className="rounded-2xl border border-[#E5E0D6] bg-white p-5 shadow-xs sm:p-6">
          <div className="flex items-center gap-2.5">
            <Globe className="h-5 w-5 shrink-0 text-[#355442]" />
            <h2 className="text-lg font-bold text-[#11241B]">
              4. الخدمات الخارجية (الطرف الثالث)
            </h2>
          </div>
          <p className="mt-2.5 text-sm leading-relaxed text-[#526058]">
            عند تصفّح المنصة أو تشغيل المواد المضمّنة، قد يتصل متصفحك مباشرةً أو عبر الخادم بالخدمات
            التالية لتقديم الوظيفة المطلوبة، وتخضع كل خدمة لسياسة الخصوصية الخاصة بها:
          </p>
          <ul className="mt-3 list-disc space-y-1.5 pr-5 text-sm leading-relaxed text-[#37413C]">
            <li>
              <strong className="text-[#11241B]">YouTube (youtube-nocookie.com / i.ytimg.com):</strong>{' '}
              لتشغيل مشغّلات الفيديو المضمّنة وعرض الصور المصغّرة، وجلب قائمة القناة الرسمية عبر
              الخادم.
            </li>
            <li>
              <strong className="text-[#11241B]">SoundCloud (w.soundcloud.com / sndcdn.com):</strong>{' '}
              لتشغيل تلاوات التهجد المضمّنة وجلب بيانات المقاطع العامة عبر الخادم.
            </li>
            <li>
              <strong className="text-[#11241B]">AlAdhan API (api.aladhan.com):</strong> لجلب مواقيت
              الصلاة بناءً على اسم المدينة والدولة التي تختارها يدويًا فقط (لا تطلب المنصة موقع GPS
              تلقائيًا).
            </li>
            <li>
              <strong className="text-[#11241B]">Google Fonts:</strong> لتحميل الخطوط العربية
              (Cairo وAmiri وAmiri Quran).
            </li>
            <li>
              <strong className="text-[#11241B]">
                مصادر القرآن الكريم{QURAN_UNDER_REVISION ? ' (عند تفعيل القسم فقط)' : ''}:
              </strong>{' '}
              <span dir="ltr" className="font-mono text-xs">huggingface.co</span> لاستضافة الملفات
              الصوتية، و<span dir="ltr" className="font-mono text-xs">api.alquran.cloud</span> و
              <span dir="ltr" className="font-mono text-xs">api.quran.com</span> لنصوص الآيات
              وتقدير التوقيت عند تشغيل المصحف المرئي.
              {QURAN_UNDER_REVISION ? ' هذه الاتصالات متوقفة حاليًا أثناء مراجعة القسم.' : ''}
            </li>
            <li>
              <strong className="text-[#11241B]">روابط خارجية:</strong> عند النقر على روابط المنصات
              الاجتماعية أو مصادر الأذكار أو واتساب، تنتقل إلى تلك المواقع خارج نطاق المنصة.
            </li>
          </ul>
        </section>

        {/* User Controls */}
        <section className="rounded-2xl border border-[#E5E0D6] bg-white p-5 shadow-xs sm:p-6">
          <div className="flex items-center gap-2.5">
            <SlidersHorizontal className="h-5 w-5 shrink-0 text-[#355442]" />
            <h2 className="text-lg font-bold text-[#11241B]">
              5. تحكّمك في بياناتك
            </h2>
          </div>
          <p className="mt-2.5 text-sm leading-relaxed text-[#37413C]">
            يمكنك في أي وقت مسح جميع التفضيلات والمحفوظات والملاحظات والذاكرة المؤقتة من إعدادات
            متصفحك (مسح بيانات الموقع). ولطلب حذف سؤال أرسلته سابقًا عبر صفحة «اسأل الشيخ»، يمكنك
            التواصل مع المشرف على المنصة عبر رابط واتساب الموجود في تذييل الصفحة.
          </p>
        </section>
      </div>
    </div>
  );
}

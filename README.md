# منصة الشيخ محمد حامد جازية — القرآن والسنة

المنصة الرسمية لتنظيم ونشر الدروس العلمية والمحاضرات وخطب الجمعة والسلاسل المنهجية، وتلاوات التهجد، والأذكار اليومية، ونظام استقبال الأسئلة (اسأل الشيخ)، مع لوحة إدارة محمية لإدارة المحتوى والإحصائيات.

> **ملاحظة حالية:** قسم القرآن الكريم (المصحف المرتل) متوقف مؤقتًا للمراجعة عبر المتغير `QURAN_UNDER_REVISION = true` في `src/config/defaults.ts`.

---

## 1. المتطلبات الأساسية

- **Node.js** الإصدار **22** أو أحدث (لتشغيل `server.ts` مباشرة في وضع الإنتاج باستخدام `node server.ts` بدون خطوة ترجمة منفصلة للخادم).
- **npm** الإصدار 10 أو أحدث.
- **`ffmpeg` و `ffprobe`** (اختياريان حاليًا أثناء إيقاف قسم القرآن، ومطلوبان عند إعادة فتح قسم القرآن الكريم وتشغيل مسار مزامنة الآيات `/api/mushaf/timings/:surah`).
- **Java JDK 11+** و **Firebase CLI** (فقط عند تشغيل اختبارات قواعد الأمان محليًا باستخدام محاكي Firestore).

---

## 2. الإعداد والتشغيل المحلي

1. تثبيت الحزم:
   ```bash
   npm install
   ```

2. إعداد متغيرات البيئة (انسخ `.env.example` إلى `.env` عند التشغيل خارج AI Studio):
   - `GEMINI_API_KEY`: اختياري/للخدمات المعتمدة على الخادم إن استُخدمت.
   - `APP_URL`: رابط النشر الفعلي للمنصة.
   - `VITE_RECAPTCHA_SITE_KEY`: اختياري — مفتاح موقع **reCAPTCHA v3** العام لتفعيل **Firebase App Check** على العميل فقط (اتركه فارغًا لإبقاء App Check معطلًا). لا تفعّل الإجبار (Enforcement) في لوحة Firebase إلا بعد التأكد من وصول الطلبات الشرعية بدون أخطاء.

3. تشغيل بيئة التطوير (مع Vite middleware):
   ```bash
   npm run dev
   ```
   سيعمل الخادم على المنفذ `3000` (أو قيمة `PORT`).

---

## 3. البناء والفحص قبل النشر

```bash
# فحص الأنواع (TypeScript)
npm run lint

# فحص قواعد أمان Firestore
npx eslint firestore.rules

# بناء واجهة الإنتاج داخل مجلد dist/
npm run build
```

---

## 4. النشر وتشغيل الإنتاج

في بيئة الإنتاج يجب تشغيل خطوة البناء **أولًا** ثم تشغيل الخادم:

```bash
npm run build
npm start
```

الأمر `npm start` يشغّل:
```bash
NODE_ENV=production node server.ts
```

عند تشغيل الخادم في وضع الإنتاج (`NODE_ENV=production`):
- تُقدَّم الملفات المبنية من مجلد `dist/` مع حقن وسوم SEO ديناميكيًا.
- تُضاف ترويسات الأمان التالية تلقائيًا:
  - `X-Content-Type-Options: nosniff`
  - `Referrer-Policy: strict-origin-when-cross-origin`
  - `Strict-Transport-Security: max-age=31536000; includeSubDomains`
- لا تُضاف ترويسات `CSP` أو `X-Frame-Options` أو `COOP` حتى لا تتأثر مشغلات YouTube/SoundCloud المضمّنة أو تسجيل الدخول عبر Google أو بيئة المعاينة.

---

## 5. متطلب `ffmpeg` و `ffprobe`

يستخدم الملف `mushaf-align.ts` أداتي `ffmpeg` و `ffprobe` لتحليل السكتات الصوتية ومزامنة الآيات مع التلاوة داخل **المصحف المرئي** عبر المسار:

```text
GET /api/mushaf/timings/:surah
```

- **أثناء `QURAN_UNDER_REVISION = true`:** يعيد هذا المسار رمز `404` مباشرة قبل أي معالجة، ولا يُستدعى `ffmpeg` مطلقًا.
- **عند `QURAN_UNDER_REVISION = false`:** يسمح الخادم بعملية محاذاة ثقيلة **واحدة فقط** في نفس الوقت، ويرفض أي طلب إضافي متزامن برمز `503` (مع ترويسة `Retry-After`)، كما يجب أن يكون `ffmpeg` و `ffprobe` مثبتين على الخادم (على Debian/Ubuntu: `sudo apt-get install -y ffmpeg`).

---

## 6. اختبارات قواعد أمان Firestore

توجد اختبارات قواعد الأمان في الملف `firestore.rules.test.ts`، وتغطي الهجمات الـ 12 الموثّقة في `security_spec.md` بالإضافة إلى حمايات مجموعات `questions` و `analyticsTotals` و `analyticsItems`.

لتشغيلها محليًا (يتطلب Java JDK 11+):

```bash
npx firebase emulators:exec --only firestore "node --test firestore.rules.test.ts"
```

> **ملاحظة:** قواعد الأمان وحدها لا تمنع الزحف الآلي أو إرسال طلبات متكررة صالحة شكليًا بكميات كبيرة (Spam / استهلاك الحصة). للحماية من ذلك يُنصح بتفعيل **Firebase App Check** تدريجيًا (وضع المراقبة أولًا ثم الإجبار بعد التحقق) أو نقل الكتابات العامة إلى Cloud Function مع تحديد معدل الطلبات.

---

## 7. كيفية إعادة فتح قسم القرآن الكريم

جميع سلوكيات الإيقاف، وحجب الفهرسة، والاستبعاد من خريطة الموقع، وإيقاف `/api/mushaf/timings/:surah` مرتبطة بمتغير واحد فقط:

1. افتح الملف `src/config/defaults.ts`.
2. غيّر قيمة المتغير:
   ```ts
   export const QURAN_UNDER_REVISION = false;
   ```
3. تأكد من توفر `ffmpeg` و `ffprobe` على خادم الإنتاج وجاهزية الملفات الصوتية بعد المراجعة.
4. أعد البناء والتشغيل:
   ```bash
   npm run lint && npm run build
   npm start
   ```

بمجرد تغيير المتغير إلى `false` تعود تلقائيًا:
- صفحة `/quran` بكامل خصائص الاستماع والتحميل والمصحف المرئي.
- وسوم SEO (`index, follow`) والعنوان والوصف وبيانات JSON-LD و`<noscript>` الخاصة بالقرآن في `seo.ts` والواجهة.
- إدراج `/quran` ومقاطع سلسلة المصحف داخل `/sitemap.xml`.
- مسار المزامنة `/api/mushaf/timings/:surah` (مع حماية عملية محاذاة ثقيلة واحدة في الوقت نفسه).
- تسجيل إحصائيات استماع وتحميل السور والختمة الكاملة.

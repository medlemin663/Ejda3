# سجل التغييرات

<!-- prettier-ignore-start -->

## 2026-12-30 — واجهة طلب الشحن والتتبع

- إضافة مسار `/shipping` لإنشاء طلب شحن عبر RPC محمية، وعرض حالة التتبع العام المحدود.
- إضافة مدخل من صفحة النقل الحالية إلى صفحة شحن الطرود.
- لا يُفعّل المسار عمليات إنشاء فعلية حتى تطبيق migration المعتمدة في بيئة اختبار/تشغيل؛ لم يُجرَ أي تطبيق على Supabase الإنتاجي.


## 2026-12-30 — أساس تخزين شحن الطرود (Migration مقترحة)

- إضافة مخطط مستقل لتعرفة الناقلين وطلبات شحن الطرود وسجل أحداث الحالات، دون إعادة استخدام جداول رحلات الركاب أو المقاعد.
- إضافة سياسات RLS للعميل والناقل المعيّن، ودوال RPC لإنشاء الطلب وتحديث الحالة والتتبع العام المحدود الذي لا يعرض بيانات الاتصال.
- عند غياب تعرفة نشطة مطابقة، يُحفظ الطلب بانتظار التسعير دون اختلاق أجرة أو تعيين ناقل.
- migration في فرع التطوير فقط؛ لم تُطبق ولم تُختبر على PostgreSQL معزول أو Supabase production، ولا توجد واجهة مستخدم موصولة بها بعد.


## قيد التطوير — 2026-12-30

- بدء أساس نطاق شحن الطرود في الفرع `feat/transport-shipping-foundation`: تحقق من مدخلات الشحنة وحساب تقديري لا يستخدم إلا تعرفة نشطة ومطابقة وصالحة؛ لا توجد واجهة أو قاعدة بيانات للشحن في هذه الدفعة بعد.
- توثيق الفرق بين ميزات نقل الركاب الموجودة وميزات شحن الطرود المقترحة، وخطة المراحل وبوابات القبول.
- توثيق متطلبات الأسواق المتخصصة الثمانية وأسواق المقاطعات، مع وسم القائمة الجغرافية المقدمة بأنها مرشحة وغير معتمدة حتى التحقق الرسمي.

<!-- prettier-ignore-end -->

# سجل التغييرات — TIMINIT

## [Unreleased]

### Added
- Added client-side validation contracts for shipment sender/recipient contacts, address landmarks, contents description, handoff modes, and standard/urgent service selection. This is validation logic only; it does not persist shipments or authorize delivery actions.


### Added
- Added a typed, searchable candidate directory for the 63 district names supplied for Mauritania. It is explicitly marked unverified and is not seeded into the database or presented as an official administrative source.


### Added
- Added typed metadata for the eight specialized marketplaces, including multilingual labels, priority feature summaries, and structured listing fields. This is a domain contract only; no specialized-market UI, storage, or district data has been published yet.


### النقل وتشغيل الشركات

- توسيع استوديو الأعمال لإدارة سائقي شركات النقل وتعيينهم للرحلات.
- إضافة ملخص حجوزات وحضور لكل رحلة ضمن صلاحيات مالك شركة النقل الحالية.
- فرض انتقالات واجهة متسلسلة لحالات الرحلة: مجدولة ← صعود الركاب ← انطلقت ← مكتملة، مع السماح بالإلغاء قبل الانطلاق فقط.
- إضافة اختبارات وحدات لقواعد انتقال حالات الرحلات؛ لا يتضمن هذا التغيير أي migration أو تعديل إنتاجي.

### التوثيق والتدقيق الذاتي

- إضافة مولد جرد ثابت للمسارات والوحدات والاختبارات وSQL migrations.
- إضافة تقارير JSON وMarkdown وتدفق CI يومي يقترح تحديثها عبر PR.
- إضافة خطة تدقيق شامل تربط مجالات المنصة بالأدلة والفحوص المطلوبة.

### التوثيق والتسليم الهندسي

- إضافة مركز معرفة موحد ودليل استلام للمهندسين الجدد.
- توثيق ميثاق المنتج والقيمة وخارطة الطريق ومجالات المنصة وتبعياتها.
- إضافة مرجع معماري وحدود الثقة وتاريخ migrations.
- إنشاء سجل اختبارات يميز بين الاختبارات الموجودة ونتائج التنفيذ الفعلية، مع مصفوفة تغطية مطلوبة.
- إضافة سجل قرارات ومخاطر ومسائل مفتوحة.
- تحديث حوكمة المستودع لإزالة تعليمات Lovable المتقادمة واعتماد GitHub-first مع منع التغييرات الإنتاجية غير المصرح بها.

### التشغيل والتكامل

- تحديث سياسة التشغيل والخصوصية والبناء والنشر لتتوافق مع الخطة المجانية فقط.
- اعتماد سياسة تشغيل بالخدمات المجانية فقط؛ لا Containers أو Workers Paid أو Staging مدفوع أو نطاقات مخصصة.
- استكمال وثائق التطوير والخدمات والصلاحيات والسجلات والإصدارات.
- إضافة فحص Smoke قابل للتشغيل بعد النشر للتحقق من Worker وNetlify وSupabase Auth.
- تحديث GitHub Actions إلى `actions/checkout@v5` لتجنب تشغيل Node.js 20 القديم.
- إبقاء النشر إلى Cloudflare معلقًا حتى تتوفر أسرار GitHub المطلوبة.
- إصلاح إعداد بناء Vercel عبر Nitro وتحديث `bun.lock` مع إبقاء تثبيت CI مقيدًا بالقفل.
- تثبيت `VERCEL=1 bun run build` ومجلد `.vercel/output` في `vercel.json` بعد ثبوت أن بناء Vercel السحابي كان يخرج إلى `dist/` ويفشل في العثور على `.output`.

### الأمن والصلاحيات

- تثبيت مشروع Supabase الصحيح `jlnkknirtzpegoeoefva`.
- إضافة `SUPABASE_PUBLISHABLE_KEY` إلى Worker كـ Secret بدل تضمينه في المصدر.
- عدم إضافة `SERVICE_ROLE_KEY` إلى الواجهة أو المستودع.
- مراجعة دوال `SECURITY DEFINER`؛ الدوال التجارية تحتوي على تحقق `auth.uid()` وقيود ملكية أو MFA بحسب وظيفتها.

### المراقبة

- فحص Cloudflare Observability: لا توجد أخطاء نشطة وقت آخر مراجعة.
- تحسين التقاط أخطاء JavaScript و`unhandledrejection` وسلسلة `cause`.

## 0e7eacb — تحديث Workflow

- تحديث `actions/checkout` في Workflow نشر Cloudflare إلى الإصدار الخامس.

## dd69537 — ربط النشر الآلي

- إضافة Workflow للنشر إلى Cloudflare عند الدفع إلى `main` أو التشغيل اليدوي.
- تشغيل `bun run verify` قبل النشر.

## 31cc1f8 — إعداد Cloudflare الرسمي

- اعتماد Cloudflare Vite Plugin الرسمي.
- إضافة `cloudflare.config.ts` وإعداد Worker `ejda3`.
- إصلاح إعدادات TypeScript وESLint وPrettier وملفات Cloudflare الناتجة.

## سياسة تحديث السجل

لكل إصدار إنتاجي ناجح، أضف:

- التاريخ وGit commit.
- Cloudflare Worker version.
- رقم GitHub Actions run.
- التغييرات والإصلاحات.
- نتيجة CI وVerify وSmoke.
- القيود المعروفة وخطة التراجع.

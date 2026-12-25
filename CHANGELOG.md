# سجل التغييرات — TIMINIT

## [Unreleased]\n\n### التوثيق والتسليم الهندسي\n\n- إضافة مركز معرفة موحد ودليل استلام للمهندسين الجدد.\n- توثيق ميثاق المنتج والقيمة وخارطة الطريق ومجالات المنصة وتبعياتها.\n- إضافة مرجع معماري وحدود الثقة وتاريخ migrations.\n- إنشاء سجل اختبارات يميز بين الاختبارات الموجودة ونتائج التنفيذ الفعلية، مع مصفوفة تغطية مطلوبة.\n- إضافة سجل قرارات ومخاطر ومسائل مفتوحة.\n- تحديث حوكمة المستودع لإزالة تعليمات Lovable المتقادمة واعتماد GitHub-first مع منع التغييرات الإنتاجية غير المصرح بها.\n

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

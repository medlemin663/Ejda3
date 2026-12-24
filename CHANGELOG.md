# سجل التغييرات — TIMINIT

## [Unreleased]

### التشغيل والتكامل

- تفعيل حماية فرع `main` مع مراجعة Pull Request ونجاح `check` و`verify` وحل المحادثات.
- تفعيل GitHub Vulnerability Alerts وDependabot security updates وإضافة إعداد Dependabot الأسبوعي.
- إضافة خطط الخصوصية والنسخ والاستعادة واختبارات End-to-End للمراجعة والتنفيذ المرحلي.
- تحديث سياسة التشغيل والخصوصية والبناء والنشر لتتوافق مع الخطة المجانية فقط.
- اعتماد سياسة تشغيل بالخدمات المجانية فقط؛ لا Containers أو Workers Paid أو Staging مدفوع أو نطاقات مخصصة.
- استكمال وثائق التطوير والخدمات والصلاحيات والسجلات والإصدارات.
- إضافة فحص Smoke قابل للتشغيل بعد النشر للتحقق من Worker وNetlify وSupabase Auth.
- إضافة سياسة Expand/Migrate/Contract للتحديث الجزئي دون توقف، مع توافق رجعي وFeature Flags وخطة تراجع.
- إضافة تحقق مبكر في Workflow من أسرار Cloudflare قبل محاولة النشر.
- إضافة سجل عقود للموديولات يثبت الإصدارات والتبعيات ويمنع الدورات وكسر التوافق.
- إضافة اختبارات تكامل لعقود الموديولات وتوثيق حدود الأجزاء وتكامل الخدمات.
- إضافة إعداد `vercel.json` وتثبيت مخرجات TanStack Start على `.output` لإصلاح Preview المرتبط بـ GitHub.
- توثيق تكامل GitHub وCloudflare وVercel وSupabase ومسار التحقق الرباعي.
- تحديث GitHub Actions إلى `actions/checkout@v5` لتجنب تشغيل Node.js 20 القديم.
- إبقاء النشر إلى Cloudflare معلقًا حتى تتوفر أسرار GitHub المطلوبة.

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

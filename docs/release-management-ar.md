# إدارة الإصدارات والنشر — TIMINIT

## مصدر الإصدار

كل إصدار يجب أن يرتبط بثلاثة معرفات عند توفرها:

1. Git commit في `main`.
2. رقم Cloudflare Worker version.
3. رقم GitHub Actions run للنشر.

مثال للحالة الحالية وقت كتابة الوثيقة:

```text
Git commit: 0e7eacb
Worker: ejda3
Cloudflare version: 42
Worker URL: https://ejda3.medlemin065.workers.dev
```

## سياسة الإصدار

- استخدم commits صغيرة وواضحة.
- اكتب سبب التغيير بدل وصف عام مثل `update files`.
- لا تعتبر الإصدار منشورًا حتى يظهر Deployment ناجحًا في Cloudflare.
- لا تعتبر نجاح CI دليلًا على نجاح النشر.
- حدّث هذه الوثيقة أو سجل التغييرات عند التغييرات التشغيلية أو الأمنية.

## مراحل الإصدار

### قبل الدمج

```bash
bun install --frozen-lockfile
bun run verify
git diff --check
```

راجع:

- الصلاحيات وRLS.
- متغيرات البيئة.
- حالات الخطأ.
- التوافق مع Netlify وCloudflare.
- الوثائق وخطة التراجع.

### بعد الدمج

راقب Workflows التالية:

- `CI`.
- `Verify application`.
- `Deploy to Cloudflare Workers`.

ثم تحقق من:

```bash
curl -I https://ejda3.medlemin065.workers.dev
```

وتحقق من Cloudflare Observability وعدم وجود أخطاء نشطة.

## التراجع Rollback

لا تحذف النسخة السابقة. حدّد آخر version سليم من Cloudflare Deployments، ثم نفّذ التراجع من Dashboard وفق سياسة الحساب. بعد التراجع:

1. اختبر HTTP 200.
2. اختبر مسار Auth.
3. اختبر الوظيفة التي سببت الحادث.
4. سجّل سبب التراجع.
5. افتح إصلاحًا منفصلًا بدل إعادة نشر التغيير غير الموثوق.

## سجل التغيير

لكل إصدار مهم، سجّل:

```markdown
## YYYY-MM-DD — commit — Worker version

### أضيف

### تغير

### أصلح

### الأمن والصلاحيات

### الاختبارات

### القيود المعروفة

### التراجع
```

## الإصدارات المعلقة

حتى تكتمل مصادقة GitHub مع Cloudflare، قد ينجح CI وVerify بينما يفشل Deploy. يجب عدم تسمية هذه الحالة إصدارًا آليًا مكتملًا. المطلوب هو إضافة:

```text
CLOUDFLARE_API_TOKEN
CLOUDFLARE_ACCOUNT_ID
```

إلى GitHub Actions Secrets ثم إعادة تشغيل Workflow النشر.

## المسؤوليات

| الدور                | المسؤولية                             |
| -------------------- | ------------------------------------- |
| المطور               | الكود والاختبارات ووصف التغيير        |
| مراجع Pull Request   | مراجعة الأثر والمنطق والصلاحيات       |
| مسؤول التشغيل        | التحقق من النشر والسجلات والتراجع     |
| مسؤول قاعدة البيانات | مراجعة migrations وRLS والدوال        |
| مالك المنتج          | قبول الأثر الوظيفي والتغييرات المرئية |

## Definition of Done للإصدار

الإصدار مكتمل فقط عندما:

- ينجح CI.
- ينجح Verify.
- ينجح Deploy أو تكون الحالة معلّمة صراحة كمعلقة.
- يعمل الرابط الإنتاجي.
- لا توجد أخطاء Runtime نشطة.
- تم تحديث الوثائق ذات الصلة.
- تم تسجيل commit وWorker version.
- توجد خطة تراجع.

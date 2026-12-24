# الخدمات والصلاحيات والتكاملات — TIMINIT

## خريطة الخدمات

تتبع المنصة سياسة الخدمات المجانية فقط. راجع [سياسة الخدمات المجانية](free-tier-policy-ar.md) قبل إضافة أي مورد جديد.

```text
المستخدم
  ↓
واجهة TIMINIT
  ↓
Cloudflare Worker: ejda3
  ├─ Supabase Auth
  ├─ Supabase REST/RPC
  └─ سجل الأخطاء والمراقبة

GitHub main
  └─ GitHub Actions
       ├─ CI
       ├─ Verify application
       └─ Deploy to Cloudflare Workers

Netlify
  └─ bun run build → dist/client
```

## الحسابات والموارد المعتمدة

| الخدمة            | المورد                                    | الاستخدام                |
| ----------------- | ----------------------------------------- | ------------------------ |
| GitHub            | `medlemin663/Ejda3` / `main`              | المصدر وعمليات CI/CD     |
| Supabase          | `jlnkknirtzpegoeoefva`                    | قاعدة البيانات والمصادقة |
| Cloudflare        | الحساب `a94f7c68d9817ed9c7a84d4dd7671e86` | Worker والنشر            |
| Cloudflare Worker | `ejda3`                                   | النشر الحالي             |
| Netlify           | `ejda3.netlify.app`                       | مسار استضافة قائم        |

## الصلاحيات المطلوبة

### GitHub Actions

يستخدم Workflow النشر أقل صلاحية لازمة لقراءة المستودع:

```yaml
permissions:
  contents: read
```

الأسرار المطلوبة في Repository Actions Secrets هي:

```text
CLOUDFLARE_API_TOKEN
CLOUDFLARE_ACCOUNT_ID
```

لا تطبع هذه القيم في السجل ولا تضعها في ملفات المشروع.

### Cloudflare API Token

يجب أن يملك التوكن صلاحية الحساب التالية فقط للنشر:

```text
Workers Scripts: Edit
```

أو الصلاحية المكافئة `Workers Scripts Write`. لا تستخدم Administrator Token للنشر الآلي.

### Cloudflare Worker Secrets

الأسرار الحالية داخل Worker:

```text
SUPABASE_URL
SUPABASE_PUBLISHABLE_KEY
```

المفتاح القابل للنشر يمكن استخدامه مع RLS، لكنه ليس بديلًا عن التحقق من الصلاحيات. لا تضف `SUPABASE_SERVICE_ROLE_KEY` إلى المتصفح أو متغيرات `VITE_`.

## مسار النشر

عند وصول Push إلى `main`:

1. يبدأ CI.
2. يبدأ Verify application.
3. يبدأ Deploy to Cloudflare Workers.
4. يتم تثبيت الاعتماديات بـ `bun install --frozen-lockfile`.
5. يتم تشغيل `bun run verify`.
6. يتم تشغيل `bun run deploy` إذا كانت أسرار Cloudflare متاحة.

إذا فشل النشر مع `No authentication token found`، فالمشكلة في سر GitHub وليس في البناء أو Supabase.

## تغيير الصلاحيات بأمان

قبل منح أي صلاحية:

- حدّد الخدمة والمورد والعملية المطلوبة.
- امنح أقل صلاحية ممكنة.
- اختبر العملية بحساب غير إداري عند الإمكان.
- سجّل سبب التغيير ووقت تنفيذه.
- راجع الصلاحية بعد انتهاء الحاجة إليها.

لا تمنح دورًا إداريًا في الواجهة اعتمادًا على قيمة يرسلها العميل. يجب أن تفرض Supabase RLS والدوال الخادمية الصلاحية.

## التحقق من التكامل

```bash
curl -I https://ejda3.medlemin065.workers.dev
curl -I https://ejda3.netlify.app
```

ويجب أيضًا التحقق من:

- نجاح `CI`.
- نجاح `Verify application`.
- ظهور نشر ناجح في Cloudflare Deployments.
- عدم وجود أخطاء نشطة في Cloudflare Observability.
- نجاح `/auth/v1/health` في Supabase.

## ما ليس مطلوبًا حاليًا

لا يحتاج التكامل الحالي إلى Containers أو Domains مخصصة أو Workers Build configuration مستقل؛ Workflow الموجود في GitHub يكفي للنشر بعد إضافة سر Cloudflare. لا يتم إنشاء هذه الموارد لأنها قد تتطلب خطة مدفوعة أو تغيير DNS.

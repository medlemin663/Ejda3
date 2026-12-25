# تكامل GitHub وCloudflare وVercel وSupabase

## الحالة المعتمدة

| الخدمة     | الوظيفة                   | الحالة                                                |
| ---------- | ------------------------- | ----------------------------------------------------- |
| GitHub     | المصدر وPull Requests وCI | مربوط بالمستودع `medlemin663/Ejda3` وفرع `main`       |
| Cloudflare | النشر الإنتاجي الأساسي    | Worker `ejda3` على `workers.dev`                      |
| Vercel     | Preview ومسار نشر بديل    | مشروع `ejda3` مربوط بمستودع GitHub                    |
| Supabase   | Auth وPostgreSQL وRLS     | المشروع `jlnkknirtzpegoeoefva` بحالة `ACTIVE_HEALTHY` |

## مسار التغيير

```text
GitHub Pull Request
  → CI وVerify
  → Vercel Preview للمراجعة
  → مراجعة الكود والتكامل
  → دمج main
  → Cloudflare Worker Production
  → Smoke لـ Cloudflare وNetlify وSupabase Auth
```

Vercel ليس قاعدة بيانات ولا بديلًا عن Cloudflare في الإنتاج الحالي؛ دوره الأساسي Preview ومسار نشر بديل قابل للتحقق.

## إعداد Vercel

الإعداد محفوظ في `vercel.json` حتى لا يعتمد التكامل على إعداد مخفي في لوحة Vercel:

- Install: `bun install --frozen-lockfile`
- Build: `VERCEL=1 bun run build`
- Framework: `tanstack-start`
- Output: `.vercel/output`

يستخدم مسار Vercel محول `nitro` بشكل مشروط داخل `vite.config.ts`، بينما تبقى محولات Cloudflare وNetlify منفصلة؛ لذلك ينتج Vercel Serverless Function متوافقة مع TanStack Start بدل إخراج `dist` الثابت غير الكافي لتشغيل وظائف الخادم.

متغيرات Supabase موجودة في Vercel للإنتاج وPreview والتطوير:

```text
SUPABASE_URL
VITE_SUPABASE_URL
SUPABASE_PUBLISHABLE_KEY
VITE_SUPABASE_PUBLISHABLE_KEY
```

لا تُضاف `SUPABASE_SERVICE_ROLE_KEY` إلى Vercel أو الواجهة.

## إعداد Cloudflare عبر GitHub

Workflow النشر هو `.github/workflows/cloudflare-deploy.yml`، ويعمل عند الدفع إلى `main` أو يدويًا. يحتاج فقط إلى أسرار GitHub التالية:

```text
CLOUDFLARE_API_TOKEN
CLOUDFLARE_ACCOUNT_ID
```

التوكن يجب أن يكون محدود الصلاحيات ومخصصًا للحساب، ولا يوضع في الكود أو Vercel أو سجلات CI. إذا غاب، يفشل Workflow مبكرًا بدل الادعاء بنجاح النشر.

## فحوصات التكامل

نفّذ:

```bash
bun run verify
bun run smoke
```

النتيجة المتوقعة:

- Worker: `200`.
- Netlify: `200`.
- Supabase Auth: `401` دون مفتاح مصادقة، أو `200` مع مفتاح Publishable صالح.
- Vercel: Preview ناجح من Pull Request بعد اكتمال البناء.

## القيود الحالية

Cloudflare مربوط بالمستودع، لكن النشر الآلي لا يكتمل قبل إضافة `CLOUDFLARE_API_TOKEN` إلى GitHub Actions Secrets. هذا سر خارجي لا يمكن إنشاؤه بأمان داخل المستودع.

كما أن Vercel وCloudflare مساران للنشر، وليس من المطلوب نشر الإنتاج إلى المنصتين في الوقت نفسه. Cloudflare هو الإنتاج الأساسي، وVercel هو Preview أو بديل قابل للتحقق.

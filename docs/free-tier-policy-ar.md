# سياسة الخدمات المجانية — TIMINIT

## القرار

تعمل TIMINIT حاليًا باستخدام الخدمات المجانية فقط. لا يتم تفعيل أي خطة مدفوعة أو إنشاء مورد يترتب عليه اشتراك أو رسوم استخدام دون موافقة منفصلة.

## الموارد المسموح بها

| الخدمة             | الاستخدام المجاني الحالي                                          |
| ------------------ | ----------------------------------------------------------------- |
| GitHub             | المستودع وGitHub Actions ضمن حدود الخطة                           |
| Supabase           | المشروع الإنتاجي الحالي ضمن حدود الخطة المجانية                   |
| Vercel             | المشروع المستقل `ejda3`؛ حد النشر اليومي يمنع نشرًا إنتاجيًا جديدًا |
| Cloudflare Workers | Worker `ejda3` وعنوان `workers.dev` ضمن المتاح المجاني؛ Builds ينشر `main` مباشرة حاليًا |
| Netlify            | الاستضافة الحالية على `ejda3.netlify.app` ضمن حدود الخطة المجانية |

## الموارد غير المفعلة

لا يتم استخدام ما يلي في الخطة المجانية الحالية:

- Cloudflare Workers Paid.
- Cloudflare Containers.
- Supabase Staging Branch المدفوع.
- شراء نطاقات جديدة أو إضافة نطاقات مخصصة جديدة. النطاق الحالي `timinitt.ink` قائم ولا يُغيّر دون موافقة.
- خدمات خلفية طويلة التشغيل أو خوادم مخصصة.

## عناوين التشغيل الحالية

```text
Cloudflare Worker:
https://ejda3.medlemin065.workers.dev

Netlify project:
https://ejda3.netlify.app
Commercial domain (intended primary host):
https://timinitt.ink

Vercel (independent project):
https://ejda3.vercel.app

Supabase:
https://jlnkknirtzpegoeoefva.supabase.co
```

## قيود الخطة المجانية

يجب تصميم الوظائف لتناسب حدود الخطة المجانية. استخدم Pagination، وقلل الاستعلامات المتكررة، وتجنب المعالجة الطويلة، ولا تنشئ Jobs أو Containers مستمرة.

عند الحاجة إلى وظيفة غير مناسبة للخطة المجانية، يجب وضعها في حالة `pending` وتوثيق سببها بدل إنشاء بديل مدفوع أو وهمي.

## النشر

يبقى نشر Cloudflare عبر GitHub Actions مجانيًا من ناحية البنية، لكنه يحتاج سر API صالحًا في GitHub:

```text
CLOUDFLARE_API_TOKEN
CLOUDFLARE_ACCOUNT_ID
```

وجود هذا السر لا يعني تفعيل خطة مدفوعة؛ المطلوب من التوكن هو نشر Worker الحالي فقط.

## تغيير السياسة

أي انتقال إلى Workers Paid أو Containers أو Staging أو نطاق مخصص يتطلب:

1. تحديد المورد والسبب.
2. تقدير التكلفة.
3. موافقة صريحة.
4. إعداد حدود إنفاق ومراقبة.
5. تحديث هذه الوثيقة وسجل التغييرات.

## تحديث رصيد Netlify (2026-12-25)

رصيد حساب Netlify فارغ حاليًا، وتوقفت محاولة النشر على الموقع الحالي برسالة `Skipped due to account credit usage exceeded`. لا يغيّر هذا شيئًا في DNS أو في الموقع الحالي. سجل Cloudflare Workers Builds يثبت أن البناء والنشر المباشر من `main` ما زالا مفعّلين، وهو مسار مستقل يتجاوز `scripts/safe-release.mjs`. أما GitHub Actions الآمن فيتوقف عند غياب سرّي Cloudflare. يجب توحيد المسارين قبل اعتبار بوابة النشر الآمن حاكمة لكل الإنتاج. تبقى Netlify وVercel ضمن مصفوفة الرصد في `bun run smoke` إلى أن تُستأنف حدودهما المجانية. لا تنشئ موقعًا بديلًا على أي منصة لتعويض الرصيد.

# Part 04 — Database Core (مسودة مرجعية)

> **تنبيه:** هذه مسودة مرجعية معزولة داخل `drafts/`، وليست جزءًا من المنصة المنشورة. المنصة الحالية تعتمد على Supabase SQL migrations في `supabase/migrations/` ومخطط Drizzle في `drizzle/schema.ts`، ولا تستخدم Prisma. لا تدمج أي ملف من هذه المسودة مع المخطط الحالي.

## الحالة

- الحالة: بانتظار رفع ملفات المسودة الأصلية (`schema.prisma` و`supplement.prisma` و`supplement-4.prisma` و`migrations/` وملفات `src/` المرافقة).
- عند وصول الملفات، تُوضع هنا بنفس بنيتها الأصلية فقط، داخل هذا المجلد.

## المحتويات المتوقعة

- `packages/database/prisma/schema.prisma` — النواة (12 نموذجًا بحسب شرح المسودة الأصلي)
- `packages/database/prisma/schema/supplement.prisma` — Notification وDelivery وFreight وCommission
- `packages/database/prisma/schema/supplement-4.prisma` — Category وListing وRfq وFreightTruck وReadyCargo
- `packages/database/prisma/migrations/` — مجلدات الترحيل الثلاثة المذكورة في الشرح الأصلي
- `packages/database/src/prisma.service.ts` و`index.ts`
- `packages/database/package.json` و`tsconfig.json`

## الفروقات عن المنصة الحالية

| المسودة | المنصة الحالية (Ejda3) |
| --- | --- |
| Prisma ORM وملفات `.prisma` | Supabase SQL migrations وDrizzle schema |
| نماذج مثل Tenant وTrip وBooking | جداول وسياسات RLS في migrations الحالية |
| هيكل `packages/database/` | هيكل `supabase/` و`drizzle/` و`src/` |

## كيف تستفيد منها المنصة

- استخراج الحقول والعلاقات وقواعد العمل المفيدة (مثل الشحن والعمولات والتصنيفات) كمرجع تصميم.
- إعادة تنفيذ المفيد منها لاحقًا بـ Supabase SQL migrations مراجعة ومختبرة، في تغييرات مستقلة.
- ممنوع النسخ المباشر إلى `supabase/migrations/` أو `drizzle/` دون مراجعة أمنية وموافقة صريحة.

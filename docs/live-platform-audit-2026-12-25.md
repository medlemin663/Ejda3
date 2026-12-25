# تقرير إعادة التدقيق الحي — TIMINIT

تاريخ الفحص: 25 ديسمبر 2026، 13:35 UTC.
نوع الفحص: قراءة فقط من GitHub والمنصات المرتبطة.

## مرجع المصدر

- `main` عند `5cc9a15dda7c61e4e1b67ec4f32b1484c4beabeb`.
- لا توجد PR مفتوحة قبل PR #52.
- فحوص `CI` و`Verify` على `main` ناجحة.

## GitHub Actions

- فشل نشر Worker في GitHub Actions بسبب غياب سرّي Cloudflare.
- السرّان المطلوبان: `CLOUDFLARE_API_TOKEN` و`CLOUDFLARE_ACCOUNT_ID`.
- فحص Smoke التابع لهذا المسار تم تخطيه.

## Cloudflare Workers Builds

- آخر بناء للالتزام `5cc9a15` نجح.
- أمر البناء: `bun run build`.
- أمر النشر: `npx cf deploy --prebuilt`.
- الإصدار المنشور: `65e59a8c-20cf-466f-a765-88fb07dfd78e`.
- نسبة الإصدار المنشور: 100% من حركة Worker.
- `auto_build_enabled=true` والفرع المتصل هو `main`.
- هذا المسار يتجاوز بوابة `release:safe` في GitHub Actions.
- لا بد من توحيد مساري النشر قبل اعتماد البوابة الآمنة كحاجز إنتاجي.

## Netlify وVercel

- Netlify ينشر حاليًا commit `91d85c4` من 22 ديسمبر.
- رصيد Netlify يمنع نشر نسخة أحدث.
- أحدث نشر Vercel إنتاجي فشل على commit `f91fc86`.
- آخر نشر Vercel إنتاجي ناجح ظاهر هو commit `0324db4`.
- آخر معاينة Vercel لفرع PR #50 جاهزة، لكنها ليست نشرًا إنتاجيًا.
- Vercel ما زال يربط `timinitt.ink` و`www.timinitt.ink`.
- إعداد Vercel يحوّل apex إلى www، خلاف النطاق الأساسي المقصود.
- Netlify يعرض `timinitt.ink` كنطاق الموقع الأساسي.
- توجد أربعة سجلات A proxied في Cloudflare للاسمين.
- لم يتم تعديل DNS أو ربط النطاقات.

## Supabase

- سجل الإنتاج: 26 migration.
- ملفات المصدر: 24 migration.
- أربع migrations إنتاجية مفقودة من المستودع.
- هجرتان في المصدر غير مطبقتين على الإنتاج.
- جداول public: 50 من 50 مع RLS.
- لا توجد نتائج Advisor حرجة في الفحص الحالي.
- توجد 30 ملاحظة تحذير لدوال SECURITY DEFINER.
- توجد 83 ملاحظة فهرس غير مستخدم بمستوى INFO.
- لم تنفذ أي أوامر DDL أو DML أو migrations.


## Bootstrap security finding

- `bootstrap_super_admin()` is executable by authenticated users.
- Its email check used a nullable `<>` comparison.
- A NULL email could bypass that eligibility check.
- Production currently has zero auth users and zero role rows.
- This is a latent first-user privilege-escalation risk.
- `respond_listing_offer()` also lacked an explicit auth identity guard.
- `place_order()` accepted SQL NULL in its JSON item validation.
- Source-only fixes and negative PostgreSQL tests are in PR #53.
- No production role or function was changed.

## TypeScript والبناء

- `typescript-7` يوفر أمر `tsc` بالإصدار 7.1.2.
- واجهة TypeScript 6 متاحة لأدوات ESLint باسم `tsc6`.
- هذا هو أسلوب التشغيل الجانبي المقصود وليس تناقضًا.
- بناء Cloudflare الأخير أظهر تحذير sourcemap واحدًا غير حاجب.

## بقايا أداة البناء القديمة

- أزيل ملف metadata غير المستخدم `.lovable/project.json`.
- أضيف `.lovable/` إلى `.gitignore`.
- بقيت رسالتا خطأ قديمتان في ملفي Supabase المولّدين.
- النص القديم هو `Connect Supabase in Lovable Cloud`.
- لم أعدل الملفين لأنهما معلّمان كملفين مولّدين تلقائيًا.

## حدود هذا التدقيق

- لا يثبت هذا الفحص اكتمال جميع مسارات العمل الوظيفية.
- لا تُطبق migrations قبل استعادة الملفات الأربعة ومقارنة المخطط.
- لا تُغيّر DNS أو إعدادات النشر دون موافقة صريحة.
- لا تُنشأ موارد مدفوعة أو مشاريع بديلة.

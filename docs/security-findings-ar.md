# سجل النتائج والتنبيهات

## السجل الدائم

الملف `docs/security-findings.json` هو سجل النتائج المعتمد في هذه المرحلة. كل تغيير يمر عبر Git commit وPull Request، فيحفظ التاريخ والمراجعة والمرجع البرمجي.

## صيغة النتيجة

عند إضافة نتيجة، يجب أن تتضمن:

- `id`: معرفاً ثابتاً لا يتغير عند تحديث النتيجة.
- `title` و`description`: وصفاً واضحاً بلا أسرار أو بيانات شخصية.
- `severity`: critical أو high أو medium أو low أو info.
- `status`: open أو triaged أو in_progress أو fixed أو accepted أو false_positive.
- `source`: GitHub أو Cloudflare أو Vercel أو Supabase أو manual.
- `environment`: local أو preview أو staging أو production.
- `detectedAt` و`updatedAt`: توقيت UTC.
- `commitSha` و`evidenceUrl`: مرجع قابل للتحقق.
- `reproduction` و`remediation`: خطوات إعادة الإنتاج والإصلاح.
- `owner`: الفريق المسؤول، لا بيانات شخصية.

## قواعد

- المصفوفة الفارغة تعني أنه لم تُسجل نتائج في هذا الملف، ولا تعني عدم وجود ثغرات.
- لا تضف أي أسرار أو access tokens أو بيانات مستخدمين إلى هذا الملف.
- لا تغلق نتيجة دون دليل اختبار بعد الإصلاح.
- التغييرات تتم عبر Pull Request؛ لا تُكتب مباشرة من واجهة المتصفح في مستودع Git.
- تاريخ Git هو سجل التغييرات، وليس بديلاً عن سجل أحداث تشغيلي غير قابل للتلاعب.

## حدود التكامل الحالي

تم توصيل فحوص commit الحالي على GitHub main للقراءة فقط. لم تُوصل بعد تنبيهات Dependabot/Code Scanning، أو سجلات Cloudflare وVercel وSupabase. تتطلب هذه الخدمات موصلات وأذونات منفصلة وأسراراً مخزنة في الخادم فقط. لا تُعرض حالة «سليم» عند غياب مصدر البيانات.

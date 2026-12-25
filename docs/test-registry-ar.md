# سجل الاختبارات والأدلة

**قاعدة:** هذا السجل يميز بين الاختبارات الموجودة في المستودع وبين نتيجة تشغيلها على commit بعينه. لا توجد نتيجة تشغيل ضمن هذا الملف ما لم يُذكر رقم workflow/commit وتاريخ واضح.

## 1. أوامر الاختبار المعتمدة في package.json

| الأمر | ما يفحصه | ما لا يثبته |
|---|---|---|
| `bun run typecheck` | TypeScript static checking | سلوك runtime أو SQL |
| `bun run lint:strict` | ESLint دون تحذيرات | صحة المتطلبات التجارية |
| `bun run format:check` | تنسيق Prettier | صحة المنطق |
| `bun run test:ci` | Vitest suite | تكامل قاعدة البيانات الحية ما لم تُكتب اختبارات لذلك |
| `bun run verify` | check ثم build وفق scripts | سلامة DNS/production أو migrations |
| `bun run smoke` | فحص HTTP وأصول حسب `scripts/smoke-check.mjs` | جميع مسارات الاستخدام والصلاحيات |

## 2. الاختبارات الموجودة في شجرة main التي فُحصت

| الملف | النطاق الظاهر من الاسم | المطلوب من المهندس |
|---|---|---|
| `src/test/app-routing.test.tsx` | توجيه التطبيق | مراجعة assertions والمسارات المحمية |
| `src/test/commission.test.ts` | منطق عمولة | إضافة حالات حدية/عكس/تكرار |
| `src/test/deploy-config.test.ts` | عقد إعداد النشر | الحفاظ على مصفوفة الاستضافات |
| `src/test/format.test.ts` | تنسيق/عرض القيم | تغطية العملات والأرقام المحلية |
| `src/test/pwa-assets.test.ts` | ملفات PWA | اختبار المحتوى والروابط |
| `src/test/routing-coverage.test.tsx` | تغطية المسارات | تأكيد الحماية والحالات |
| `src/test/setup.ts` | إعداد Vitest | لا يعد اختباراً بحد ذاته |

هذه قائمة جرد للملفات، وليست إثباتاً أن كل مجال تجاري لديه تغطية كافية. اقرأ test cases نفسها قبل تحديد التغطية.

## 3. سجل التنفيذ

أضف صفاً جديداً لكل تشغيل مهم؛ لا تستبدل السجلات السابقة.

| التاريخ UTC | Commit SHA | البيئة | الأمر/Workflow | النتيجة | الدليل/الرابط | ملاحظات |
|---|---|---|---|---|---|---|
| 2026-12-25 | `main` عند إنشاء فرع الوثائق: `3af4a55f8393d6268abea78c4ccf7c08a5910be0` | GitHub source inspection | جرد الملفات فقط | ليس اختباراً | شجرة GitHub | لا يثبت نجاح test suite |

## 4. مصفوفة الاختبارات المطلوبة حسب المجال

| المجال | Unit | DB integration | RLS/authorization | E2E / manual |
|---|---|---|---|---|
| Auth/session | parsing/validation | session lifecycle | مستخدم مجهول/مستخدم آخر | تسجيل/استعادة |
| Organizations | role mapping | membership constraints | عزل نشاط A عن B | إنشاء نشاط ودعوة موظف |
| Market/orders | totals/stock | order transaction | ملكية متجر/طلب | طلب كامل وإلغاء |
| Services/booking | availability rules | منع التداخل بالتزامن | عميل/مزود | حجز وتغيير موعد |
| Rental | date overlap | قفل فترة أصل | مالك/مستأجر | تسليم وإرجاع |
| Transport | capacity/pricing | مقعد واحد لعمليتين متزامنتين | شركة/راكب | حجز/إلغاء/صعود |
| Operations | state transition | event persistence | actor authorization | دورة حياة كاملة |
| Ledger/commission | arithmetic | double-entry atomicity | منع تعديل القيود | تحصيل/إقفال/استرداد |
| Points/referrals | eligibility | dedupe/reversal | منع التلاعب | عملية مؤهلة واحدة |
| Notifications | template/retry | outbox/dedupe | خصوصية المستلم | تأكيد مزود |
| Storage | type/size validation | signed URL | مالك الملف | رفع/قراءة/انتهاء الرابط |
| Admin/support | decision rules | audit log | MFA/role checks | معالجة تذكرة |

## 5. حالات مالية حرجة يجب تغطيتها

- تحصيل جزئي ثم تحصيل بقية المبلغ.
- إعادة إرسال نفس طلب التحصيل (idempotency).
- محاولتان متزامنتان لإقفال العمولة.
- استرداد كامل أو جزئي بعد الإقفال.
- عكس القيود دون حذفها.
- التحقق من توازن المدين والدائن لكل عملة.
- عدم تأهيل إحالة أو نقاط مرتين للعملية ذاتها.
- إلغاء عملية قبل وبعد التحصيل.
- فشل trigger أو RPC والتأكد من rollback ذري.

## 6. حالة اختبارات قاعدة البيانات

لا تعتبر migration مختبرة لمجرد نجاح typecheck أو build أو وجودها في المستودع. اختبار SQL يحتاج PostgreSQL معزولاً، ويفضل نسخة schema/fixtures آمنة، ويشمل إنشاء البيانات وسياسات RLS والدوال والمشغلات والتزامن. لا تنشئ فرع Supabase مدفوعاً لهذا الغرض دون موافقة. إذا لم تتوفر بيئة مجانية معزولة، سجل الاختبار «غير منفذ» بدلاً من الادعاء بالنجاح.

## 7. نموذج سجل حالة اختبار

```markdown
### TEST-ID: <المجال-السيناريو>
- التاريخ UTC:
- Commit:
- البيئة:
- المتطلبات السابقة:
- خطوات التنفيذ:
- النتيجة المتوقعة:
- النتيجة الفعلية:
- الأدلة/السجلات:
- Passed / Failed / Blocked / Not Run:
- السبب/المخاطر:
- رابط issue أو PR:
```

## 8. بوابة قبول التغيير

- [ ] اختبار regression للحالة المصححة.
- [ ] اختبار صلاحيات/ملكية إن تغير الوصول.
- [ ] اختبار SQL/RLS على بيئة معزولة إن تغيرت قاعدة البيانات.
- [ ] typecheck + lint + format + tests + build حسب الأثر.
- [ ] Smoke على preview عند توفره.
- [ ] توثيق الفحوص التي تعذرت.
- [ ] لا نشر إنتاجي ولا migration إنتاجية دون موافقة.


## 9. التدقيق الذاتي المولد

يشغّل الأمر `bun run docs:audit` جرداً ثابتاً للمستودع، ويولد `docs/generated/repository-inventory.json` و`docs/generated/platform-audit.md`. ويقارن `bun run docs:audit:check` الناتج بالنسخة المحفوظة. تقرير CI يرفع كـartifact، كما أن التشغيل اليومي/اليدوي يقترح تحديثاً عبر PR منفصل. راجع [شرح التوثيق الذاتي](self-updating-audit-ar.md).

هذا الجرد لا يعوض اختبارات السلوك أو RLS أو SQL أو التحقق الحي. لا تقرأ مؤشرات المطابقة الاسمية على أنها code coverage.

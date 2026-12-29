# تدقيق المنصة وقاعدة البيانات — 29 ديسمبر 2026

## النطاق والمنهج

تمت مراجعة فرع GitHub `fix/ar-accessibility-counts-2026-12-29` وسجل migrations، ثم إجراء استعلامات قراءة فقط على مشروع Supabase المرتبط. لم تُنفذ أي كتابة أو DDL على قاعدة الإنتاج، ولم تُنشأ بيئة مدفوعة أو يُنفذ نشر.

**المشروع الحي:** PostgreSQL 17.12.0.002، الحالة `ACTIVE_HEALTHY`، المنطقة `eu-north-1`.

## فحص الاستضافة والنطاق — قراءة فقط

- `https://ejda3.vercel.app/` و`https://ejda3.medlemin065.workers.dev/` أعادا صفحة TIMINIT ومحتوى الكتالوج عند الفحص.
- Netlify branch preview `6b33adc1bec9818cd20dc8e3` بحالة ready يعرض صفحة TIMINIT والكتالوج. هذا preview مبني على commit `df7fadc` وليس أحدث commit الحالي.
- نشر Netlify الإنتاجي الحالي هو `6b29c11712edb796006ca54d`، من فرع `main` وcommit `91d85c4` بتاريخ 22 ديسمبر. أحدث محاولة production بتاريخ 29 ديسمبر تم تخطيها برسالة `Skipped due to account credit usage exceeded`.
- الفحص الحي لـ`https://timinitt.ink/` و`main--ejda30.netlify.app` يعرض صفحة خطأ «تعذر تحميل الصفحة» رغم HTTP 200؛ نطاق `timinitt.ink` يعرض أيضاً واجهة Netlify الافتراضية. لذلك لا تُعد الصفحة الرئيسية على النطاق التجاري جاهزة للمستخدمين حالياً.
- إعدادات Netlify تحتوي `SUPABASE_URL` و`SUPABASE_PUBLISHABLE_KEY`، ولا تحتوي `SUPABASE_SERVICE_ROLE_KEY`. هذا المفتاح مطلوب في `client.server.ts` لبعض العمليات الموثوقة مثل إنشاء موافقات النقاط وتوقيع روابط الوسائط؛ لم يُضف لأن قيمته سرية وتتطلب موافقة/إعداداً آمناً من مالك المشروع.
- Cloudflare DNS يعرض أربعة سجلات A كلها Proxied: سجلان للجذر `timinitt.ink` وسجلان لـ`www.timinitt.ink`. الجذر يشير إلى `18.208.88.157` و`98.84.224.111`، بينما www يشير إلى `13.52.188.95` و`52.52.192.191`. لم تُعدّل أي سجلات؛ يلزم مراجعة توحيد www مع الوجهة الحالية إذا كان مطلوباً استخدامه.
- لم يبدأ نشر جديد أو تعديل DNS أو إعدادات Netlify؛ تم احترام قيد عدم استهلاك رصيد Netlify قبل تزويده بالرصيد والموافقة.

## النتائج الحية المؤكدة

- جداول public: **51**؛ جميعها مفعّل عليها RLS.
- جداول public دون RLS: **0**.
- دوال SECURITY DEFINER في public: **42**.
- دوال SECURITY DEFINER القابلة للتنفيذ من anon: **1**.
- دوال SECURITY DEFINER القابلة للتنفيذ من authenticated: **32**.
- دوال SECURITY DEFINER دون search_path: **0**.
- تحذير كلمات مرور مسربة: **1**؛ الحماية معطلة في Auth.
- تحذير مفاتيح خارجية غير مفهرسة: **1**؛ `business_referrals.referrer_business_id`.
- فهارس غير مستخدمة: **85**؛ مستوى INFO، ولا تحذف دون بيانات استخدام.

### DB-SEC-01 — دالة trigger مكشوفة كـ SECURITY DEFINER

Supabase Advisor أكد أن `public.protect_business_referral()` قابلة للتنفيذ من `anon` و`authenticated`. الفحص الحي أظهر ACL يتضمن PUBLIC وanon وauthenticated، وأن الدالة SECURITY DEFINER.

مراجعة التعريف أظهرت أن الدالة لا تنفذ إلا حماية حقول الإحالة وتحديث `updated_at`، ولا تحتاج صلاحيات مرتفعة. لذلك أُعدّت migration مقترحة لتحويلها إلى SECURITY INVOKER وسحب EXECUTE من أدوار API، مع اختبار يحافظ على عمل trigger. **لم تطبق على الإنتاج.**

### DB-SEC-02 — تحذيرات 32 دالة SECURITY DEFINER

Supabase Advisor يعرض 32 دالة قابلة للتنفيذ من authenticated. جرى فرز أولي لتعريفاتها الحية: جميعها تحتوي على فحص هوية أو تحقق ملكية؛ دالة `advance_queue` لا تستدعي `auth.uid()` مباشرة، لكنها تتحقق من ملكية النشاط عبر `is_business_owner()` التي تربط النشاط بالمستخدم الحالي. هذا يقلل الاشتباه لكنه لا يغني عن مراجعة منطق كل دالة واختبار إساءة الاستخدام.

الأسماء التي شملها الفرز:

- `advance_queue`
- `book_appointment`
- `book_rental`
- `book_trip`
- `bootstrap_super_admin`
- `can_manage_brokerage_public_offer`
- `cancel_queue_ticket`
- `close_deal_commission`
- `create_business_with_referral`
- `execute_point_transfer`
- `get_brokerage_listing_base_price`
- `grant_staff_role`
- `has_role`
- `hide_notification`
- `is_business_owner`
- `join_queue`
- `mark_all_notifications_read`
- `mark_notification_read`
- `place_order`
- `protect_business_referral`
- `record_cash_collection`
- `record_cash_refund`
- `request_brokerage_promotion`
- `request_point_redemption`
- `resolve_point_recipient`
- `respond_brokerage_proposal`
- `respond_listing_offer`
- `respond_support_ticket`
- `review_point_redemption`
- `set_brokerage_offer_active`
- `submit_brokerage_proposal`
- `transition_operation`

لا يوصى بسحب EXECUTE جماعياً؛ كثير من هذه الوظائف هي RPC مقصودة للمستخدم المسجل وتطبق التفويض داخل الدالة.

### DB-PERF-01 — فهرس مفتاح أجنبي ناقص

Advisor أكد غياب فهرس على `business_referrals.referrer_business_id`. أضيف اقتراح فهرس جزئي في migration محلية غير مطبقة. لا يُتوقع أن يغير سلوك البيانات.

### DB-AUTH-01 — حماية كلمات المرور المسربة معطلة

Advisor أكد أن حماية كلمات المرور المخترقة غير مفعلة في Supabase Auth. هذا إعداد على مستوى خدمة Auth ولا يمكن تغييره عبر migration SQL. يلزم تفعيله من إعدادات Auth بعد التحقق من متطلبات الخطة وسياسة كلمة المرور وموافقة صاحب المشروع.

### DB-BOOK-01 — قيود منع تداخل الحجوزات وسجل migrations

أثبتت إعادة التدقيق المباشر أن الإنتاج يحتوي بالفعل على قيدي exclusion باسم `no_overlapping_appointments` و`no_overlapping_rentals`، يغطيان فترات `[)` وحالات الحجز النشطة، ولم يُعثر على تداخلات نشطة. لذلك الحماية موجودة في قاعدة الإنتاج، ولا يصح وصفها بأنها غائبة. الخلل المتبقي هو أن القيدين غير مسجلين في `supabase_migrations.schema_migrations`، ما يسبب انجرافاً بين المخطط الحي وسجل النشر.

جُعلت migration الفرع `20261229150000_enforce_booking_no_overlap.sql` idempotent: تتعرف على القيود المكافئة، ولا تنشئ قيوداً أو فهارس مكررة، ولا تحذف الفهارس التي تملكها exclusion constraints. أضيف اختبار PostgreSQL معزول يحاكي القيود الحية ويثبت الحفاظ عليها ورفض التداخل. **لم تطبق migration على الإنتاج، ولا ينبغي إعادة تنفيذ DDL أو تسوية سجل migrations قبل مراجعة مستقلة وموافقة صريحة.**

## نتائج تحقق إضافية

- سياسة قراءة `brokerage_listings` الحية تربط `agreement.listing_id = brokerage_listings.id` بشكل صحيح؛ ملاحظة DB-02 القديمة لم تعد تنطبق.
- سياسة تحديث `businesses` الحية لا تفرض `verification_level = 1` في WITH CHECK؛ ملاحظة DB-03 القديمة لم تعد تنطبق.
- bucket `listing-media` خاص، وحد الرفع 10 MiB، وأنواع MIME محددة إلى JPEG/PNG/WebP/AVIF/GIF؛ ملاحظة غياب قيود الرفع القديمة لم تعد تنطبق.
- كل جداول public الـ51 لديها RLS؛ لا توجد جداول بلا RLS.
- فحص الصحة لم يعرض تحذيرات.
- 85 فهرساً غير مستخدم هي إشارات INFO فقط، ولا يجوز حذفها دون حركة فعلية وتحليل EXPLAIN.

## مطابقة إصدارات migrations — تمت تسويتها في الفرع

أعيدت مطابقة الإصدارات الثلاثة مع سجل Supabase الحي:

- `20261225164121_independent_business_referrals.sql`: محتوى الملف مطابق تماماً للنسخة الأصلية على `main` (Git blob SHA `18f2ecd39e017386295e476b171905afba9c6232`).
- `20261225164135_live_database_security_regressions.sql`: محتوى الملف مطابق تماماً للنسخة الأصلية على `main` (Git blob SHA `a621e2e0c5c37974b8c6dd03055a433c49bd5cc7`).
- `20261229114804_seed_demo_catalog.sql`: استعيدت النسخة الأصلية المطابقة لـ`main` (Git blob SHA `6d9066e7d21cbcbf42f9f7b79afa728335dbb0bb`) تحت رقم الإصدار المسجل في الإنتاج.

نُقلت تصحيحات الكتالوج التجريبي إلى migration مستقلة لاحقة `20261229130000_correct_demo_catalog_consistency.sql` بدلاً من تعديل migration تاريخية مطبقة. لا تعدل هذه migration جداول الرحلات القائمة، لتجنب التأثير على حجوزات محتملة. أضيف اختبار PostgreSQL معزول للتحقق من idempotency وربط السجلات، وأضيف إلى CI.

أعيد فحص سجل Supabase بعد التسوية: الإصدارات الثلاثة موجودة كما هي في سجل الإنتاج، بينما `20261229130000` غير مطبقة بعد، وهذا متوقع. **اختلاف الإصدارات الثلاثة محلول في فرع العمل، وليس في الإنتاج**. لا يزال تطبيق migrations الجديدة على الإنتاج أو تنفيذ `db push` يحتاج موافقة صريحة وفحصاً نهائياً مستقلاً.

## الحالة التنفيذية

- فحص حي للـRLS والجداول: مكتمل قراءة فقط.
- جرد SECURITY DEFINER/ACL/search_path: مكتمل قراءة فقط.
- فرز أولي لـ32 RPC: مكتمل؛ ظهرت ملاحظة حجز تداخل مؤكدة في book_appointment وbook_rental وعولجت باقتراح قيد قاعدة بيانات غير مطبق. تبقى المراجعة اليدوية التفصيلية والاختبارات السلبية لكل RPC مطلوبة.
- اقتراح hardening لدالة trigger: أضيف migration غير مطبقة.
- إضافة فهرس FK الناقص: أضيف migration غير مطبقة.
- اختبارات PostgreSQL المعزولة: نجح GitHub Actions run 52543650175 على commit b06694f، بما يشمل security regression، قيود منع تداخل المواعيد والتأجير، تصحيح الكتالوج التجريبي، hardening trigger، ترتيب أقفال تحويل النقاط، واختبار التزامن متعدد الجلسات.
- تنظيف رسائل Lovable: أضيف في عميلَي Supabase.
- تمكين leaked-password protection: لم ينفذ؛ إعداد خدمة يتطلب مراجعة وموافقة.
- اختبارات E2E للمال والحجز: لم تكتمل.
- فحص الاستضافة والنطاق: مكتمل قراءة فقط؛ Netlify production قديم وآخر deploy تم تخطيه بسبب نفاد الرصيد، والنطاق الأساسي يعرض خطأ تحميل. لا نشر أو DNS changes.
- حدث فشل CI مؤقت بعد تغيير أسماء migrations بسبب مرجع قديم في security_regression.sql؛ تم تصحيحه. Database security regression tests نجح في run 52543650175 على commit b06694f. Verify نجح في run 52543846161 على commit cf53fbb بعد تغييرات الكود؛ التغييرات اللاحقة على الفرع توثيقية فقط، وتشغيل Verify على أحدث commit التوثيقي قيد الانتظار.
- تطبيق migrations أو النشر: لم ينفذ.

## بوابات الإغلاق قبل الإنتاج

1. اجتياز Verify واختبارات PostgreSQL المعزولة.
2. استرجاع/مطابقة SQL الأصلي لكل migration version مختلف.
3. مراجعة تفصيلية واختبارات سلبية لكل RPC ذي صلاحية SECURITY DEFINER.
4. تفعيل حماية كلمات المرور المسربة بعد الموافقة.
5. اختبارات end-to-end مع حسابات اختبار لعمليات الحجز والتحصيل والاسترداد والعمولات.
6. اختبار تخزين الملفات والمراقبة والتنبيهات.
7. موافقة منفصلة وصريحة قبل أي migration على الإنتاج أو نشر.

### DB-FIN-01 — سباق تزامن في حدود تحويل النقاط (P1)

مراجعة تعريف `public.execute_point_transfer(uuid,text)` في قاعدة الإنتاج أظهرت أن الدالة كانت تحسب إجمالي التحويلات اليومية والشهرية قبل قفل صفوف حساب المرسل والمستلم. عمليتان متزامنتان من المرسل نفسه، وبموافقتين منفصلتين، يمكن أن تقرآ الإجمالي السابق نفسه ثم تنتظرا القفل وتنفذا بعده دون إعادة احتساب الحدود. هذا قد يسمح بتجاوز الحد اليومي أو الشهري رغم صحة كل عملية منفردة.

أضيفت migration مقترحة تنقل قفل حسابات الطرفين (بترتيب ثابت) إلى ما قبل حساب الحدود. نجح اختبار PostgreSQL 17 متعدد الجلسات في CI: أُطلقت عمليتا تحويل متزامنتان بقيمة 3000 نقطة لكل منهما مع حد يومي 5000؛ قُبلت واحدة ورُفضت الأخرى برسالة تجاوز الحد، وبقي الإجمالي المحفوظ 3000 نقطة. **الإصلاح غير مطبق على الإنتاج، ويظل بحاجة إلى مراجعة مستقلة قبل الموافقة على تطبيقه.**

### DB-PRIV-01 — قابلية تعداد مستلمي النقاط (P2)

الدالة `resolve_point_recipient(text)` تعيد `id` و`full_name` و`referral_code` عند مطابقة هاتف أو رمز إحالة أو UUID. الدالة تتطلب مستخدماً مسجلاً، لكن لا يظهر في تعريفها حد محاولات أو معدل استدعاء. أُضيفت النتيجة إلى سجل المخاطر للمراجعة؛ لم يُغيّر عقد RPC لأن ذلك يتطلب مراجعة الواجهة وتدفق تحويل النقاط.

## ملحق إعادة التدقيق المباشر — 29 ديسمبر 2026، 16:21 UTC

أعيد التحقق من هوية Supabase وقيود الحجوزات بعد استعادة صلاحية قراءة المشروع:

- معرّف **المشروع** الصحيح هو `jlnkknirtzpegoeoefva`، أما `rniforfpwnmczmjzkjgc` فهو معرّف **المنظمة**. المشروع `ACTIVE_HEALTHY` في `eu-north-1` وعلى PostgreSQL 17.12.0.002. تم تصحيح مسار الوصول؛ لم تُنفذ كتابة على قاعدة البيانات.
- سجل migrations الحي ما زال ينتهي عند `20261229114804_seed_demo_catalog`؛ لا تظهر فيه migrations الفرع `20261229130000` أو `20261229140000` أو `20261229141000` أو `20261229150000`.
- **تصحيح مهم لنتيجة الحجز السابقة:** فحص `pg_constraint` المباشر أكد وجود قيدي exclusion فعليين في الإنتاج، باسم `no_overlapping_appointments` و`no_overlapping_rentals`، مع نطاقات `[)` وحالات الحجز النشطة نفسها التي يستهدفها إصلاح الفرع. لذلك لا يصح وصف الحماية بأنها غائبة حالياً. لم يظهر أي تداخل نشط في أي من الجدولين. لكن القيدين غير ممثلين في سجل migrations الحي، وهو انجراف مخطط/تاريخ نشر يحتاج تسوية منفصلة.
- بسبب هذا الاكتشاف، عُدلت migration الفرع `20261229150000_enforce_booking_no_overlap.sql` لتتعرف على القيود المكافئة الموجودة مسبقاً، وتتجنب إنشاء قيود أو فهارس مكررة، ولا تحذف فهرساً تملكه exclusion constraint. أضيف اختبار مستقل يحاكي شكل الإنتاج الحالي ويثبت الحفاظ على القيدين وفهارسهما وعدم قبول التداخل.
- أُعيد تشغيل CI بعد هذا التعديل: Database security regression run **52562538222** نجح، بما في ذلك اختبار القيود الموجودة مسبقاً؛ Verify run **52562538037** نجح أيضاً. كلاهما على commit `a0efac1b1dc4f907dc38f10c14009f5fab6d30c8`.
- ما زالت دالة `public.protect_business_referral()` في الإنتاج `SECURITY DEFINER`، قابلة للتنفيذ من `anon` و`authenticated`، و`search_path=public`. إصلاح الفرع واختباره لم يطبقا بعد على الإنتاج.
- ما زال FK `business_referrals.referrer_business_id` بلا فهرس مطابق في الإنتاج؛ فحص فهارس الجدول لم يجد الفهرس المقترح. الإصلاح موجود في migration الفرع فقط.
- فحص العدّادات أعاد: 51 جدول public، صفر بلا RLS، 42 دالة SECURITY DEFINER، واحدة قابلة للتنفيذ من anon، و32 قابلة للتنفيذ من authenticated، وصفر دون إعداد search_path. Supabase Security Advisor ما زال يعرض تحذير حماية كلمات المرور المسربة المعطلة.
- يوجد اختلاف في قياس الفهارس غير المستخدمة: Advisor يعرض **83** نتيجة، بينما استعلام `pg_stat_user_indexes` المباشر يعيد **157** فهرساً عاماً بقيمة `idx_scan=0`. لا تُحذف أي فهارس قبل تفسير الاختلاف ومراجعة الاستخدام الفعلي وخطط الاستعلامات.
- جرى فحص `trip_bookings`: يوجد unique partial index باسم `one_active_passenger_per_seat` على `(trip_id, seat_number)` يستثني الملغى والمسترد، وهو الحاجز الذي يمنع تخصيص المقعد النشط مرتين. لم تُجرَ أي كتابة اختبارية على بيانات الإنتاج.

### حالة الإغلاق بعد إعادة التدقيق

- `booking-overlap-not-enforced`: **محلول في الحالة الحية**؛ القيود موجودة فعلياً ولا توجد تداخلات نشطة. بقيت تسوية سجل migrations كعنصر مستقل.
- أضيف finding مستقل لانجراف سجل migrations عن قيود الحجوزات الحية؛ لا يجوز إعادة تشغيل DDL على الإنتاج قبل مراجعة حالة المخطط.
- اختبارات الوصول السلبية التفصيلية لكل واحدة من دوال SECURITY DEFINER الـ32 لم تكتمل؛ لا يُغلق التحذير اعتماداً على الفرز الساكن فقط.
- E2E للعمليات المالية والحجز لم يكتمل؛ يتطلب حسابات اختبار وبيانات معزولة، ولم تُنفذ تجارب تغير بيانات العملاء على الإنتاج.
- لا تغيير في Auth، ولا تطبيق migrations، ولا نشر، ولا تعديل Netlify أو DNS.

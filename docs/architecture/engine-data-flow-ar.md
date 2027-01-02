# TIMINIT — تدفق البيانات للمحركات والطبقات

**الحالة:** مرجع معماري تنفيذي، وليس دليلاً على أن كل محرك مفعّل.  
**قاعدة التنفيذ:** PostgreSQL/Supabase هو مصدر الحقيقة. التطبيق الحالي TanStack Start modular monolith. كل المحركات الجديدة تبقى معطلة حتى اكتمال handler والاختبارات والتشغيل.

## 1. التدفق العام

```text
Android/PWA/Web Admin
        |
        v
React + TanStack Start (routes / server functions)
        |
        +--> Session + input validation + authorization
        |
        v
Domain modules (identity, catalog, commerce, payment, logistics, trust)
        |
        +--> PostgreSQL constraints / RPC / RLS
        |        |
        |        +--> domain_event_outbox (same transaction)
        |        +--> existing double-entry ledger (money only)
        |        +--> existing media/storage metadata
        |
        v
Durable engine_jobs (service-role worker only)
        |
        +--> engine handler (idempotent, bounded retry, lease token)
        |
        +--> adapter (provider/search/geo/notification)
        |
        v
Persist result + audit + event status
        |
        v
Authorized query -> UI / admin dashboard
```

لا تُرسل حدثاً خارجياً قبل تثبيت معاملة المجال. يُكتب الحدث في outbox داخل المعاملة نفسها، ثم يقرأه worker. كل عملية خارجية تحمل idempotency key، وتُسجل نتيجة المحاولة دون أسرار أو بيانات شخصية غير لازمة.

## 2. مصفوفة المحرك × الطبقة × المصدر

| المحرك               | طبقة المجال         | مصدر الحقيقة                       | مدخلات موثوقة                     | الناتج                      | الحالة                                    |
| -------------------- | ------------------- | ---------------------------------- | --------------------------------- | --------------------------- | ----------------------------------------- |
| Search & Discovery   | Catalog             | PostgreSQL listings/catalog        | نص وفلاتر منشورة                  | صفحة نتائج مرتبة            | PostgreSQL أولاً؛ Meilisearch لاحق         |
| Recommendation       | Growth/Catalog      | أحداث مجمعة ومسموح بها             | مشاهدة/حفظ/شراء بعد تقليل الهوية  | ترتيب اقتراحات              | قواعد لاحقاً؛ ML V3+                       |
| Matching             | Commerce/Logistics  | الطلبات والتوفر                    | أهلية وتوفر وإحداثيات بموافقة     | مرشحون مرتّبون               | غير مفعّل                                  |
| Pricing & Commission | Commerce/Payments   | قواعد أسعار معتمدة + ledger        | مبلغ العملة الصحيح وإصدار القاعدة | عرض سعر/تفصيل عمولة         | لا قواعد ديناميكية قبل حسم النسب والضريبة |
| Payment              | Payments            | payment_attempts + provider events | طلب خادمي + توقيع webhook         | حالة محاولة الدفع           | Sandbox فقط                               |
| Settlement           | Payments            | ledger القائم                      | قيود مرحّلة ومنازعات محسومة        | كشف تسوية                   | لا تحويل بنكي آلي                         |
| Delivery & Routing   | Logistics           | operations + delivery_jobs/events  | عنوان/بلدية وشريك معتمد           | مهمة توصيل وحالات           | تنسيق أساسي؛ لا شراكات مؤكدة              |
| Notification         | Identity/Operations | notification records/outbox        | حدث مسموح وقالب معتمد             | محاولة إرسال وحالة          | القنوات حسب المزود المهيأ                 |
| Sync                 | Client + Domain     | PostgreSQL + outbox                | mutation مع idempotency           | ack/conflict/retry          | لا مزامنة كاملة offline-first             |
| Media                | Catalog/Identity    | Supabase Storage                   | MIME/size/ownership               | ملف خاص/thumbnail           | Supabase Storage؛ MinIO ليس بديلاً حالياً   |
| Geo                  | Catalog/Logistics   | commune catalog + coordinates      | موقع اختياري بموافقة              | مسافة/منطقة                 | PostGIS غير مفترض التفعيل                 |
| Trust & Rating       | Trust               | عمليات مكتملة وتقييمات مؤهلة       | أطراف معاملة حقيقية               | درجة تفسيرية/شارة           | أجزاء غير مكتملة                          |
| Fraud                | Trust/Operations    | أحداث منزوعة الحساسية              | قواعد واضحة                       | مراجعة بشرية                | لا حظر آلي                                |
| Dispute              | Trust/Commerce      | operation + evidence               | طرف العملية وأدلة مصرح بها        | قضية وقرار بشري             | لا تنفيذ استرداد تلقائي                   |
| Analytics            | Operations          | أحداث/KPI مجمعة                    | تعريفات مؤشرات ومقامات            | لوحة/تقرير                  | PostHog/Metabase غير مثبتين               |
| Workflow             | جميع المجالات       | حالات المجال وقيود DB              | انتقال مسموح وفاعل مخول           | حالة جديدة + حدث            | قواعد DB الحالية هي الحارس                |
| Audit                | Security/Governance | سجلات التدقيق                      | actor/action/target/reason        | سجل غير قابل للتعديل العادي | جزئي حسب المجال                           |
| Compliance           | Governance          | قيود مالية وسجلات معتمدة           | قواعد قانونية مراجعة              | تقارير تصدير                | لا ادعاء امتثال ضريبي آلي                 |

## 3. حدود الطبقات

1. **Presentation:** لا تضع أسراراً أو قرارات صلاحية هنا. RTL وواجهات loading/empty/error، والـcache لا يحتوي بيانات مستخدم بعد تسجيل الخروج.
2. **Application:** TanStack Start server functions هي حدود الخادم الحالية؛ لا NestJS Gateway موازٍ. تحقق من الجلسة والمدخلات والـrate limit.
3. **Domain:** منطق المجال مستقل عن مزود الدفع أو البحث أو الخرائط. لا تنشئ schema-per-module داخل PostgreSQL الحالي قبل خطة ترحيل وتوافق.
4. **Integration:** Adapter لكل مزود، timeout، retry محدود، circuit breaker عند الحاجة، redaction للسجلات.
5. **Data:** PostgreSQL المصدر الوحيد للمعاملات. Redis/Meili/MinIO خدمات اختيارية لا تصبح مصادر حقيقة.
6. **Security:** RLS وgrants وconstraints + فحص خادمي للملكية؛ service_role لا يخرج للمتصفح.
7. **Cache:** cache للبيانات العامة فقط، TTL قصير، invalidation عبر outbox. لا cache لأرصدة/أذونات/حالات مالية.
8. **Offline:** قراءة آخر بيانات عامة محفوظة، وطابور مسودات آمن فقط. لا LWW للمال أو الملكية أو حالة الطلب.
9. **Observability:** trace/request id، metrics، logs منقحة؛ لا OTP ولا tokens ولا بيانات هوية.
10. **DevOps:** dev/test/staging/prod منفصلة؛ CI لا ينفذ production migrations.
11. **Country Overlay:** MRU وبلديات موريتانيا افتراض البلد الأول؛ الضرائب والمزودون واللغات إعدادات تحتاج اعتماداً قانونياً/تشغيلياً.
12. **Governance:** retention حسب نوع السجل والقانون؛ لا سياسة «سنة للجميع» افتراضية.

## 4. أحداث مقترحة

| الحدث                   | المنتج                 | المستهلكون                     |
| ----------------------- | ---------------------- | ------------------------------ |
| listing.published       | Catalog transaction    | Search, Analytics              |
| order.created           | Commerce transaction   | Notification, Matching         |
| order.paid              | verified payment state | Workflow, Logistics, Analytics |
| delivery.status_changed | delivery event         | Notification, Support          |
| operation.completed     | final operation state  | Trust, Settlement, Referral    |
| dispute.opened          | dispute transaction    | Support, Workflow              |
| media.uploaded          | storage validation     | Thumbnail worker, Catalog      |

أسماء الأحداث أعلاه عقود مقترحة. لا تُصدر أحداثاً من واجهة العميل، ولا تعِد نشرها دون dedupe key ثابت.

## 5. قواعد صحة الحسابات الحساسة

- لا تعتمد نسبة العمولة أو معامل البلدية أو TVA من المثال النظري في وثيقة المتطلبات. يلزم قرار تجاري/قانوني واحد مع إصدار rule version واختبارات حدود.
- لا تخلط قيمة العمولة مع ضريبة العمولة ولا تخصم الضريبة من صافي البائع قبل تحديد الطرف الملزم قانوناً.
- دفتر الأستاذ المزدوج الحالي هو دفتر المال الوحيد؛ التسوية تنشئ قيوداً/مراجع لا رصيداً موازياً.
- لا escrow ولا custody للأموال ولا تحويل تلقائي قبل ترخيص/اتفاق رسمي.
- كل webhook: raw bytes + HMAC + replay/idempotency + event persistence + state transition guard.
- كل matching score يستخدم إشارات موجودة وموثوقة؛ لا تعاقب مستخدماً بسبب موقع مفقود أو تقييم بعينة صغيرة.

## 6. قرارات مؤجلة صراحة

Meilisearch، Redis، MinIO، PostGIS، OSRM/Valhalla، FCM، WhatsApp، USSD، PostHog، Metabase، Sentry، Grafana/Prometheus، Loki، OpenTelemetry، PagerDuty، Kubernetes، ClickHouse وFlutter native لا تُعد مثبتة أو مفعلة بمجرد ذكرها في هذه الوثيقة. تُضاف واحدة تلو الأخرى عند وجود حاجة وميزانية واختبار ومالك تشغيل.

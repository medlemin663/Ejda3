# مصفوفة مراجعة RPC وRLS — قاعدة Supabase الحية

**تاريخ اللقطة:** 25 ديسمبر 2026  
**المشروع:** `jlnkknirtzpegoeoefva`  
**النطاق:** قراءة من كتالوج PostgreSQL و`pg_policies` وACL الفعلية. لا توجد تغييرات على الإنتاج.

## 1. ملخص الصلاحيات

- 50 جدولاً في مخطط `public`، وجميعها مفعّل عليها RLS.
- 99 سياسة RLS في `public`.
- 37 دالة `SECURITY DEFINER` في `public`.
- 30 دالة منها تمنح `EXECUTE` إلى `authenticated`، ولذلك تظهر في Supabase Advisor.
- لم تُمنح أي من الدوال الـ30 صلاحية `EXECUTE` إلى `PUBLIC` أو `anon`.
- جميع الدوال الـ30 لها `search_path=public, pg_temp`.
- أدوار التنفيذ التي ظهرت لهذه المجموعة: `authenticated` و`postgres` و`service_role`.

> ظهور `authenticated EXECUTE` ليس ثغرة بحد ذاته؛ RPC المصادقة هي واجهة التطبيق. يجب أن تكون كل دالة مقيدة بهوية المستخدم وملكيته/دوره، وأن تختبر حالات الرفض. المؤشرات أدناه مستخرجة آلياً من نص الدالة وليست إثباتاً دلالياً لصحة التفويض.

## 2. جرد RPC ذات SECURITY DEFINER القابلة للاستدعاء من authenticated

| RPC                                 | الوسائط                                                         | الجداول/المجالات التي رصدها الفحص النصي                                                   | مؤشر الحماية في النص                                                         |
| ----------------------------------- | --------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `advance_queue`                     | `p_queue_id, p_action, p_reason`                                | service_queues, queue_tickets, notifications                                              | is_business_owner                                                            |
| `book_appointment`                  | `p_service_id, p_starts_at, p_notes`                            | services, appointments, operations                                                        | auth.uid                                                                     |
| `book_rental`                       | `p_item_id, p_starts_at, p_ends_at`                             | rental_items, rental_bookings, operations                                                 | auth.uid                                                                     |
| `book_trip`                         | `p_trip_id, p_seat_number, p_passenger_name`                    | trips, routes, vehicles, trip_bookings, operations                                        | auth.uid                                                                     |
| `bootstrap_super_admin`             | لا شيء                                                          | auth.users, user_roles, admin_audit_logs                                                  | auth.uid + MFA + بريد محدد + شرط عدم وجود مشرف سابق                          |
| `can_manage_brokerage_public_offer` | `p_public_offer_id`                                             | brokerage_public_offers                                                                   | auth.uid + طرف العرض                                                         |
| `cancel_queue_ticket`               | `p_ticket_id`                                                   | queue_tickets                                                                             | auth.uid + صاحب التذكرة                                                      |
| `close_deal_commission`             | `p_operation_id, p_reference`                                   | operations, payment_collections, deal_commissions, ledger_*                               | auth.uid + is_business_owner                                                 |
| `execute_point_transfer`            | `p_approval_id, p_idempotency_key`                              | point_transfer_approvals, point_transfers, loyalty_accounts, loyalty_transactions         | auth.uid                                                                     |
| `get_brokerage_listing_base_price`  | `p_listing_id`                                                  | brokerage_listings                                                                        | auth.uid + المالك الأصلي                                                     |
| `grant_staff_role`                  | `p_user_id, p_role`                                             | user_roles, admin_audit_logs                                                              | auth.uid + has_role(super_admin)                                             |
| `has_role`                          | `_user_id, _role`                                               | user_roles                                                                                | **تم إصلاحه في migration المقترحة:** لا يكشف أدوار حساب آخر للمستخدم المصادق |
| `hide_notification`                 | `p_notification_id`                                             | notifications                                                                             | auth.uid                                                                     |
| `is_business_owner`                 | `_business_id`                                                  | businesses                                                                                | auth.uid + المالك                                                            |
| `join_queue`                        | `p_queue_id`                                                    | service_queues, queue_tickets, notifications                                              | auth.uid                                                                     |
| `mark_all_notifications_read`       | لا شيء                                                          | notifications                                                                             | auth.uid                                                                     |
| `mark_notification_read`            | `p_notification_id`                                             | notifications                                                                             | auth.uid                                                                     |
| `place_order`                       | `p_store_id, p_items, p_delivery_address, p_notes`              | stores, products, orders, order_items, operations                                         | auth.uid                                                                     |
| `record_cash_collection`            | `p_operation_id, p_amount_mru, p_reference`                     | operations, payment_collections, notifications                                            | auth.uid + is_business_owner                                                 |
| `record_cash_refund`                | `p_operation_id, p_reference`                                   | operations, payment_collections, cash_refunds, notifications                              | auth.uid + is_business_owner                                                 |
| `request_brokerage_promotion`       | `p_public_offer_id, p_placement, p_duration_days, p_budget_mru` | brokerage_public_offers, brokerage_agreements, brokerage_promotions, brokerage_events     | auth.uid + طرف الاتفاقية                                                     |
| `request_point_redemption`          | `p_approval_id, p_idempotency_key, p_bankily_phone`             | point_transfer_approvals, point_redemptions, point_policies, loyalty_accounts, operations | auth.uid                                                                     |
| `resolve_point_recipient`           | `p_identifier`                                                  | profiles                                                                                  | auth.uid؛ يعيد نتيجة مطابقة واحدة                                            |
| `respond_brokerage_proposal`        | `p_agreement_id, p_accept`                                      | brokerage_agreements, brokerage_listings, brokerage_public_offers, brokerage_events       | auth.uid + أحد طرفي الاتفاقية                                                |
| `respond_listing_offer`             | `p_offer_id, p_status`                                          | listing_offers, products, stores, notifications                                           | auth.uid + is_business_owner                                                 |
| `respond_support_ticket`            | `p_ticket_id, p_status, p_response`                             | support_tickets, notifications                                                            | auth.uid + has_role(super_admin/moderator_support)                           |
| `review_point_redemption`           | `p_redemption_id, p_status, p_reference, p_reason`              | point_redemptions, loyalty_accounts, operations, ledger_accounts, admin_audit_logs        | auth.uid + MFA aal2 + has_role(super_admin)                                  |
| `set_brokerage_offer_active`        | `p_public_offer_id, p_is_active`                                | brokerage_public_offers, brokerage_agreements, brokerage_listings, brokerage_events       | auth.uid + طرف العرض                                                         |
| `submit_brokerage_proposal`         | `p_listing_id, p_pricing_model, p_pricing_value, p_broker_id`   | brokerage_listings, brokerage_agreements, brokerage_events                                | auth.uid + منع تقديم العرض نيابة عن وسيط آخر                                 |
| `transition_operation`              | `p_operation_id, p_status, p_note`                              | operations, operation_events, orders, trips, appointments, rental_bookings, notifications | auth.uid + is_business_owner                                                 |

### دوال SECURITY DEFINER غير المكشوفة إلى authenticated

الدوال السبع التالية لا تمنح `EXECUTE` إلى `authenticated` أو `anon` أو `PUBLIC`؛ صلاحيتها في ACL محصورة في `postgres` و`service_role`. وهذا يقلل سطح RPC العام:

| الدالة                                            | الوسائط | صلاحيات التنفيذ        |
| ------------------------------------------------- | ------- | ---------------------- |
| `assert_ledger_transaction_balanced`              | لا شيء  | postgres, service_role |
| `award_completed_operation`                       | لا شيء  | postgres, service_role |
| `create_operation_event`                          | لا شيء  | postgres, service_role |
| `deactivate_brokerage_offers_when_listing_paused` | لا شيء  | postgres, service_role |
| `handle_new_user`                                 | لا شيء  | postgres, service_role |
| `log_brokerage_listing_created`                   | لا شيء  | postgres, service_role |
| `reverse_deal_commissions`                        | لا شيء  | postgres, service_role |

هذه القائمة جرد ACL وليست إثباتاً أن كل دالة مرتبطة بمشغل بعينه؛ يلزم ربطها بجدول triggers عند تنفيذ مراجعة المشغلات الكاملة.

### ملاحظات مراجعة RPC

1. `has_role` كانت الدالة الوحيدة التي قبلت UUID مستهدفاً دون ربطه بهوية المستدعي. يعالجها التغيير المقترح مع إبقاء استخدامات `service_role` الخادمية.
2. `bootstrap_super_admin` قابلة للاستدعاء من authenticated لكنها تفرض MFA `aal2`، وبريد الحساب المسموح، وعدم وجود super_admin سابق. يلزم اختبارها على بيئة محلية بهوية غير مؤهلة ومؤهلة قبل اعتبارها معتمدة نهائياً.
3. `resolve_point_recipient` تعيد بيانات تعريفية محدودة عن مستخدم آخر؛ يلزم مراجعة سياسة الخصوصية ومعدل الاستدعاء، حتى لو كانت الهوية مطلوبة.
4. `advance_queue` لا تشير إلى `auth.uid()` مباشرة، لكنها تعتمد على `is_business_owner` التي تربط النشاط بالمستخدم الحالي.
5. مؤشرات `auth.uid()` أو `is_business_owner` لا تثبت أن كل مسارات الكتابة محمية. يجب أن يكون اختبار كل RPC سلبياً وإيجابياً على مستخدمين مختلفين.

## 3. جرد RLS لكل جدول

الجدول التالي يوضح عدد السياسات والأوامر التي ظهرت في كتالوج PostgreSQL. وجود سياسة لأمر ما لا يثبت أن شروطها صحيحة؛ كما أن غياب INSERT/UPDATE/DELETE مقصود في جداول كثيرة تُدار كتابتها حصراً عبر RPC أو triggers.

| الجدول                     | السياسات | الأوامر المغطاة                |
| -------------------------- | -------: | ------------------------------ |
| `admin_audit_logs`         |        1 | SELECT                         |
| `appointments`             |        1 | SELECT                         |
| `brokerage_agreements`     |        1 | SELECT                         |
| `brokerage_events`         |        1 | SELECT                         |
| `brokerage_listings`       |        3 | INSERT, SELECT, UPDATE         |
| `brokerage_promotions`     |        4 | INSERT, SELECT, UPDATE         |
| `brokerage_public_offers`  |        2 | SELECT                         |
| `business_members`         |        4 | SELECT, INSERT, UPDATE, DELETE |
| `businesses`               |        4 | SELECT, INSERT, UPDATE         |
| `cash_refunds`             |        1 | SELECT                         |
| `categories`               |        1 | SELECT                         |
| `cities`                   |        1 | SELECT                         |
| `deal_commissions`         |        1 | SELECT                         |
| `drivers`                  |        3 | SELECT, INSERT, UPDATE         |
| `favorites`                |        3 | SELECT, INSERT, DELETE         |
| `ledger_accounts`          |        1 | SELECT                         |
| `ledger_entries`           |        1 | SELECT                         |
| `ledger_transactions`      |        1 | SELECT                         |
| `listing_offers`           |        2 | SELECT, INSERT                 |
| `loyalty_accounts`         |        1 | SELECT                         |
| `loyalty_transactions`     |        1 | SELECT                         |
| `notification_preferences` |        3 | SELECT, INSERT, UPDATE         |
| `notifications`            |        1 | SELECT                         |
| `operation_events`         |        1 | SELECT                         |
| `operations`               |        1 | SELECT                         |
| `order_items`              |        1 | SELECT                         |
| `orders`                   |        1 | SELECT                         |
| `payment_collections`      |        1 | SELECT                         |
| `point_policies`           |        1 | SELECT                         |
| `point_redemptions`        |        1 | SELECT                         |
| `point_transfer_approvals` |        1 | SELECT                         |
| `point_transfers`          |        1 | SELECT                         |
| `products`                 |        4 | SELECT, INSERT, UPDATE         |
| `profiles`                 |        2 | SELECT, UPDATE                 |
| `queue_tickets`            |        1 | SELECT                         |
| `referrals`                |        1 | SELECT                         |
| `reminders`                |        1 | ALL                            |
| `rental_bookings`          |        1 | SELECT                         |
| `rental_items`             |        4 | SELECT, INSERT, UPDATE         |
| `reward_rules`             |        1 | SELECT                         |
| `routes`                   |        4 | SELECT, INSERT, UPDATE         |
| `service_queues`           |        4 | SELECT, INSERT, UPDATE         |
| `services`                 |        4 | SELECT, INSERT, UPDATE         |
| `stores`                   |        4 | SELECT, INSERT, UPDATE         |
| `support_tickets`          |        2 | SELECT, INSERT                 |
| `transport_companies`      |        4 | SELECT, INSERT, UPDATE         |
| `trip_bookings`            |        1 | SELECT                         |
| `trips`                    |        4 | SELECT, INSERT, UPDATE         |
| `user_roles`               |        3 | SELECT, INSERT, DELETE         |
| `vehicles`                 |        3 | SELECT, INSERT, UPDATE         |

## 4. أخطاء RLS المعروفة التي يغطيها اختبار الانحدار

| المعرّف | المشكلة                                               | التغيير المقترح                                                         | اختبار الانحدار                                                 |
| ------- | ----------------------------------------------------- | ----------------------------------------------------------------------- | --------------------------------------------------------------- |
| DB-01   | `has_role(user_id, role)` تسمح باستعلام أدوار الآخرين | تقييد UUID للمستخدم المصادق إلى `auth.uid()`                            | مستخدم B لا يستطيع اكتشاف دور المستخدم A؛ يستطيع قراءة دوره فقط |
| DB-02   | `a.listing_id = a.id` داخل سياسة الوساطة              | تأهيل المرجع الخارجي إلى `brokerage_listings.id`                        | وسيط له اتفاقية يرى الإعلان المغلق؛ الغريب لا يراه              |
| DB-03   | سياسة تحديث النشاط تفرض `verification_level=1`        | إزالة الشرط من سياسة المالك وإضافة trigger يمنع المالك من تغيير المستوى | المالك يعدل الاسم ولا يرفع المستوى؛ المشرف يغير المستوى         |
| DB-04   | لا توجد حدود حجم أو MIME على bucket                   | إبقاء bucket خاصاً، حد 10 MiB وقائمة صور نقطية مسموحة                   | فحص إعدادات bucket في قاعدة الاختبار                            |

## 5. حدود هذه المصفوفة

- أسماء الجداول المستخرجة من نصوص الدوال تعتمد على تحليل نصي؛ لا تستبدل مراجعة SQL اليدوية أو EXPLAIN.
- لا تثبت المصفوفة أن كل RPC استُخدمت فعلياً من الواجهة أو أن كل مسار API مغطى باختبار.
- سياسات RLS تم جردها حسب الأمر والعدد، لكن لم تُنفذ اختبارات جلسات متعددة على الإنتاج.
- لا توجد بيانات تشغيلية كافية في الجداول المالية/الحجوزات الأساسية لإجراء اختبارات معاملات على الإنتاج.
- اختبار Storage في CI يتحقق من metadata الخاصة بالـbucket، ولا يحاكي خدمة Storage HTTP أو رفع ملف حقيقي.

## 6. الأدلة التالية المطلوبة قبل الاعتماد

1. نجاح workflow الاختبار المعزول على PostgreSQL 17.
2. مراجعة سلبية/إيجابية منفصلة لكل RPC من الثلاثين، مع هوية المالك وغير المالك والمشرف.
3. استعادة ملفات migrations الأربع المفقودة من سجل الإنتاج أو توثيقها وإعادة بنائها بمقارنة مخطط موثقة.
4. اختبارات تكامل محلية لدفتر الأموال والتحصيل والاسترداد والحجوزات بالتزامن.
5. مراجعة نهائية قبل أي تطبيق على Supabase production.

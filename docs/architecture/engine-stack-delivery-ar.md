# تسليم حزمة المحركات والطبقات — TIMINIT

## ما تم تسليمه في هذه الدفعة

| المطلوب              | الملف                                                              | حقيقة التنفيذ                                                                                                                            |
| -------------------- | ------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Docker Compose       | `docker-compose.yml`                                               | خدمات تطوير اختيارية: Redis وMeilisearch وMinIO. Postgres/Auth/Storage عبر Supabase CLI، والتطبيق الحالي هو API/Admin؛ لا حاويات موازية. |
| Init SQL / migration | `supabase/migrations/20270101090000_engine_registry_alignment.sql` | Migration إضافية آمنة تضيف 16 محركاً منطقياً إلى السجل الموجود، وتبقيها معطلة. ليست قاعدة init مستقلة ولا تعيد إنشاء الجداول.              |
| OpenAPI              | `openapi/timinit-v1.yaml`                                          | عقد API إصدار أول مقترح؛ كل المسارات موسومة planned أو sandbox-only أو not-implemented.                                                  |
| Data Flow            | `docs/architecture/engine-data-flow-ar.md`                         | مخطط تدفق ومصفوفة 18 محركاً × الطبقات ومصادر الحقيقة.                                                                                     |
| Runbooks             | `docs/runbooks/engines-runbooks-ar.md`                             | تشغيل ومراقبة واستعادة وإيقاف لكل محرك.                                                                                                  |

## لماذا لم أنشئ NestJS وPostgres/Redis/MinIO كمنصة ثانية؟

المستودع الحالي ليس NestJS؛ إنه React + TanStack Start + Supabase. كما أن سجل migrations وRLS والدفتر المالي قائم بالفعل. إضافة NestJS أو Postgres مستقل أو schema-per-module الآن ستنشئ مصدر حقيقة ثانياً وتضاعف الصلاحيات والترحيلات. لذلك حافظت على modular monolith، واستخدمت خدمات Compose اختيارية فقط لتقييم adapters. لا يوجد تطبيق API أو Admin منفصل داخل Docker لأنهما جزء من التطبيق الحالي.

## لماذا ليست migrations/001_init.sql؟

قاعدة البيانات ليست فارغة: يوجد تاريخ migrations فعلي في `supabase/migrations/` وجداول عمليات ودفتر أستاذ ومحركات وطابور. تشغيل init جديد قد يعيد إنشاء كائنات موجودة أو يسبب تعارضاً وفقداً للبيانات. الملف المضاف migration مؤرخة additive ضمن السجل الحالي، ولا يطبق تلقائياً على أي بيئة.

## خطوات تشغيل التطوير

```bash
supabase start
supabase db reset
bun install
bun run dev
docker compose --profile search up -d
docker compose --profile cache up -d
docker compose --profile media up -d
```

`supabase db reset` مخصص لقاعدة محلية قابلة لإعادة الإنشاء، وليس لقاعدة الإنتاج أو staging مشتركة. لا تشغّل جميع الخدمات لمجرد وجودها. لا تضبط اتصال الإنتاج إلى هذه الخدمات المحلية.

## متغيرات محلية اختيارية

| المتغير               | الغرض                   |
| --------------------- | ----------------------- |
| `MEILI_MASTER_KEY`    | مفتاح تطوير محلي فقط    |
| `REDIS_PASSWORD`      | كلمة مرور Redis المحلية |
| `MINIO_ROOT_USER`     | حساب MinIO محلي         |
| `MINIO_ROOT_PASSWORD` | كلمة مرور MinIO محلية   |

لا تضع أي قيمة حقيقية في Git. استخدم `.env` محلياً خارج التحكم بالإصدارات.

## ما لم يُنفذ في هذه الدفعة

- لا خدمة NestJS ولا API gateway مستقل.
- لا نشر Meilisearch/Redis/MinIO أو PostGIS في الإنتاج.
- لا Flutter native build.
- لا handlers فعلية لكل المحركات الـ18؛ سجل المحركات يصفها ويبقيها disabled.
- لا webhook endpoint متكامل، ولا دفع production، ولا تسوية أو escrow.
- لا شراكات توصيل أو قنوات SMS/WhatsApp/FCM/USSD مثبتة.
- لا لوحة Observability جديدة أو Sentry/Grafana/Prometheus/Loki مفعلة.
- لا تطبيق migration على Supabase الإنتاج، ولا merge أو deploy.

## معايير قبول التفعيل

لكل محرك: handler موجود، schema ومصدر حقيقة واضحان، authorization/RLS، idempotency، timeout/retry، metrics/alerts، runbook، unit + integration + regression tests، feature flag افتراضي مغلق، مالك تشغيل، وخطة rollback.

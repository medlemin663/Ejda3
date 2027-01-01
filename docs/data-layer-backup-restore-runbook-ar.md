# دليل النسخ الاحتياطي والاستعادة لطبقة بيانات TIMINIT

## الحالة الحالية

- مشروع Supabase المعتمد: `jlnkknirtzpegoeoefva`.
- خطة المؤسسة التي ظهرت عند الفحص: Free.
- مشاريع Free لا تحصل على النسخ التلقائية اليومية المدارة؛ توصي Supabase بتصدير البيانات دورياً والاحتفاظ بنسخ خارجية.
- نسخ قاعدة البيانات لا تحتوي ملفات Storage نفسها، ولا تكفي وحدها لاستعادة التطبيق كاملاً.
- هذا الدليل لا يغيّر إعدادات الإنتاج ولا ينفذ استعادة على قاعدة الإنتاج.

## سياسة النسخ المستهدفة

1. نسخة منطقية يومية لقاعدة البيانات، مع تشفيرها قبل نقلها خارج الجهاز أو CI.
2. نسخة منفصلة لملفات Storage الخاصة، مع حفظ مسارات الملفات وبياناتها الوصفية.
3. الاحتفاظ بنسخ يومية قصيرة المدى ونسخ شهرية أطول، وفق سعة التخزين وسياسة الخصوصية.
4. اختبار استعادة شهري في بيئة معزولة غير إنتاجية.
5. تسجيل تاريخ النسخ، حجم كل ملف، نتيجة التحقق، ومكان التخزين، دون وضع كلمات المرور أو المفاتيح في Git.

## إنشاء نسخة من قاعدة البيانات

المتطلبات: Supabase CLI حديث، PostgreSQL client، واتصال مباشر أو Session Pooler مناسب للشبكة.

ضع سلسلة اتصال قاعدة البيانات في متغير بيئة آمن باسم `DB_URL`. لا تضعها في الملف أو في Git أو في سجلات CI.

مع CLI v3، استخدم `--remote` صراحةً حتى لا يُنفذ الأمر على قاعدة محلية بالخطأ:

```bash
set -euo pipefail
umask 077

: "${DB_URL:?Set DB_URL in a secure environment variable}"
BACKUP_DIR="backups/$(date -u +%Y%m%dT%H%M%SZ)"
mkdir -p "$BACKUP_DIR"

supabase db dump --remote="$DB_URL" -f "$BACKUP_DIR/roles.sql" --role-only
supabase db dump --remote="$DB_URL" -f "$BACKUP_DIR/schema.sql"
supabase db dump --remote="$DB_URL" -f "$BACKUP_DIR/data.sql" \
  --use-copy --data-only \
  -x "storage.buckets_vectors" \
  -x "storage.vector_indexes"

supabase db dump --remote="$DB_URL" -f "$BACKUP_DIR/migration-history-schema.sql" \
  --schema supabase_migrations
supabase db dump --remote="$DB_URL" -f "$BACKUP_DIR/migration-history-data.sql" \
  --use-copy --data-only --schema supabase_migrations

sha256sum "$BACKUP_DIR"/*.sql > "$BACKUP_DIR/SHA256SUMS"
```

تحقق من أن الملفات غير فارغة، وأن `sha256sum -c` ينجح بعد النقل. شفّر الحزمة قبل رفعها إلى مخزن خارجي خاص، وطبّق صلاحيات وصول محدودة واحتفاظاً مناسباً.

**حد مهم:** أداة `supabase db dump` تستثني مخططات Supabase المُدارة، ومنها `auth` و`storage` ومخططات الإضافات. لذلك لا تحتوي هذه المجموعة على `auth.users` ولا بيانات/metadata الخاصة بـStorage ولا إعدادات الامتدادات. لا تعتبر هذه المجموعة نسخة كاملة من المنصة.

## عناصر لا يغطيها تفريغ SQL وحده

- **Auth users:** مخطط `auth` مستثنى من تفريغ CLI القياسي، ولذلك لا يثبت وجود نسخة من حسابات الدخول أو بيانات الاعتماد. يجب تحديد طريقة تصدير واستعادة معتمدة وآمنة لحسابات المستخدمين واختبارها منفصلة قبل وصف النسخة بأنها كاملة. لا تنقل password hashes أو tokens إلى Git أو سجلات CI.
- **Storage:** مخطط `storage` مستثنى من تفريغ CLI القياسي. أعد إنشاء إعدادات bucket والسياسات بصورة منفصلة، وصدّر الملفات الفعلية عبر Storage API أو S3-compatible interface. احتفظ بالمسارات والmetadata، ولا تجعل ملفات المستخدمين عامة.
- **Vault secrets:** لا تُضمّن الأسرار المفكوكة في ملفات SQL عادية أو Git. إذا كان المشروع يستخدم Vault، فصدّرها بإجراء منفصل ومقيّد الوصول، واحفظها مشفرة.
- **إعدادات Auth وStorage وRealtime وEdge Functions:** وثّقها واستعدها بصورة منفصلة؛ تفريغ قاعدة البيانات لا يعيد إعدادات لوحة التحكم أو مفاتيح API.
- **Extensions:** سجّل قائمة الإضافات وإصداراتها/إعداداتها المطلوبة؛ مخططات الإضافات مستثناة من التفريغ القياسي.
- **التخصيصات في مخططي auth وstorage:** راجعها واستعدها من ملفات الترحيل/الفروقات الموثقة، بما فيها triggers وسياسات RLS المخصصة.
- **Migration history:** احتفظ بها منفصلة كما في الأوامر أعلاه. لا تعِد إنشاء سجل الترحيلات من أسماء migrations أو التخمين.

## اختبار الاستعادة الشهري

1. اختر بيئة محلية أو اختبارية معزولة، ولا تستخدم مشروع الإنتاج هدفاً للاستعادة.
2. استخدم إصدار PostgreSQL متوافقاً مع الإنتاج (الإنتاج كان PostgreSQL 17 وقت الفحص).
3. استعد الأدوار والمخطط والبيانات في معاملة واحدة مع إيقاف التوقف عند أول خطأ:

```bash
psql \
  --single-transaction \
  --variable ON_ERROR_STOP=1 \
  --file roles.sql \
  --file schema.sql \
  --command 'SET session_replication_role = replica' \
  --file data.sql \
  --dbname "$RESTORE_DB_URL"
```

4. استعد سجل الترحيلات والتخصيصات المدارة حسب حالة البيئة المعزولة.
5. تحقق من عدد الجداول والأعمدة والقيود والفهارس، وحالة RLS والسياسات والدوال والمشغلات.
6. قارن أعداد الصفوف في الجداول الحرجة مثل `profiles`, `businesses`, `orders`, `operations`, `ledger_transactions`, `ledger_entries`, `loyalty_accounts`.
7. تحقق من توازن قيود دفتر الأستاذ، وعدم وجود مراجع يتيمة، ونجاح استعلامات القراءة الأساسية.
8. تحقق من استعادة ملفات Storage من النسخة المنفصلة، ومن بقاء الملفات الخاصة غير عامة.
9. سجّل النتيجة والمدة والأخطاء والإجراءات التصحيحية. لا تُعلن النسخ الاحتياطي ناجحاً قبل نجاح اختبار الاستعادة.

## حدود التنفيذ الحالية

هذا Runbook موثق داخل المستودع فقط. لم تُنشأ مهمة مجدولة، ولم تُرفع نسخ فعلية، ولم يُختبر Restore فعلي حتى الآن. يتطلب التشغيل الآلي توفير مكان تخزين خارجي خاص وأسرار CI اللازمة دون كشفها في المستودع.
 
## مراجع Supabase

- https://supabase.com/docs/guides/platform/backups
- https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore
- https://supabase.com/docs/guides/local-development/cli/migrating-to-v3

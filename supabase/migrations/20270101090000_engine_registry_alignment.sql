-- TIMINIT engine registry alignment.
-- Additive only: maps the 18 logical engines to the existing durable engine
-- runner. It does not create a second database, API, ledger, or job system.
-- Every new engine is disabled until its handler, tests, permissions,
-- observability, and operational owner have been verified.
insert into public.engine_definitions (engine_key, name_ar, description, is_enabled)
values
  ('search_discovery', 'محرك البحث والاكتشاف', 'بحث نصي وفلاتر واكتشاف؛ PostgreSQL هو المصدر الحالي، ومحرك خارجي خيار لاحق.', false),
  ('recommendation', 'محرك التوصية', 'توصيات قائمة على قواعد وبيانات مجمعة مع احترام الخصوصية.', false),
  ('matching', 'محرك المطابقة', 'مطابقة الطلبات والعروض والموردين وفق الأهلية والتوفر والمسافة.', false),
  ('payment', 'محرك الدفع', 'تنسيق محاولات الدفع والتحقق من أحداث المزود؛ لا يفعّل التحصيل الحقيقي تلقائياً.', false),
  ('delivery_routing', 'محرك التوصيل والتوجيه', 'إدارة مهام التوصيل والتوجيه عبر شركاء معتمدين.', false),
  ('notification', 'محرك الإشعارات', 'توجيه إشعارات القنوات وتسجيل محاولات التسليم.', false),
  ('sync', 'محرك المزامنة', 'مزامنة outbox والعمليات غير المتصلة مع منع التكرار.', false),
  ('media', 'محرك الوسائط', 'التحقق من الملفات ومعالجتها وربطها بالتخزين الخاص.', false),
  ('geo', 'محرك الجغرافيا', 'استعلامات جغرافية عند تفعيل PostGIS ومصدر إحداثيات موثوق.', false),
  ('trust_rating', 'محرك الثقة والتقييم', 'حساب مؤشرات الثقة من معاملات موثقة وتقييمات مؤهلة.', false),
  ('fraud_detection', 'محرك مكافحة الاحتيال', 'قواعد قابلة للتفسير لإحالة الحالات إلى مراجعة بشرية.', false),
  ('dispute', 'محرك النزاعات', 'تنظيم الأدلة والمراجعة والقرار والطعن دون تنفيذ مالي تلقائي.', false),
  ('analytics', 'محرك التحليلات', 'تجميع مؤشرات تشغيلية مع تقليل البيانات الشخصية.', false),
  ('workflow', 'محرك سير العمل', 'تنسيق انتقالات الحالات المعتمدة عبر المجال وقاعدة البيانات.', false),
  ('audit_logging', 'محرك التدقيق والسجلات', 'تجميع أحداث التدقيق غير القابلة للتلاعب من العمليات الحساسة.', false),
  ('compliance', 'محرك الامتثال', 'إعداد تقارير واحتفاظ قانوني بعد اعتماد السياسات والضرائب.', false)
on conflict (engine_key) do nothing;
do $$
begin
  if (select count(*) from public.engine_definitions
      where engine_key in (
        'search_discovery','recommendation','matching','pricing','payment',
        'settlement','delivery_routing','notification','sync','media','geo',
        'trust_rating','fraud_detection','dispute','analytics','workflow',
        'audit_logging','compliance'
      )) <> 18 then
    raise exception 'TIMINIT engine registry alignment incomplete';
  end if;
end;
$$;
comment on table public.engine_definitions is
  'Logical TIMINIT engine registry. Engines remain disabled until explicitly reviewed and enabled.';

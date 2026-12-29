-- Seed a complete demo catalog so the public site is not empty:
-- one demo owner (auth user), businesses, stores, products, services,
-- rental items, a transport company with vehicles/drivers/routes/trips.
--
-- Idempotent: every row uses a fixed UUID with `on conflict do nothing`,
-- so re-running (or applying to any environment) never duplicates data.
-- Safe by design: creates no privileged roles, changes no RLS policies,
-- and the demo auth user has no password (cannot sign in).

do $seed$
declare
  v_owner uuid;
begin
  ------------------------------------------------------------------
  -- 1. Demo owner (auth user -> profile via handle_new_user trigger)
  ------------------------------------------------------------------
  select id into v_owner
  from auth.users
  where email = 'demo-owner@timinit.mr'
  limit 1;

  if v_owner is null then
    v_owner := '11111111-1111-4111-8111-111111111111';

    insert into auth.users (
      id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at
    ) values (
      v_owner, 'authenticated', 'authenticated', 'demo-owner@timinit.mr', '',
      now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"full_name":"المالك التجريبي"}'::jsonb,
      now(), now()
    ) on conflict (id) do nothing;
  end if;

  -- Safety net in case the profile trigger did not fire.
  insert into public.profiles (id, full_name, city, terms_accepted_at)
  values (v_owner, 'المالك التجريبي', 'نواكشوط', now())
  on conflict (id) do nothing;

  ------------------------------------------------------------------
  -- 2. Businesses
  ------------------------------------------------------------------
  insert into public.businesses (id, owner_id, name, slug, business_type, description, city, phone, is_active) values
    ('22222222-2222-4222-8222-000000000001', v_owner, 'متجر أمان للتجارة', 'aman-store', 'shop', 'مواد غذائية وإلكترونيات ومستلزمات المنزل بأسعار منافسة، توصيل داخل نواكشوط.', 'نواكشوط', '+222 45 00 00 01', true),
    ('22222222-2222-4222-8222-000000000002', v_owner, 'ورشة النور للصيانة', 'nour-maintenance', 'service_provider', 'صيانة مكيفات وسيارات وسباكة وكهرباء على يد حرفيين معتمدين.', 'نواكشوط', '+222 45 00 00 02', true),
    ('22222222-2222-4222-8222-000000000003', v_owner, 'مؤسسة السالم لتأجير المعدات', 'salem-rental', 'rental', 'تأجير مولدات وآلات بناء ومعدات مناسبات لمدة يوم أو أسبوع أو شهر.', 'نواكشوط', '+222 45 00 00 03', true),
    ('22222222-2222-4222-8222-000000000004', v_owner, 'شركة بداية للنقل', 'bidaya-transport', 'transport', 'رحلات بين المدن بحافلات مريحة ومواعيد منتظمة يومياً.', 'نواكشوط', '+222 45 00 00 04', true),
    ('22222222-2222-4222-8222-000000000005', v_owner, 'مركز خدمة السيارات التجريبي', 'demo-auto-care', 'service_provider', 'خدمات تغيير زيوت السيارات وفحصها.', 'نواكشوط', null, true),
    ('22222222-2222-4222-8222-000000000006', v_owner, 'استوديو تصوير المناسبات التجريبي', 'demo-event-studio', 'service_provider', 'تصوير المناسبات والأعراس وخدمات المونتاج.', 'نواكشوط', null, true)
  on conflict (id) do nothing;

  ------------------------------------------------------------------
  -- 3. Stores (market)
  ------------------------------------------------------------------
  insert into public.stores (id, business_id, name, description, city, address, phone, category_id, is_active) values
    ('33333333-3333-4333-8333-000000000001', '22222222-2222-4222-8222-000000000001', 'المتجر الرئيسي - تفتاح', 'فرع العاصمة، حي تفتاح.', 'نواكشوط', 'تفتاح، شارع جمال عبد الناصر', '+222 45 00 00 01', (select id from public.categories where slug = 'food'), true),
    ('33333333-3333-4333-8333-000000000002', '22222222-2222-4222-8222-000000000001', 'متجر الإلكترونيات - الرياض', 'هواتف وإلكترونيات وسماعات.', 'نواكشوط', 'حي الرياض، سوق الرياض', '+222 45 00 00 05', (select id from public.categories where slug = 'electronics'), true),
    ('33333333-3333-4333-8333-000000000003', '22222222-2222-4222-8222-000000000001', 'متجر الأزياء التجريبي', 'ملابس وأحذية ومنتجات أزياء.', 'نواكشوط', 'نواكشوط', null, (select id from public.categories where slug = 'fashion'), true)
  on conflict (id) do nothing;

  ------------------------------------------------------------------
  -- 4. Products
  ------------------------------------------------------------------
  insert into public.products (id, store_id, category_id, name, description, price_mru, compare_at_price_mru, stock, image_url, is_active) values
    ('44444444-4444-4444-8444-000000000001', '33333333-3333-4333-8333-000000000001', (select id from public.categories where slug = 'food'), 'أرز حبوب طويلة 5 كغ', 'أرز مستورد حبوب طويلة، كيس 5 كيلوغرام.', 340, 390, 120, null, true),
    ('44444444-4444-4444-8444-000000000002', '33333333-3333-4333-8333-000000000001', (select id from public.categories where slug = 'food'), 'زيت عباد الشمس 1 لتر', 'زيت طهي نقي، عبوة 1 لتر.', 85, null, 200, null, true),
    ('44444444-4444-4444-8444-000000000003', '33333333-3333-4333-8333-000000000001', (select id from public.categories where slug = 'food'), 'سكر أبيض 1 كغ', 'سكر أبيض مكرر، عبوة 1 كيلوغرام.', 40, null, 300, null, true),
    ('44444444-4444-4444-8444-000000000004', '33333333-3333-4333-8333-000000000002', (select id from public.categories where slug = 'electronics'), 'هاتف ذكي 128 غيغابايت', 'هاتف ذكي شاشة 6.7 بوصة، ذاكرة 128 غيغابايت، بطارية 5000 مللي أمبير.', 6500, 7200, 15, null, true),
    ('44444444-4444-4444-8444-000000000005', '33333333-3333-4333-8333-000000000002', (select id from public.categories where slug = 'electronics'), 'سماعات بلوتوث لاسلكية', 'سماعات لاسلكية بعزل ضوضاء وعمر بطارية 30 ساعة.', 450, 550, 40, null, true),
    ('44444444-4444-4444-8444-000000000006', '33333333-3333-4333-8333-000000000002', (select id from public.categories where slug = 'electronics'), 'شاحن سريع 33 واط', 'شاحن جداري سريع مع كابل USB-C.', 220, null, 80, null, true),
    ('44444444-4444-4444-8444-000000000007', '33333333-3333-4333-8333-000000000001', (select id from public.categories where slug = 'home'), 'مروحة كهربائية عمودية', 'مروحة ثلاثية السرعات بارتفاع قابل للتعديل.', 1200, null, 25, null, true),
    ('44444444-4444-4444-8444-000000000008', '33333333-3333-4333-8333-000000000001', (select id from public.categories where slug = 'home'), 'طقم صحون 12 قطعة', 'طقم عشاء من البورسلين، 12 قطعة.', 1800, 2100, 18, null, true),
    ('44444444-4444-4444-8444-000000000009', '33333333-3333-4333-8333-000000000001', (select id from public.categories where slug = 'fashion'), 'ملحفة موريتانية تقليدية', 'ملحفة مصنوعة يدوياً بألوان تقليدية.', 2500, null, 30, null, true),
    ('44444444-4444-4444-8444-000000000010', '33333333-3333-4333-8333-000000000003', (select id from public.categories where slug = 'fashion'), 'حذاء رياضي مريح', 'حذاء رياضي للمشي اليومي، مقاسات 39 إلى 45.', 1400, 1600, 35, null, true)
  on conflict (id) do nothing;

  ------------------------------------------------------------------
  -- 5. Services
  ------------------------------------------------------------------
  insert into public.services (id, business_id, category_id, name, description, price_mru, duration_minutes, city, image_url, is_active) values
    ('55555555-5555-4555-8555-000000000001', '22222222-2222-4222-8222-000000000002', (select id from public.categories where slug = 'maintenance'), 'صيانة مكيّف منزلي', 'تنظيف وشحن غاز وفحص شامل للمكيّف سبليت.', 800, 90, 'نواكشوط', null, true),
    ('55555555-5555-4555-8555-000000000002', '22222222-2222-4222-8222-000000000005', (select id from public.categories where slug = 'maintenance'), 'تغيير زيت السيارة', 'تغيير الزيت والفلتر وفحص المستويات.', 350, 45, 'نواكشوط', null, true),
    ('55555555-5555-4555-8555-000000000003', '22222222-2222-4222-8222-000000000002', (select id from public.categories where slug = 'maintenance'), 'تركيب وصيانة السباكة', 'تركيب حنفيات وأحواض وإصلاح تسريبات المياه.', 500, 60, 'نواكشوط', null, true),
    ('55555555-5555-4555-8555-000000000004', '22222222-2222-4222-8222-000000000002', (select id from public.categories where slug = 'maintenance'), 'تمديدات كهرباء منزلية', 'تمديد وتوصيل الدوائر الكهربائية وتركيب المفاتيح.', 600, 90, 'نواكشوط', null, true),
    ('55555555-5555-4555-8555-000000000005', '22222222-2222-4222-8222-000000000002', (select id from public.categories where slug = 'crafts'), 'صيانة الحاسوب والهواتف', 'تشخيص وإصلاح أعطال الحاسوب والهواتف وتغيير الشاشات.', 700, 60, 'نواكشوط', null, true),
    ('55555555-5555-4555-8555-000000000006', '22222222-2222-4222-8222-000000000006', (select id from public.categories where slug = 'professional'), 'تصوير المناسبات', 'تصوير صور وفيديو للأعراس والمناسبات مع مونتاج.', 15000, 240, 'نواكشوط', null, true)
  on conflict (id) do nothing;

  ------------------------------------------------------------------
  -- 6. Rental items
  ------------------------------------------------------------------
  insert into public.rental_items (id, business_id, category_id, name, description, price_per_day_mru, deposit_mru, city, image_url, is_active) values
    ('66666666-6666-4666-8666-000000000001', '22222222-2222-4222-8222-000000000003', (select id from public.categories where slug = 'tools'), 'مولّد كهربائي 5 كيلوواط', 'مولّد ديزل هادئ مناسب للمنازل والمناسبات.', 2500, 15000, 'نواكشوط', null, true),
    ('66666666-6666-4666-8666-000000000002', '22222222-2222-4222-8222-000000000003', (select id from public.categories where slug = 'tools'), 'خلاطة إسمنت', 'خلاطة إسمنت 350 لتر لمواقع البناء.', 1800, 10000, 'نواكشوط', null, true),
    ('66666666-6666-4666-8666-000000000003', '22222222-2222-4222-8222-000000000003', (select id from public.categories where slug = 'tools'), 'سيارة نقل بيك أب', 'نقل بضائع وأثاث داخل المدينة، السائق متوفر.', 4000, 30000, 'نواكشوط', null, true),
    ('66666666-6666-4666-8666-000000000004', '22222222-2222-4222-8222-000000000003', (select id from public.categories where slug = 'tools'), 'خيمة مناسبات 100 شخص', 'خيمة مع إضاءة وكراسي للاحتفالات.', 12000, 50000, 'نواكشوط', null, true),
    ('66666666-6666-4666-8666-000000000005', '22222222-2222-4222-8222-000000000003', (select id from public.categories where slug = 'tools'), 'سلم ألمنيوم 6 أمتار', 'سلم ألمنيوم متين للأعمال المنزلية والورش.', 300, 2000, 'نواكشوط', null, true)
  on conflict (id) do nothing;

  ------------------------------------------------------------------
  -- 7. Transport: company, vehicles, drivers, routes, trips
  ------------------------------------------------------------------
  insert into public.transport_companies (id, business_id, license_number, is_active) values
    ('77777777-7777-4777-8777-000000000001', '22222222-2222-4222-8222-000000000004', 'TC-MR-2026-001', true)
  on conflict (id) do nothing;

  insert into public.vehicles (id, company_id, registration_number, vehicle_type, capacity, is_active) values
    ('88888888-8888-4888-8888-000000000001', '77777777-7777-4777-8777-000000000001', 'NKC-1001', 'bus', 50, true),
    ('88888888-8888-4888-8888-000000000002', '77777777-7777-4777-8777-000000000001', 'NKC-1002', 'minibus', 20, true)
  on conflict (id) do nothing;

  insert into public.drivers (id, company_id, full_name, license_number, is_verified, is_active) values
    ('99999999-9999-4999-8999-000000000001', '77777777-7777-4777-8777-000000000001', 'محمد ولد أحمد', 'DL-MR-2026-001', true, true),
    ('99999999-9999-4999-8999-000000000002', '77777777-7777-4777-8777-000000000001', 'أحمد ولد سالم', 'DL-MR-2026-002', true, true)
  on conflict (id) do nothing;

  insert into public.routes (id, company_id, origin, destination, is_active) values
    ('aaaaaaaa-aaaa-4aaa-8aaa-000000000001', '77777777-7777-4777-8777-000000000001', 'نواكشوط', 'نواذيبو', true),
    ('aaaaaaaa-aaaa-4aaa-8aaa-000000000002', '77777777-7777-4777-8777-000000000001', 'نواكشوط', 'كيفة', true),
    ('aaaaaaaa-aaaa-4aaa-8aaa-000000000003', '77777777-7777-4777-8777-000000000001', 'نواكشوط', 'روصو', true)
  on conflict (id) do nothing;

  insert into public.trips (id, route_id, vehicle_id, driver_id, departure_at, arrival_at, price_mru, seats_available, status) values
    ('bbbbbbbb-bbbb-4bbb-8bbb-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-000000000001', '88888888-8888-4888-8888-000000000001', '99999999-9999-4999-8999-000000000001', date_trunc('day', now()) + interval '1 day 7 hours', date_trunc('day', now()) + interval '1 day 19 hours', 900, 50, 'scheduled'),
    ('bbbbbbbb-bbbb-4bbb-8bbb-000000000002', 'aaaaaaaa-aaaa-4aaa-8aaa-000000000001', '88888888-8888-4888-8888-000000000001', '99999999-9999-4999-8999-000000000001', date_trunc('day', now()) + interval '2 days 9 hours 30 minutes', date_trunc('day', now()) + interval '2 days 21 hours 30 minutes', 900, 50, 'scheduled'),
    ('bbbbbbbb-bbbb-4bbb-8bbb-000000000003', 'aaaaaaaa-aaaa-4aaa-8aaa-000000000002', '88888888-8888-4888-8888-000000000002', '99999999-9999-4999-8999-000000000002', date_trunc('day', now()) + interval '1 day 14 hours', date_trunc('day', now()) + interval '2 days 1 hour', 1200, 20, 'scheduled'),
    ('bbbbbbbb-bbbb-4bbb-8bbb-000000000004', 'aaaaaaaa-aaaa-4aaa-8aaa-000000000002', '88888888-8888-4888-8888-000000000002', '99999999-9999-4999-8999-000000000002', date_trunc('day', now()) + interval '2 days 14 hours', date_trunc('day', now()) + interval '3 days 1 hour', 1200, 20, 'scheduled'),
    ('bbbbbbbb-bbbb-4bbb-8bbb-000000000005', 'aaaaaaaa-aaaa-4aaa-8aaa-000000000003', '88888888-8888-4888-8888-000000000002', '99999999-9999-4999-8999-000000000002', date_trunc('day', now()) + interval '1 day 9 hours 30 minutes', date_trunc('day', now()) + interval '1 day 15 hours 30 minutes', 350, 20, 'scheduled'),
    ('bbbbbbbb-bbbb-4bbb-8bbb-000000000006', 'aaaaaaaa-aaaa-4aaa-8aaa-000000000003', '88888888-8888-4888-8888-000000000001', '99999999-9999-4999-8999-000000000001', date_trunc('day', now()) + interval '2 days 14 hours', date_trunc('day', now()) + interval '2 days 20 hours', 350, 50, 'scheduled')
  on conflict (id) do nothing;

end
$seed$;

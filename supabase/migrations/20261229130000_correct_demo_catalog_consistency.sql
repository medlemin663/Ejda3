-- Correct only the fixed demo catalog records created by the demo seed migration.
-- This migration is intentionally not applied by this change set.
-- Existing trip schedules are left untouched because reservations may already reference them.
-- The historical seed migration below is restored byte-for-byte to its production version.

do $correction$
declare
  v_owner uuid;
begin
  select owner_id
    into v_owner
    from public.businesses
   where id = '22222222-2222-4222-8222-000000000001';

  if v_owner is null then
    raise notice 'Demo owner business not found; skipping demo catalog correction.';
    return;
  end if;

  update public.businesses
     set name = 'شركة بداية للنقل'
   where id = '22222222-2222-4222-8222-000000000004'
     and name = 'شركة بيداية للنقل';

  insert into public.businesses (
    id, owner_id, name, slug, business_type, description, city, phone, is_active
  ) values
    (
      '22222222-2222-4222-8222-000000000005',
      v_owner,
      'مركز خدمة السيارات التجريبي',
      'demo-auto-care',
      'service_provider',
      'خدمات تغيير زيوت السيارات وفحصها.',
      'نواكشوط',
      '',
      true
    ),
    (
      '22222222-2222-4222-8222-000000000006',
      v_owner,
      'استوديو تصوير المناسبات التجريبي',
      'demo-event-studio',
      'service_provider',
      'تصوير المناسبات والأعراس وخدمات المونتاج.',
      'نواكشوط',
      '',
      true
    )
  on conflict (id) do nothing;

  insert into public.stores (
    id, business_id, name, description, city, address, phone, category_id, is_active
  ) values (
    '33333333-3333-4333-8333-000000000003',
    '22222222-2222-4222-8222-000000000001',
    'متجر الأزياء التجريبي',
    'ملابس وأحذية ومنتجات أزياء.',
    'نواكشوط',
    'نواكشوط',
    null,
    (select id from public.categories where slug = 'fashion'),
    true
  )
  on conflict (id) do nothing;

  update public.products
     set store_id = '33333333-3333-4333-8333-000000000003'
   where id = '44444444-4444-4444-8444-000000000010'
     and store_id = '33333333-3333-4333-8333-000000000002';

  update public.services
     set business_id = '22222222-2222-4222-8222-000000000005'
   where id = '55555555-5555-4555-8555-000000000002'
     and business_id = '22222222-2222-4222-8222-000000000002';

  update public.services
     set business_id = '22222222-2222-4222-8222-000000000006'
   where id = '55555555-5555-4555-8555-000000000006'
     and business_id = '22222222-2222-4222-8222-000000000002';
end
$correction$;

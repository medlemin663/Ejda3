\\set ON_ERROR_STOP on

-- Isolated fixture for the forward-only demo catalog correction.
begin;

create table public.categories (
  id uuid primary key,
  slug text not null unique
);
insert into public.categories (id, slug)
values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'fashion');

create table public.businesses (
  id uuid primary key,
  owner_id uuid not null,
  name text not null,
  slug text not null,
  business_type text not null,
  description text not null,
  city text not null,
  phone text,
  is_active boolean not null
);
insert into public.businesses
  (id, owner_id, name, slug, business_type, description, city, phone, is_active)
values
  ('22222222-2222-4222-8222-000000000001', '11111111-1111-4111-8111-111111111111', 'متجر أمان', 'aman-store', 'shop', 'demo', 'نواكشوط', '', true),
  ('22222222-2222-4222-8222-000000000002', '11111111-1111-4111-8111-111111111111', 'ورشة النور', 'nour-maintenance', 'service_provider', 'demo', 'نواكشوط', '', true),
  ('22222222-2222-4222-8222-000000000003', '11111111-1111-4111-8111-111111111111', 'مؤسسة السالم', 'salem-rental', 'rental', 'demo', 'نواكشوط', '', true),
  ('22222222-2222-4222-8222-000000000004', '11111111-1111-4111-8111-111111111111', 'شركة بيداية للنقل', 'bidaya-transport', 'transport', 'demo', 'نواكشوط', '', true);

create table public.stores (
  id uuid primary key,
  business_id uuid not null,
  name text not null,
  description text not null,
  city text not null,
  address text not null,
  phone text,
  category_id uuid,
  is_active boolean not null
);
insert into public.stores
  (id, business_id, name, description, city, address, phone, category_id, is_active)
values
  ('33333333-3333-4333-8333-000000000002', '22222222-2222-4222-8222-000000000001', 'متجر الإلكترونيات', 'demo', 'نواكشوط', 'الرياض', '', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', true);

create table public.products (
  id uuid primary key,
  store_id uuid not null
);
insert into public.products (id, store_id)
values ('44444444-4444-4444-8444-000000000010', '33333333-3333-4333-8333-000000000002');

create table public.services (
  id uuid primary key,
  business_id uuid not null
);
insert into public.services (id, business_id)
values
  ('55555555-5555-4555-8555-000000000001', '22222222-2222-4222-8222-000000000002'),
  ('55555555-5555-4555-8555-000000000002', '22222222-2222-4222-8222-000000000002'),
  ('55555555-5555-4555-8555-000000000003', '22222222-2222-4222-8222-000000000002'),
  ('55555555-5555-4555-8555-000000000004', '22222222-2222-4222-8222-000000000002'),
  ('55555555-5555-4555-8555-000000000005', '22222222-2222-4222-8222-000000000002'),
  ('55555555-5555-4555-8555-000000000006', '22222222-2222-4222-8222-000000000002');

\\ir ../migrations/20261229130000_correct_demo_catalog_consistency.sql
\\ir ../migrations/20261229130000_correct_demo_catalog_consistency.sql

do $assert_demo_catalog$
begin
  if (select name from public.businesses
      where id = '22222222-2222-4222-8222-000000000004') <> 'شركة بداية للنقل' then
    raise exception 'FAIL: demo transport business name was not corrected';
  end if;

  if (select count(*) from public.businesses
      where id in (
        '22222222-2222-4222-8222-000000000005',
        '22222222-2222-4222-8222-000000000006'
      )) <> 2 then
    raise exception 'FAIL: expected demo service businesses were not created';
  end if;

  if not exists (
    select 1 from public.stores
    where id = '33333333-3333-4333-8333-000000000003'
      and business_id = '22222222-2222-4222-8222-000000000001'
  ) then
    raise exception 'FAIL: demo fashion store was not created';
  end if;

  if (select store_id from public.products
      where id = '44444444-4444-4444-8444-000000000010')
      <> '33333333-3333-4333-8333-000000000003' then
    raise exception 'FAIL: demo fashion product was not re-linked';
  end if;

  if (select business_id from public.services
      where id = '55555555-5555-4555-8555-000000000002')
      <> '22222222-2222-4222-8222-000000000005' then
    raise exception 'FAIL: demo auto-care service was not re-linked';
  end if;

  if (select business_id from public.services
      where id = '55555555-5555-4555-8555-000000000006')
      <> '22222222-2222-4222-8222-000000000006' then
    raise exception 'FAIL: demo photography service was not re-linked';
  end if;

  if (select business_id from public.services
      where id = '55555555-5555-4555-8555-000000000001')
      <> '22222222-2222-4222-8222-000000000002' then
    raise exception 'FAIL: unrelated demo service was modified';
  end if;
end;
$assert_demo_catalog$;

select 'PASS: demo catalog correction is idempotent and preserves unrelated records' as result;
rollback;

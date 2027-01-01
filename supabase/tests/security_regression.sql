\set ON_ERROR_STOP on

-- Minimal PostgreSQL 17 fixture for the audited migration.
-- This validates the real migration logic without connecting to Supabase production.
begin;

create role anon nologin;
create role authenticated nologin;
create role service_role nologin;

create schema auth;
create table auth.users (
  id uuid primary key,
  email text
);

create function auth.jwt()
returns jsonb
language sql
stable
as $jwt$
  select coalesce(
    nullif(current_setting('request.jwt.claims', true), '')::jsonb,
    '{}'::jsonb
  );
$jwt$;

create function auth.uid()
returns uuid
language sql
stable
as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid;
$$;

grant usage on schema auth to authenticated;
grant execute on function auth.uid() to authenticated, service_role;
grant execute on function auth.jwt() to authenticated, service_role;

create schema storage;
create table storage.buckets (
  id text primary key,
  name text not null,
  public boolean not null default false,
  file_size_limit bigint,
  allowed_mime_types text[]
);

insert into storage.buckets (id, name, public)
values ('listing-media', 'listing-media', false);

create type public.app_role as enum (
  'customer',
  'seller',
  'service_provider',
  'equipment_owner',
  'transport_company',
  'driver',
  'platform_admin',
  'super_admin',
  'moderator_ads',
  'moderator_merchants',
  'moderator_services',
  'moderator_transport',
  'moderator_disputes',
  'moderator_support',
  'moderator_finance'
);

create table public.user_roles (
  user_id uuid not null,
  role public.app_role not null,
  primary key (user_id, role)
);

alter table public.user_roles enable row level security;
create policy "Users read own roles"
on public.user_roles for select to authenticated
using (user_id = (select auth.uid()));

create table public.businesses (
  id uuid primary key,
  owner_id uuid not null,
  name text not null,
  verification_level integer not null default 1,
  referred_by_business_id uuid references public.businesses(id) on delete restrict
);

alter table public.businesses enable row level security;
grant select, update on public.businesses to authenticated;
create policy "Business owners read own business"
on public.businesses for select to authenticated
using (owner_id = (select auth.uid()));
create policy "Owners update businesses"
on public.businesses for update to authenticated
using (owner_id = (select auth.uid()))
with check (owner_id = (select auth.uid()) and verification_level = 1);

create table public.brokerage_listings (
  id uuid primary key,
  owner_id uuid not null,
  title text not null,
  status text not null
);

create table public.brokerage_agreements (
  id uuid primary key,
  listing_id uuid not null,
  owner_id uuid not null,
  broker_id uuid not null
);

alter table public.brokerage_listings enable row level security;
alter table public.brokerage_agreements enable row level security;
grant select on public.brokerage_listings, public.brokerage_agreements to authenticated;

create policy "Owners and signed-in brokers read open listings"
on public.brokerage_listings for select to authenticated
using (
  owner_id = (select auth.uid())
  or status = 'open'
  or exists (
    select 1 from public.brokerage_agreements a
    where a.listing_id = id and a.broker_id = (select auth.uid())
  )
);

create policy "Only agreement parties read terms"
on public.brokerage_agreements for select to authenticated
using (owner_id = (select auth.uid()) or broker_id = (select auth.uid()));

grant usage on schema public, storage to authenticated, anon, service_role;
grant select on storage.buckets to authenticated, anon, service_role;

insert into auth.users (id, email) values
  ('33333333-3333-4333-8333-333333333333', null),
  ('55555555-5555-4555-8555-555555555555', 'not-eligible@example.invalid');

insert into public.user_roles (user_id, role) values
  ('11111111-1111-4111-8111-111111111111', 'customer'),
  ('22222222-2222-4222-8222-222222222222', 'customer'),
  ('44444444-4444-4444-8444-444444444444', 'platform_admin');

insert into public.businesses (id, owner_id, name, verification_level) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '11111111-1111-4111-8111-111111111111', 'Verified owner business', 3),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', '44444444-4444-4444-8444-444444444444', 'Admin business', 1);

insert into public.brokerage_listings (id, owner_id, title, status)
values (
  'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
  '11111111-1111-4111-8111-111111111111',
  'Closed listing with broker agreement',
  'closed'
);

insert into public.brokerage_agreements (id, listing_id, owner_id, broker_id)
values (
  'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
  'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
  '11111111-1111-4111-8111-111111111111',
  '22222222-2222-4222-8222-222222222222'
);

create table public.business_referrals (
  id uuid primary key,
  referrer_business_id uuid,
  qualified_operation_id uuid
);

create schema extensions;

-- Minimal target tables for the additive query-index migration.
create table public.products (
  id uuid primary key,
  store_id uuid,
  category_id uuid,
  name text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create table public.services (
  id uuid primary key,
  business_id uuid,
  category_id uuid,
  city text not null default '',
  name text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create table public.rental_items (
  id uuid primary key,
  business_id uuid,
  category_id uuid,
  city text not null default '',
  name text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create table public.trips (
  id uuid primary key,
  route_id uuid,
  departure_at timestamptz not null,
  status text not null
);
create table public.orders (
  id uuid primary key,
  customer_id uuid not null,
  store_id uuid not null,
  status text not null,
  created_at timestamptz not null default now()
);
create table public.operations (
  id uuid primary key,
  customer_id uuid not null,
  business_id uuid,
  status text not null,
  created_at timestamptz not null default now()
);
create table public.support_tickets (
  id uuid primary key,
  status text not null,
  created_at timestamptz not null default now()
);
create table public.point_redemptions (
  id uuid primary key,
  status text not null,
  created_at timestamptz not null default now()
);


\ir ../migrations/20261225113000_live_database_security_regressions.sql

\ir ../migrations/20270101000000_business_referral_lookup_index.sql
\ir ../migrations/20270101010000_catalog_query_performance_indexes.sql

do $business_referral_index$
begin
  if to_regclass('public.business_referrals_referrer_business_id_idx') is null then
    raise exception 'FAIL: business referral referrer foreign-key index is missing';
  end if;
  if to_regclass('public.businesses_referred_by_business_id_idx') is null then
    raise exception 'FAIL: business self-referral foreign-key index is missing';
  end if;
end;
$business_referral_index$;

do $catalog_index_regression$
declare
  expected text[] := array[
    'point_redemptions_status_created_idx',
    'products_name_trgm_idx',
    'services_name_trgm_idx',
    'rental_items_name_trgm_idx',
    'products_active_created_idx',
    'products_active_category_created_idx',
    'products_active_store_created_idx',
    'services_active_created_idx',
    'services_active_category_created_idx',
    'services_active_city_created_idx',
    'rental_items_active_created_idx',
    'rental_items_active_category_created_idx',
    'rental_items_active_city_created_idx',
    'trips_scheduled_departure_idx',
    'trips_scheduled_route_departure_idx',
    'orders_customer_status_created_idx',
    'orders_store_status_created_idx',
    'operations_customer_status_created_idx',
    'operations_business_status_created_idx',
    'support_tickets_status_created_idx'
  ];
  actual_count integer;
  trigram_count integer;
begin
  select count(*) into actual_count
  from pg_indexes
  where schemaname = 'public' and indexname = any(expected);

  if actual_count <> cardinality(expected) then
    raise exception 'FAIL: expected % new data-layer indexes, found %', cardinality(expected), actual_count;
  end if;

  select count(*) into trigram_count
  from pg_indexes
  where schemaname = 'public'
    and indexname = any(array['products_name_trgm_idx','services_name_trgm_idx','rental_items_name_trgm_idx'])
    and indexdef ilike '%using gin%';

  if trigram_count <> 3 then
    raise exception 'FAIL: all three catalogue search indexes must use GIN';
  end if;

  if not exists (select 1 from pg_extension where extname = 'pg_trgm') then
    raise exception 'FAIL: pg_trgm extension was not installed';
  end if;
end;
$catalog_index_regression$;


-- DB-05: the first-admin bootstrap rejects NULL and non-eligible emails.
set local role authenticated;
select set_config('request.jwt.claims', '{"aal":"aal2","role":"authenticated"}', true);
select set_config('request.jwt.claim.sub', '33333333-3333-4333-8333-333333333333', true);

do $bootstrap_null_email$
begin
  begin
    perform public.bootstrap_super_admin();
    raise exception 'FAIL: bootstrap accepted a user with NULL email';
  exception
    when others then
      if sqlerrm <> 'Account is not eligible' then
        raise;
      end if;
  end;
end;
$bootstrap_null_email$;

select set_config('request.jwt.claim.sub', '55555555-5555-4555-8555-555555555555', true);

do $bootstrap_wrong_email$
begin
  begin
    perform public.bootstrap_super_admin();
    raise exception 'FAIL: bootstrap accepted a non-eligible email';
  exception
    when others then
      if sqlerrm <> 'Account is not eligible' then
        raise;
      end if;
  end;
end;
$bootstrap_wrong_email$;

-- Check the resulting role state as the fixture owner; authenticated users
-- intentionally do not have direct SELECT access to user_roles.
reset role;

do $bootstrap_no_escalation$
begin
  if exists (select 1 from public.user_roles where role = 'super_admin') then
    raise exception 'FAIL: rejected bootstrap attempts created a super admin';
  end if;
end;
$bootstrap_no_escalation$;

-- DB-06: an RPC with no authenticated subject must not withdraw an offer.
select set_config('request.jwt.claim.sub', '', true);

do $listing_offer_no_subject$
begin
  begin
    perform public.respond_listing_offer(
      'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
      'withdrawn'
    );
    raise exception 'FAIL: offer withdrawal accepted without auth.uid()';
  exception
    when others then
      if sqlerrm <> 'Authentication required' then
        raise;
      end if;
  end;
end;
$listing_offer_no_subject$;

-- DB-07: SQL NULL is not a valid order item array.
select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);

do $place_order_null_items$
begin
  begin
    perform public.place_order(
      'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
      null,
      '',
      ''
    );
    raise exception 'FAIL: place_order accepted SQL NULL items';
  exception
    when others then
      if sqlerrm <> 'Invalid order items' then
        raise;
      end if;
  end;
end;
$place_order_null_items$;

-- DB-01: an authenticated user may inspect their own role, not another user's role.
set local role authenticated;
select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);

do $role_lookup_own_and_other$
begin
  if not public.has_role('22222222-2222-4222-8222-222222222222', 'customer') then
    raise exception 'FAIL: user cannot inspect their own role';
  end if;
  if public.has_role('44444444-4444-4444-8444-444444444444', 'platform_admin') then
    raise exception 'FAIL: authenticated user can enumerate another user role';
  end if;
end;
$role_lookup_own_and_other$;

-- An authenticated database session without a subject must not probe another account's role.
select set_config('request.jwt.claim.sub', '', true);

do $role_lookup_missing_subject$
begin
  if public.has_role('44444444-4444-4444-8444-444444444444', 'platform_admin') then
    raise exception 'FAIL: authenticated caller without a subject can enumerate roles';
  end if;
end;
$role_lookup_missing_subject$;

select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);

-- DB-02: a broker with an agreement can read the closed listing tied to that agreement.
do $$
declare visible_count integer;
begin
  select count(*) into visible_count
  from public.brokerage_listings
  where id = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

  if visible_count <> 1 then
    raise exception 'FAIL: broker cannot read listing tied to their agreement';
  end if;
end;
$$;

-- A stranger without an agreement must not read that closed listing.
select set_config('request.jwt.claim.sub', '33333333-3333-4333-8333-333333333333', true);

do $$
declare visible_count integer;
begin
  select count(*) into visible_count
  from public.brokerage_listings
  where id = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

  if visible_count <> 0 then
    raise exception 'FAIL: unrelated user can read closed brokerage listing';
  end if;
end;
$$;

-- DB-03: business owner may edit ordinary fields, but not self-assign a higher trust level.
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
update public.businesses
set name = 'Updated by owner'
where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

do $$
begin
  begin
    update public.businesses
    set verification_level = 4
    where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

    raise exception 'FAIL: owner changed verification level without admin role';
  exception
    when insufficient_privilege then
      null;
  end;
end;
$$;

-- A platform admin may change the verification level of their own business.
select set_config('request.jwt.claim.sub', '44444444-4444-4444-8444-444444444444', true);
update public.businesses
set verification_level = 2
where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

reset role;

do $anon_check$
begin
  if has_function_privilege('anon', 'public.has_role(uuid, public.app_role)', 'EXECUTE') then
    raise exception 'FAIL: anon can execute the role lookup RPC';
  end if;
end;
$anon_check$;

-- Server-side service_role calls without an end-user JWT retain cross-user inspection.
set local role service_role;
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
select set_config('request.jwt.claim.sub', '', true);

do $service_role_check$
begin
  if not public.has_role('44444444-4444-4444-8444-444444444444', 'platform_admin') then
    raise exception 'FAIL: service_role lost its server-side role lookup capability';
  end if;
end;
$service_role_check$;

reset role;

do $$
declare
  owner_level integer;
  admin_level integer;
  bucket storage.buckets%rowtype;
begin
  select verification_level into owner_level
  from public.businesses
  where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

  select verification_level into admin_level
  from public.businesses
  where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

  select * into bucket from storage.buckets where id = 'listing-media';

  if owner_level <> 3 then
    raise exception 'FAIL: owner verification level changed unexpectedly';
  end if;
  if admin_level <> 2 then
    raise exception 'FAIL: platform admin could not update verification level';
  end if;
  if bucket.public is distinct from false then
    raise exception 'FAIL: listing media bucket must remain private';
  end if;
  if bucket.file_size_limit <> 10485760 then
    raise exception 'FAIL: listing media size limit is not 10 MiB';
  end if;
  if bucket.allowed_mime_types is distinct from
    array['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif']::text[]
  then
    raise exception 'FAIL: listing media MIME allow-list differs from expected';
  end if;
end;
$$;

select 'PASS: bootstrap and RPC guards, role privacy (including missing-subject sessions), brokerage visibility, business verification, and storage limits' as result;

rollback;

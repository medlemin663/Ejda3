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
  verification_level integer not null default 1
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
  business_id uuid,
  title text not null,
  description text not null default '',
  category text not null default '',
  city text not null default '',
  status text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.brokerage_agreements (
  id uuid primary key,
  listing_id uuid not null,
  owner_id uuid not null,
  broker_id uuid not null
);

create table public.brokerage_public_offers (
  id uuid primary key,
  agreement_id uuid not null,
  listing_id uuid not null,
  broker_id uuid not null,
  owner_id uuid not null,
  broker_display_name text not null,
  title text not null,
  description text not null default '',
  category text not null,
  city text not null,
  display_price_mru numeric not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.brokerage_promotions (
  id uuid primary key,
  public_offer_id uuid not null,
  requested_by uuid not null,
  placement text not null,
  duration_days integer not null,
  budget_mru numeric not null default 0,
  status text not null,
  starts_at timestamptz,
  ends_at timestamptz,
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.brokerage_listings enable row level security;
alter table public.brokerage_agreements enable row level security;
alter table public.brokerage_public_offers enable row level security;
alter table public.brokerage_promotions enable row level security;
grant select on public.brokerage_listings, public.brokerage_agreements to authenticated;
grant select on public.brokerage_public_offers, public.brokerage_promotions to anon, authenticated;
create policy "Customers see active brokerage offers"
on public.brokerage_public_offers for select to anon, authenticated
using (is_active or broker_id = (select auth.uid()) or owner_id = (select auth.uid()));
create policy "Customers see active promotions"
on public.brokerage_promotions for select to anon, authenticated
using (status = 'active' or requested_by = (select auth.uid()));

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

-- Reproduce the live trigger-function grant so the migration is regression-tested.
create function public.protect_business_referral()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as 'BEGIN RETURN NEW; END;';
grant execute on function public.protect_business_referral() to anon, authenticated;
create table public.referral_guard_fixture (id integer primary key);
create trigger referral_guard_fixture_before_insert
before insert on public.referral_guard_fixture
for each row execute function public.protect_business_referral();

insert into auth.users (id, email) values
  ('11111111-1111-4111-8111-111111111111', 'sender@example.invalid'),
  ('22222222-2222-4222-8222-222222222222', 'recipient-checker@example.invalid'),
  ('33333333-3333-4333-8333-333333333333', null),
  ('44444444-4444-4444-8444-444444444444', 'admin@example.invalid'),
  ('55555555-5555-4555-8555-555555555555', 'not-eligible@example.invalid');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  phone text,
  referral_code text unique
);

insert into public.profiles (id, full_name, phone, referral_code) values
  ('11111111-1111-4111-8111-111111111111', 'Target Recipient', '+22246000001', 'TARGET111'),
  ('22222222-2222-4222-8222-222222222222', 'Lookup Tester', '+22246000002', 'TESTER222'),
  ('33333333-3333-4333-8333-333333333333', 'Null Email User', '+22246000003', 'NULL333'),
  ('44444444-4444-4444-8444-444444444444', 'Platform Admin', '+22246000004', 'ADMIN444'),
  ('55555555-5555-4555-8555-555555555555', 'Ineligible User', '+22246000005', 'INEL555');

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

insert into public.brokerage_public_offers (
  id, agreement_id, listing_id, broker_id, owner_id, broker_display_name,
  title, description, category, city, display_price_mru, is_active
) values (
  'ffffffff-ffff-4fff-8fff-ffffffffffff',
  'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
  'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
  '22222222-2222-4222-8222-222222222222',
  '11111111-1111-4111-8111-111111111111',
  'Display Broker',
  'Customer-facing offer',
  'Public description',
  'other',
  'Nouakchott',
  125000,
  true
);

insert into public.brokerage_promotions (
  id, public_offer_id, requested_by, placement, duration_days, budget_mru,
  status, starts_at, ends_at, reviewed_by
) values (
  '99999999-9999-4999-8999-999999999999',
  'ffffffff-ffff-4fff-8fff-ffffffffffff',
  '22222222-2222-4222-8222-222222222222',
  'featured',
  7,
  500,
  'active',
  now() - interval '1 day',
  now() + interval '6 days',
  '44444444-4444-4444-8444-444444444444'
);

\ir ../migrations/20261225164135_live_database_security_regressions.sql
\ir ../migrations/20261229184211_revoke_public_trigger_function_execution.sql
\ir ../migrations/20261229184216_harden_point_recipient_lookup.sql
\ir ../migrations/20270102090000_harden_referral_trigger_search_path.sql
\ir ../migrations/20261229233000_brokerage_customer_privacy.sql

-- Trigger execution remains intact after revoking direct API execution.
insert into public.referral_guard_fixture (id) values (1);

-- SECURITY DEFINER trigger helper has an explicit trusted search path.
do $referral_search_path$
begin
  if not exists (
    select 1 from pg_proc
    where oid = 'public.protect_business_referral()'::regprocedure
      and proconfig @> array['search_path=public, pg_temp']::text[]
  ) then
    raise exception 'FAIL: referral trigger function search_path is not hardened';
  end if;
end;
$referral_search_path$;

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

-- DB-08: recipient lookup returns minimal identity data and is rate-limited per account.
set local role authenticated;
select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);

do $recipient_lookup_minimization_and_rate_limit$
declare
  v_recipient record;
  i integer;
begin
  select * into v_recipient
  from public.resolve_point_recipient('+22246000001');

  if v_recipient.id <> '11111111-1111-4111-8111-111111111111' then
    raise exception 'FAIL: recipient lookup did not resolve the expected phone';
  end if;
  if v_recipient.full_name <> 'Target Recipient' then
    raise exception 'FAIL: recipient lookup did not return the expected display name';
  end if;
  if v_recipient.referral_code is not null then
    raise exception 'FAIL: recipient lookup disclosed the recipient referral code';
  end if;

  for i in 2..10 loop
    perform * from public.resolve_point_recipient('TARGET111');
  end loop;

  begin
    perform * from public.resolve_point_recipient('TARGET111');
    raise exception 'FAIL: recipient lookup exceeded its rate limit';
  exception
    when others then
      if sqlerrm <> 'Too many recipient lookup attempts' then
        raise;
      end if;
  end;
end;
$recipient_lookup_minimization_and_rate_limit$;

-- DB-09: customer-facing brokerage reads cannot reveal the original owner's identity.
select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);

do $brokerage_customer_privacy$
declare visible_count integer; listing_row record;
begin
  if has_column_privilege('authenticated', 'public.brokerage_listings', 'owner_id', 'SELECT')
    or has_column_privilege('authenticated', 'public.brokerage_listings', 'business_id', 'SELECT') then
    raise exception 'FAIL: authenticated customers can select private brokerage listing identifiers';
  end if;
  if not has_column_privilege('authenticated', 'public.brokerage_public_offers', 'title', 'SELECT')
    or not has_column_privilege('authenticated', 'public.brokerage_public_offers', 'display_price_mru', 'SELECT')
    or not has_column_privilege('authenticated', 'public.brokerage_promotions', 'budget_mru', 'SELECT') then
    raise exception 'FAIL: authenticated customers lost required public brokerage display fields';
  end if;
  if has_column_privilege('authenticated', 'public.brokerage_public_offers', 'owner_id', 'SELECT')
    or has_column_privilege('authenticated', 'public.brokerage_public_offers', 'broker_id', 'SELECT')
    or has_column_privilege('authenticated', 'public.brokerage_public_offers', 'listing_id', 'SELECT')
    or has_column_privilege('authenticated', 'public.brokerage_public_offers', 'agreement_id', 'SELECT') then
    raise exception 'FAIL: authenticated customers can select private brokerage offer identifiers';
  end if;
  if has_column_privilege('authenticated', 'public.brokerage_promotions', 'requested_by', 'SELECT')
    or has_column_privilege('authenticated', 'public.brokerage_promotions', 'reviewed_by', 'SELECT') then
    raise exception 'FAIL: authenticated customers can identify promotion requester or reviewer';
  end if;
  select * into listing_row from public.get_brokerage_listings_for_user()
  where id = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
  if not found or listing_row.is_mine then raise exception 'FAIL: broker listing discovery did not return safe listing context'; end if;
  select count(*) into visible_count from public.get_my_brokerage_management_offers()
  where id = 'ffffffff-ffff-4fff-8fff-ffffffffffff' and owner_id = '11111111-1111-4111-8111-111111111111';
  if visible_count <> 1 then raise exception 'FAIL: a brokerage participant cannot read private offer context'; end if;
  select count(*) into visible_count from public.get_active_brokerage_public_offers()
  where id = 'ffffffff-ffff-4fff-8fff-ffffffffffff';
  if visible_count <> 1 then raise exception 'FAIL: active public brokerage offers are not discoverable'; end if;
end;
$brokerage_customer_privacy$;

select set_config('request.jwt.claim.sub', '33333333-3333-4333-8333-333333333333', true);
do $brokerage_private_offers_are_party_scoped$
declare visible_count integer;
begin
  select count(*) into visible_count from public.get_my_brokerage_management_offers()
  where id = 'ffffffff-ffff-4fff-8fff-ffffffffffff';
  if visible_count <> 0 then raise exception 'FAIL: unrelated user can read private brokerage offer context'; end if;
end;
$brokerage_private_offers_are_party_scoped$;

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

-- Agreement terms remain visible only to the owner and the named broker.
do $$
declare visible_count integer;
begin
  select count(*) into visible_count
  from public.brokerage_agreements
  where id = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';

  if visible_count <> 0 then
    raise exception 'FAIL: unrelated user can read private brokerage agreement terms';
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
  if has_table_privilege('anon', 'public.brokerage_agreements', 'SELECT') then
    raise exception 'FAIL: anon has direct access to private brokerage agreements';
  end if;
  if has_column_privilege('anon', 'public.brokerage_public_offers', 'owner_id', 'SELECT')
    or has_column_privilege('anon', 'public.brokerage_public_offers', 'listing_id', 'SELECT')
    or has_column_privilege('anon', 'public.brokerage_public_offers', 'agreement_id', 'SELECT')
    or has_column_privilege('anon', 'public.brokerage_promotions', 'requested_by', 'SELECT')
    or has_column_privilege('anon', 'public.brokerage_promotions', 'reviewed_by', 'SELECT') then
    raise exception 'FAIL: anon can read private brokerage owner or promotion identity fields';
  end if;
  if not has_column_privilege('anon', 'public.brokerage_public_offers', 'title', 'SELECT')
    or not has_column_privilege('anon', 'public.brokerage_public_offers', 'display_price_mru', 'SELECT') then
    raise exception 'FAIL: anon lost required public brokerage offer fields';
  end if;
  if has_function_privilege('anon', 'public.get_brokerage_listings_for_user()', 'EXECUTE')
    or has_function_privilege('anon', 'public.get_my_brokerage_management_offers()', 'EXECUTE') then
    raise exception 'FAIL: anon can execute private brokerage management RPCs';
  end if;
  if not has_function_privilege('anon', 'public.get_active_brokerage_public_offers()', 'EXECUTE') then
    raise exception 'FAIL: anon cannot discover safe active brokerage offers';
  end if;
  if has_function_privilege('anon', 'public.protect_business_referral()', 'EXECUTE')
    or has_function_privilege('authenticated', 'public.protect_business_referral()', 'EXECUTE') then
    raise exception 'FAIL: API roles can execute the internal referral trigger function';
  end if;
  if has_function_privilege('anon', 'public.resolve_point_recipient(text)', 'EXECUTE') then
    raise exception 'FAIL: anon can resolve point recipients';
  end if;
  if not has_function_privilege('authenticated', 'public.resolve_point_recipient(text)', 'EXECUTE') then
    raise exception 'FAIL: authenticated cannot resolve a point recipient';
  end if;
  if has_table_privilege('anon', 'public.point_recipient_lookup_limits', 'SELECT')
    or has_table_privilege('authenticated', 'public.point_recipient_lookup_limits', 'SELECT')
    or has_table_privilege('authenticated', 'public.point_recipient_lookup_limits', 'INSERT') then
    raise exception 'FAIL: API roles have direct access to the private recipient lookup limiter';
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

select 'PASS: bootstrap and RPC guards, role privacy, brokerage customer privacy, business verification, storage limits, and internal trigger ACLs' as result;

rollback;

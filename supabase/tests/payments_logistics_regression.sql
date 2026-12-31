\set ON_ERROR_STOP on
begin;

create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;

create schema auth;
create function auth.uid()
returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
grant usage on schema auth to anon, authenticated, service_role;
grant execute on function auth.uid() to authenticated, service_role;

create table public.profiles (
  id uuid primary key
);
create table public.businesses (
  id uuid primary key,
  owner_id uuid not null references public.profiles(id)
);
create table public.operations (
  id uuid primary key,
  customer_id uuid not null references public.profiles(id),
  business_id uuid references public.businesses(id)
);
create function public.is_business_owner(p_business_id uuid)
returns boolean language sql stable security definer set search_path = public, auth as $$
  select exists (
    select 1 from public.businesses b
    where b.id = p_business_id and b.owner_id = auth.uid()
  )
$$;
grant usage on schema public to anon, authenticated, service_role;
grant execute on function public.is_business_owner(uuid) to authenticated, service_role;
grant select on public.operations, public.businesses, public.profiles to authenticated;

insert into public.profiles(id) values
  ('11111111-1111-4111-8111-111111111111'),
  ('22222222-2222-4222-8222-222222222222'),
  ('33333333-3333-4333-8333-333333333333');
insert into public.businesses(id, owner_id) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','22222222-2222-4222-8222-222222222222');
insert into public.operations(id, customer_id, business_id) values
  ('aaaaaaaa-0000-4000-8000-000000000001','11111111-1111-4111-8111-111111111111','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  ('aaaaaaaa-0000-4000-8000-000000000002','33333333-3333-4333-8333-333333333333',null);

\ir ../migrations/20261231170000_payments_logistics_foundation.sql

-- Trusted server writes fixture records. The app's service-role key is never exposed to clients.
set local role service_role;
insert into public.delivery_partners(partner_key, display_name, status)
values ('sandbox-courier','Sandbox Courier','active'),
       ('pending-courier','Pending Courier','pending');

insert into public.payment_attempts(
  operation_id, idempotency_key, provider_transaction_id, amount_mru, created_by
) values
  ('aaaaaaaa-0000-4000-8000-000000000001','idem-order-a-0001','tm-sbx-order-a-0001',2500,'11111111-1111-4111-8111-111111111111'),
  ('aaaaaaaa-0000-4000-8000-000000000002','idem-order-b-0002','tm-sbx-order-b-0002',4000,'33333333-3333-4333-8333-333333333333');

insert into public.payment_provider_events(
  provider_delivery_id,event_type,provider_transaction_id,provider_status,
  payload_sha256,signature_verified,payment_attempt_id
)
select 'delivery-evt-001','payment-created','tm-sbx-order-a-0001','pending',
       repeat('a',64),true,id
from public.payment_attempts where provider_transaction_id='tm-sbx-order-a-0001';

insert into public.delivery_jobs(
  operation_id, partner_id, pickup_address, delivery_address, created_by
)
select 'aaaaaaaa-0000-4000-8000-000000000001',id,'Pickup, Nouakchott','Dropoff, Nouakchott',
       '11111111-1111-4111-8111-111111111111'
from public.delivery_partners where partner_key='sandbox-courier';

insert into public.delivery_events(delivery_job_id,status,note,event_source,external_event_id)
select id,'requested','Sandbox delivery request','platform','delivery-evt-platform-001'
from public.delivery_jobs;

reset role;

-- Customer sees only payment and delivery data attached to their operation.
set local role authenticated;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
do $customer_scope$
begin
  if (select count(*) from public.payment_attempts) <> 1 then
    raise exception 'FAIL: customer payment-attempt scope is not limited to own operation';
  end if;
  if (select count(*) from public.delivery_jobs) <> 1 then
    raise exception 'FAIL: customer delivery-job scope is not limited to own operation';
  end if;
  if (select count(*) from public.delivery_events) <> 1 then
    raise exception 'FAIL: customer cannot read own delivery timeline';
  end if;
end;
$customer_scope$;

-- A business owner can read the operation's payment and delivery records.
select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',true);
do $business_scope$
begin
  if (select count(*) from public.payment_attempts) <> 1 then
    raise exception 'FAIL: business owner cannot read their operation payment attempt';
  end if;
  if (select count(*) from public.delivery_jobs) <> 1 then
    raise exception 'FAIL: business owner cannot read their delivery job';
  end if;
end;
$business_scope$;

-- Unrelated user sees no operation-linked records.
select set_config('request.jwt.claim.sub','33333333-3333-4333-8333-333333333333',true);
do $unrelated_scope$
begin
  if (select count(*) from public.payment_attempts) <> 1 then
    raise exception 'FAIL: customer must see only their own one payment attempt';
  end if;
  if (select count(*) from public.delivery_jobs) <> 0 then
    raise exception 'FAIL: unrelated user can read another operation delivery job';
  end if;
end;
$unrelated_scope$;

-- No browser role may write provider, payment, or delivery records or inspect webhook payload metadata.
reset role;
do $privileges$
begin
  if has_table_privilege('authenticated','public.payment_attempts','INSERT')
     or has_table_privilege('authenticated','public.delivery_jobs','UPDATE')
     or has_table_privilege('authenticated','public.delivery_events','INSERT')
     or has_table_privilege('anon','public.payment_attempts','SELECT')
     or has_table_privilege('authenticated','public.payment_provider_events','SELECT') then
    raise exception 'FAIL: browser role has a forbidden payment/logistics privilege';
  end if;
end;
$privileges$;

-- A production environment row is rejected by the database-level sandbox gate.
set local role service_role;
do $sandbox_only$
begin
  begin
    insert into public.payment_attempts(
      operation_id,idempotency_key,provider_transaction_id,amount_mru,environment,created_by
    ) values (
      'aaaaaaaa-0000-4000-8000-000000000001',
      'idem-production-0001','tm-prod-order-a-0001',2500,'production',
      '11111111-1111-4111-8111-111111111111'
    );
    raise exception 'FAIL: production payment attempt passed the sandbox-only constraint';
  exception when check_violation then null;
  end;
end;
$sandbox_only$;
reset role;

set local role anon;
do $public_partners$
begin
  if (select count(*) from public.delivery_partners) <> 1 then
    raise exception 'FAIL: public partner catalogue must expose active partners only';
  end if;
end;
$public_partners$;
reset role;

select 'PASS: sandbox-only payment schema, provider event write isolation, operation-scoped RLS, and active partner visibility' as result;
rollback;

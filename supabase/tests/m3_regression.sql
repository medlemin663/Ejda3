\set ON_ERROR_STOP on
begin;

create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;

create schema auth;
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid;
$$;
grant usage on schema auth to authenticated, service_role;
grant execute on function auth.uid() to authenticated, service_role;

create schema storage;
create table storage.buckets(id text primary key,name text not null,public boolean not null default false,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text not null,name text not null);
grant usage on schema storage to authenticated, service_role;

create type public.operation_type as enum ('order','appointment','rental','trip');
create type public.operation_status as enum ('created','pending','confirmed','paid','in_progress','completed','cancelled','refunded','disputed');

create table public.profiles(id uuid primary key);
create table public.businesses(id uuid primary key,owner_id uuid not null references public.profiles(id),city text not null default '');
create table public.orders(id uuid primary key,status public.operation_status not null,delivery_address text not null default '',updated_at timestamptz not null default now());
create table public.operations(
  id uuid primary key,operation_type public.operation_type not null,source_id uuid not null,
  customer_id uuid not null references public.profiles(id),business_id uuid references public.businesses(id),
  amount_mru numeric(14,2) not null,status public.operation_status not null,
  financial_status text not null default 'collected',reference text not null,updated_at timestamptz not null default now()
);
create table public.operation_events(
  id uuid primary key default gen_random_uuid(),operation_id uuid not null,actor_id uuid,
  from_status public.operation_status,to_status public.operation_status not null,note text not null default '',
  created_at timestamptz not null default now()
);
create table public.notifications(
  id uuid primary key default gen_random_uuid(),user_id uuid not null,operation_id uuid,title text not null,body text not null
);
create table public.deal_commissions(
  id uuid primary key default gen_random_uuid(),operation_id uuid not null,
  eligible_amount_mru numeric(14,2) not null,platform_amount_mru numeric(14,2) not null,
  customer_referral_amount_mru numeric(14,2) not null default 0,
  merchant_referral_amount_mru numeric(14,2) not null default 0,status text not null default 'recorded'
);
create function public.is_business_owner(p_business_id uuid) returns boolean
language sql stable security definer set search_path=public as $$
  select exists(select 1 from public.businesses b where b.id=p_business_id and b.owner_id=auth.uid());
$$;
grant execute on function public.is_business_owner(uuid) to authenticated,service_role;
grant select on public.operations to authenticated;
grant select on public.businesses to authenticated;
grant all on public.deal_commissions to service_role;

insert into public.profiles(id) values
('11111111-1111-4111-8111-111111111111'),
('22222222-2222-4222-8222-222222222222');
insert into public.businesses(id,owner_id,city) values
('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','22222222-2222-4222-8222-222222222222','Nouakchott');
insert into public.orders(id,status,delivery_address) values
('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','paid','Tevragh Zeina');
insert into public.operations(id,operation_type,source_id,customer_id,business_id,amount_mru,status,financial_status,reference) values
('cccccccc-cccc-4ccc-8ccc-cccccccccccc','order','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','11111111-1111-4111-8111-111111111111','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',10000,'paid','collected','OP-M3-TEST');

\ir ../migrations/20270102100000_timinit_m3_delivery_trust_settlement.sql

set local role service_role;
select set_config('request.jwt.claims','{"role":"service_role"}',true);
insert into public.delivery_partners(partner_key,display_name,coverage_wilayas,coverage_communes,base_price_mru,max_weight_kg,status)
values('test-partner','Test partner',array['Nouakchott'],array['Tevragh Zeina'],300,20,'active');
reset role;

set local role authenticated;
select set_config('request.jwt.claims','{"role":"authenticated"}',true);
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
select public.request_delivery(
 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
 'Store pickup, Nouakchott',
 'Customer address, Tevragh Zeina',
 'Nouakchott',
 'Tevragh Zeina',
 5
) as delivery_id \gset
select set_config('m3.delivery_id', :'delivery_id', true);

do $delivery_match$
begin
  if not exists(select 1 from public.deliveries where id=current_setting('m3.delivery_id')::uuid and status='assigned') then
    raise exception 'FAIL: active covered partner was not assigned';
  end if;
end;
$delivery_match$;

reset role;
set local role service_role;
select set_config('request.jwt.claims','{"role":"service_role"}',true);
select public.record_delivery_status(current_setting('m3.delivery_id')::uuid,'picked_up','Picked up');
select public.record_delivery_status(current_setting('m3.delivery_id')::uuid,'in_transit','In transit');
select public.record_delivery_status(current_setting('m3.delivery_id')::uuid,'out_for_delivery','Out for delivery');

do $proof_required$
begin
  begin
    perform public.record_delivery_status(current_setting('m3.delivery_id')::uuid,'delivered','No proof');
    raise exception 'FAIL: delivery completed without proof';
  exception when others then
    if sqlerrm not like '%Verified photo or OTP proof is required%' then raise; end if;
  end;
end;
$proof_required$;

insert into public.delivery_proofs(delivery_id,proof_type,storage_path,verified)
values(current_setting('m3.delivery_id')::uuid,'photo','m3-test/proof.jpg',true);
select public.record_delivery_status(current_setting('m3.delivery_id')::uuid,'delivered','Proof checked');
reset role;

set local role authenticated;
select set_config('request.jwt.claims','{"role":"authenticated"}',true);
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
select public.confirm_delivery_receipt(current_setting('m3.delivery_id')::uuid);

insert into public.reviews(operation_id,delivery_id,reviewer_id,target_user_id,target_role,rating,comment)
values('cccccccc-cccc-4ccc-8ccc-cccccccccccc',current_setting('m3.delivery_id')::uuid,
'11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222','seller',5,'Good service');

reset role;
set local role authenticated;
select set_config('request.jwt.claims','{"role":"authenticated"}',true);
select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',true);
insert into public.reviews(operation_id,delivery_id,reviewer_id,target_user_id,target_role,rating,comment)
values('cccccccc-cccc-4ccc-8ccc-cccccccccccc',current_setting('m3.delivery_id')::uuid,
'22222222-2222-4222-8222-222222222222','11111111-1111-4111-8111-111111111111','buyer',5,'Prompt payment');

reset role;
set local role service_role;
select set_config('request.jwt.claims','{"role":"service_role"}',true);
insert into public.deal_commissions(operation_id,eligible_amount_mru,platform_amount_mru)
values('cccccccc-cccc-4ccc-8ccc-cccccccccccc',10000,500);
select public.preview_weekly_settlement('2026-12-27') as run_id \gset
select set_config('m3.run_id', :'run_id', true);

do $settlement_preview$
declare v_amount numeric; v_status text; v_count integer;
begin
  select amount_mru,status into v_amount,v_status from public.settlement_items where run_id=current_setting('m3.run_id')::uuid;
  select count(*) into v_count from public.settlement_items where run_id=current_setting('m3.run_id')::uuid;
  if v_count <> 1 or v_amount <> 9500 or v_status <> 'preview' then
    raise exception 'FAIL: settlement preview amount/status mismatch';
  end if;
  if exists(select 1 from public.settlement_items where run_id=current_setting('m3.run_id')::uuid and status='completed') then
    raise exception 'FAIL: preview created a completed payout';
  end if;
end;
$settlement_preview$;

reset role;
select 'PASS: partner matching, proof-gated delivery, buyer confirmation, reciprocal reviews and preview-only settlement' as result;
rollback;

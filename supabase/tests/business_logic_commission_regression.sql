\set ON_ERROR_STOP on

-- Isolated PostgreSQL 17 fixture for the authoritative commission business rule.
begin;

create role anon nologin;
create role authenticated nologin;

create schema auth;
create function auth.uid()
returns uuid language sql stable
as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid; $$;
grant usage on schema auth to authenticated;
grant execute on function auth.uid() to authenticated;

create table public.profiles (
  id uuid primary key,
  referred_by uuid
);
create table public.businesses (
  id uuid primary key,
  owner_id uuid not null,
  referred_by uuid
);
create table public.operations (
  id uuid primary key,
  business_id uuid not null,
  customer_id uuid not null,
  amount_mru numeric(14,2) not null,
  status text not null,
  financial_status text not null default 'uncollected',
  updated_at timestamptz not null default now()
);
create table public.payment_collections (
  id uuid primary key default gen_random_uuid(),
  operation_id uuid not null,
  amount_mru numeric(14,2) not null,
  status text not null
);
create table public.ledger_accounts (
  id uuid primary key,
  code text not null unique
);
create table public.ledger_transactions (
  id uuid primary key default gen_random_uuid(),
  operation_id uuid not null,
  reference text not null unique,
  kind text not null
);
create table public.ledger_entries (
  id uuid primary key default gen_random_uuid(),
  transaction_id uuid not null,
  account_id uuid not null,
  debit_mru numeric(14,2) not null default 0,
  credit_mru numeric(14,2) not null default 0
);
create table public.deal_commissions (
  id uuid primary key default gen_random_uuid(),
  operation_id uuid not null,
  ledger_transaction_id uuid not null unique,
  eligible_amount_mru numeric(14,2) not null,
  platform_amount_mru numeric(14,2) not null,
  customer_referral_amount_mru numeric(14,2) not null default 0,
  merchant_referral_amount_mru numeric(14,2) not null default 0,
  status text not null default 'recorded'
);

create function public.is_business_owner(p_business_id uuid)
returns boolean language sql stable
as $$
  select exists (
    select 1 from public.businesses
    where id = p_business_id and owner_id = auth.uid()
  );
$$;

insert into public.ledger_accounts(id, code) values
  ('10000000-0000-4000-8000-000000000001', 'COMMISSION_RECEIVABLE'),
  ('10000000-0000-4000-8000-000000000002', 'PLATFORM_COMMISSION_REVENUE'),
  ('10000000-0000-4000-8000-000000000003', 'CUSTOMER_REFERRAL_PAYABLE'),
  ('10000000-0000-4000-8000-000000000004', 'MERCHANT_REFERRAL_PAYABLE');

insert into public.profiles(id, referred_by) values
  ('20000000-0000-4000-8000-000000000001', null),
  ('20000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000099'),
  ('20000000-0000-4000-8000-000000000003', null),
  ('20000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-000000000099');

insert into public.businesses(id, owner_id, referred_by) values
  ('30000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', null),
  ('30000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000001', null),
  ('30000000-0000-4000-8000-000000000003', '40000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000098'),
  ('30000000-0000-4000-8000-000000000004', '40000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000098');

insert into public.operations(id, business_id, customer_id, amount_mru, status) values
  ('50000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 1000, 'completed'),
  ('50000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000002', 1000, 'completed'),
  ('50000000-0000-4000-8000-000000000003', '30000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000003', 1000, 'completed'),
  ('50000000-0000-4000-8000-000000000004', '30000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-000000000004', 1000, 'completed');

insert into public.payment_collections(operation_id, amount_mru, status)
select id, 1000, 'confirmed' from public.operations;

\ir ../migrations/20270101090000_correct_commission_base_and_referral_allocation.sql

select set_config('request.jwt.claim.sub', '40000000-0000-4000-8000-000000000001', true);

do $commission_cases$
declare
  v_id uuid;
  v_row public.deal_commissions%rowtype;
  v_count integer;
  v_debits numeric(14,2);
  v_credits numeric(14,2);
begin
  -- No referrals: platform alone receives the 5% base.
  v_id := public.close_deal_commission(
    '50000000-0000-4000-8000-000000000001', 'case-no-referral'
  );
  select * into v_row from public.deal_commissions where id = v_id;
  if v_row.platform_amount_mru <> 50
     or v_row.customer_referral_amount_mru <> 0
     or v_row.merchant_referral_amount_mru <> 0 then
    raise exception 'FAIL: no-referral commission must allocate 5%% to platform';
  end if;

  -- Customer referral only: 5% platform + 1% customer referral.
  v_id := public.close_deal_commission(
    '50000000-0000-4000-8000-000000000002', 'case-customer-referral'
  );
  select * into v_row from public.deal_commissions where id = v_id;
  if v_row.platform_amount_mru <> 50
     or v_row.customer_referral_amount_mru <> 10
     or v_row.merchant_referral_amount_mru <> 0 then
    raise exception 'FAIL: customer referral commission split is incorrect';
  end if;

  -- Merchant referral only: 5% platform + 1% merchant referral.
  v_id := public.close_deal_commission(
    '50000000-0000-4000-8000-000000000003', 'case-merchant-referral'
  );
  select * into v_row from public.deal_commissions where id = v_id;
  if v_row.platform_amount_mru <> 50
     or v_row.customer_referral_amount_mru <> 0
     or v_row.merchant_referral_amount_mru <> 10 then
    raise exception 'FAIL: merchant referral commission split is incorrect';
  end if;

  -- Both eligible: 5% platform + 1% + 1% = 7% total.
  v_id := public.close_deal_commission(
    '50000000-0000-4000-8000-000000000004', 'case-both-referrals'
  );
  select * into v_row from public.deal_commissions where id = v_id;
  if v_row.platform_amount_mru <> 50
     or v_row.customer_referral_amount_mru <> 10
     or v_row.merchant_referral_amount_mru <> 10 then
    raise exception 'FAIL: dual-referral commission split is incorrect';
  end if;

  select count(*) into v_count
  from public.ledger_transactions
  where reference = 'COMM-case-no-referral';
  if v_count <> 1 then
    raise exception 'FAIL: commission ledger transaction was not created exactly once';
  end if;

  -- Repeating the same stable reference must return the existing accrual.
  v_id := public.close_deal_commission(
    '50000000-0000-4000-8000-000000000001', 'case-no-referral'
  );
  select count(*) into v_count
  from public.ledger_transactions
  where reference = 'COMM-case-no-referral';
  if v_count <> 1 then
    raise exception 'FAIL: commission retry created a duplicate ledger transaction';
  end if;

  select coalesce(sum(debit_mru), 0), coalesce(sum(credit_mru), 0)
    into v_debits, v_credits
    from public.ledger_entries;
  if v_debits <> v_credits then
    raise exception 'FAIL: commission ledger entries are not balanced';
  end if;
end;
$commission_cases$;

select 'PASS: 5% base, customer-only 6%, merchant-only 6%, both-referrals 7%, stable-reference idempotency, and balanced ledger' as result;

rollback;

-- Independent business referrals, separate from personal account referrals.
-- Review-only migration. Do not apply to production without explicit approval.

alter table public.businesses
  add column if not exists referral_code text
  not null default ('BIZ-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))),
  add column if not exists referred_by_business_id uuid
  references public.businesses(id) on delete restrict;

create unique index if not exists businesses_referral_code_key
  on public.businesses (referral_code);
create index if not exists businesses_referred_by_business_id_idx
  on public.businesses (referred_by_business_id)
  where referred_by_business_id is not null;

create table if not exists public.business_referrals (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null unique references public.businesses(id) on delete cascade,
  referrer_id uuid not null references public.profiles(id) on delete restrict,
  referrer_business_id uuid references public.businesses(id) on delete restrict,
  referral_code text not null,
  status text not null default 'registered'
    check (status in ('registered','qualified','rejected','suspended')),
  qualified_operation_id uuid references public.operations(id) on delete restrict,
  qualified_at timestamptz,
  created_at timestamptz not null default now(),
  constraint business_referrals_source_check
    check (referrer_business_id is null or referrer_business_id <> business_id)
);

create unique index if not exists business_referrals_qualified_operation_key
  on public.business_referrals (qualified_operation_id)
  where qualified_operation_id is not null;
create index if not exists business_referrals_referrer_created_idx
  on public.business_referrals (referrer_id, created_at desc);

alter table public.business_referrals enable row level security;
revoke all on public.business_referrals from public, anon, authenticated;
grant select on public.business_referrals to authenticated;
grant all on public.business_referrals to service_role;

create policy "Referrers and business owners read business referrals"
  on public.business_referrals for select to authenticated
  using (
    referrer_id = (select auth.uid())
    or exists (
      select 1 from public.businesses b
       where b.id = business_id and b.owner_id = (select auth.uid())
    )
  );

create or replace function public.record_business_referral()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.referred_by is not null then
    if new.referred_by = new.owner_id then
      raise exception 'A business cannot refer itself';
    end if;
    if new.referred_by_business_id = new.id then
      raise exception 'A business cannot refer itself';
    end if;
    insert into public.business_referrals (business_id, referrer_id, referrer_business_id, referral_code)
    values (new.id, new.referred_by, new.referred_by_business_id,
      case when new.referred_by_business_id is not null then
        (select referral_code from public.businesses where id = new.referred_by_business_id)
      else
        (select referral_code from public.profiles where id = new.referred_by)
      end);
  end if;
  return new;
end;
$$;
revoke execute on function public.record_business_referral() from public, anon, authenticated;

create trigger record_business_referral_after_insert
after insert on public.businesses
for each row execute function public.record_business_referral();

create or replace function public.protect_business_referral()
returns trigger
language plpgsql
set search_path = public
as $protect_business_referral$
begin
  if new.referred_by is distinct from old.referred_by
     or new.referred_by_business_id is distinct from old.referred_by_business_id
     or new.referral_code is distinct from old.referral_code then
    raise exception 'Business referral fields are immutable';
  end if;
  new.updated_at := now();
  return new;
end;
$protect_business_referral$;

-- Business creation validates a referral code on the server and creates the
-- business + referral record in one transaction. Existing direct creation is
-- kept for non-referral registrations but cannot set referred_by.
drop policy if exists "Users create businesses" on public.businesses;
create policy "Users create businesses"
  on public.businesses for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and verification_level = 1
    and referred_by is null
    and referred_by_business_id is null
  );

-- Prevent clients from supplying or changing referral attribution and codes
-- through direct table inserts; the SECURITY DEFINER RPC owns that decision.
revoke insert on public.businesses from anon, authenticated;
grant insert (owner_id, name, slug, business_type, description, city, phone)
  on public.businesses to authenticated;

create or replace function public.create_business_with_referral(
  p_name text,
  p_slug text,
  p_business_type text,
  p_description text default '',
  p_city text default '',
  p_phone text default '',
  p_referral_code text default null
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_owner uuid := auth.uid();
  v_referrer uuid;
  v_referrer_business uuid;
  v_business_id uuid;
begin
  if v_owner is null then
    raise exception 'Authentication required';
  end if;
  if p_name is null or char_length(trim(p_name)) not between 2 and 120
     or p_slug is null or p_slug !~ '^[a-z0-9-]+$'
     or p_business_type not in ('individual','shop','organization','service_provider','rental','transport')
     or char_length(coalesce(p_description, '')) > 2000 then
    raise exception 'Invalid business details';
  end if;

  if nullif(upper(trim(coalesce(p_referral_code, ''))), '') is not null then
    if upper(trim(p_referral_code)) like 'BIZ-%' then
      select b.id, b.owner_id into v_referrer_business, v_referrer
        from public.businesses b
       where b.referral_code = upper(trim(p_referral_code))
         and b.owner_id <> v_owner
         and b.is_active = true;
    else
      select p.id into v_referrer
        from public.profiles p
       where p.referral_code = upper(trim(p_referral_code))
         and p.id <> v_owner;
    end if;
    if v_referrer is null then
      raise exception 'Business referral code is invalid or belongs to this account';
    end if;
  end if;

  insert into public.businesses (
    owner_id, name, slug, business_type, description, city, phone, referred_by, referred_by_business_id
  ) values (
    v_owner, trim(p_name), p_slug, p_business_type, coalesce(p_description, ''),
    coalesce(p_city, ''), coalesce(p_phone, ''), v_referrer, v_referrer_business
  )
  returning id into v_business_id;

  return v_business_id;
end;
$$;

revoke execute on function public.create_business_with_referral(text,text,text,text,text,text,text)
  from public, anon;
grant execute on function public.create_business_with_referral(text,text,text,text,text,text,text)
  to authenticated;

-- Qualify personal and business referrals independently, only after the full
-- operation amount is confirmed as collected and the operation is completed.
create or replace function public.qualify_referrals_after_full_collection()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_operation record;
  v_confirmed_collection numeric(14,2);
begin
  if new.status <> 'recorded' then
    return new;
  end if;

  select o.id, o.customer_id, o.business_id, o.status, o.amount_mru,
         p.referred_by as customer_referrer
    into v_operation
    from public.operations o
    join public.profiles p on p.id = o.customer_id
   where o.id = new.operation_id;

  if not found or v_operation.status <> 'completed'
     or v_operation.amount_mru <= 0 then
    return new;
  end if;

  select coalesce(sum(pc.amount_mru), 0)
    into v_confirmed_collection
    from public.payment_collections pc
   where pc.operation_id = new.operation_id
     and pc.status = 'confirmed';

  if v_confirmed_collection < v_operation.amount_mru then
    return new;
  end if;

  if v_operation.customer_referrer is not null
     and v_operation.customer_referrer <> v_operation.customer_id then
    update public.referrals
       set status = 'qualified',
           qualified_operation_id = new.operation_id,
           qualified_at = coalesce(qualified_at, now())
     where referee_id = v_operation.customer_id
       and referrer_id = v_operation.customer_referrer
       and status = 'registered'
       and qualified_operation_id is null;
  end if;

  update public.business_referrals
     set status = 'qualified',
         qualified_operation_id = new.operation_id,
         qualified_at = coalesce(qualified_at, now())
   where business_id = v_operation.business_id
     and status = 'registered'
     and qualified_operation_id is null;

  return new;
end;
$$;
revoke execute on function public.qualify_referrals_after_full_collection()
  from public, anon, authenticated;

drop trigger if exists qualify_referrals_after_commission_recorded on public.deal_commissions;
create trigger qualify_referrals_after_commission_recorded
after insert on public.deal_commissions
for each row execute function public.qualify_referrals_after_full_collection();

create or replace function public.reset_referrals_after_operation_refund()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.status = 'refunded' and old.status is distinct from 'refunded' then
    update public.referrals
       set status = 'registered',
           qualified_operation_id = null,
           qualified_at = null
     where qualified_operation_id = new.id
       and status = 'qualified';

    update public.business_referrals
       set status = 'registered',
           qualified_operation_id = null,
           qualified_at = null
     where qualified_operation_id = new.id
       and status = 'qualified';
  end if;
  return new;
end;
$$;
revoke execute on function public.reset_referrals_after_operation_refund()
  from public, anon, authenticated;

drop trigger if exists reset_referrals_after_operation_refund on public.operations;
create trigger reset_referrals_after_operation_refund
after update of status on public.operations
for each row execute function public.reset_referrals_after_operation_refund();

CREATE OR REPLACE FUNCTION public.close_deal_commission(p_operation_id uuid, p_reference text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_operation record;
  v_collected numeric(14,2);
  v_already numeric(14,2);
  v_eligible numeric(14,2);
  v_customer_referrer uuid;
  v_merchant_referrer uuid;
  v_business_owner uuid;
  v_customer_reward numeric(14,2) := 0;
  v_merchant_reward numeric(14,2) := 0;
  v_platform numeric(14,2);
  v_total numeric(14,2);
  v_transaction_id uuid;
  v_commission_id uuid;
  v_existing_operation_id uuid;
  v_existing_kind text;
  v_existing_commission public.deal_commissions%rowtype;
  v_receivable uuid;
  v_platform_account uuid;
  v_customer_account uuid;
  v_merchant_account uuid;
  v_reference text;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if p_operation_id is null
     or p_reference is null
     or char_length(trim(p_reference)) < 3 then
    raise exception 'A valid operation and commission reference are required';
  end if;

  v_reference := 'COMM-' || left(trim(p_reference), 100);

  select *
    into v_operation
    from public.operations
   where id = p_operation_id
   for update;

  if not found or not public.is_business_owner(v_operation.business_id) then
    raise exception 'Forbidden';
  end if;

  -- Check the stable reference before recalculating the eligible tranche.
  select operation_id, kind
    into v_existing_operation_id, v_existing_kind
    from public.ledger_transactions
   where reference = v_reference;

  if found then
    if v_existing_operation_id <> p_operation_id
       or v_existing_kind <> 'commission_accrual' then
      raise exception 'Commission reference is already used by another ledger transaction';
    end if;

    select *
      into v_existing_commission
      from public.deal_commissions
     where ledger_transaction_id = (
       select id from public.ledger_transactions where reference = v_reference
     );

    if not found or v_existing_commission.status <> 'recorded' then
      raise exception 'Existing commission reference is not an active accrual';
    end if;

    return v_existing_commission.id;
  end if;

  if v_operation.status <> 'completed' then
    raise exception 'Deal must be completed before financial close';
  end if;

  select coalesce(sum(amount_mru), 0)
    into v_collected
    from public.payment_collections
   where operation_id = p_operation_id
     and status = 'confirmed';

  select coalesce(sum(eligible_amount_mru), 0)
    into v_already
    from public.deal_commissions
   where operation_id = p_operation_id
     and status = 'recorded';

  v_eligible := least(v_collected, v_operation.amount_mru) - v_already;

  if v_eligible <= 0 then
    raise exception 'No newly collected eligible amount';
  end if;

  select p.referred_by, b.referred_by, b.owner_id
    into v_customer_referrer, v_merchant_referrer, v_business_owner
    from public.operations o
    join public.profiles p on p.id = o.customer_id
    left join public.businesses b on b.id = o.business_id
   where o.id = p_operation_id;

  if v_customer_referrer is not null
     and v_customer_referrer <> v_operation.customer_id then
    v_customer_reward := round(v_eligible * 0.01, 2);
  end if;

  if v_merchant_referrer is not null
     and v_merchant_referrer <> v_business_owner then
    v_merchant_reward := round(v_eligible * 0.01, 2);
  end if;

  v_total := round(v_eligible * 0.07, 2);
  if v_total <= 0 then
    raise exception 'Eligible amount is too small to produce a commission at MRU precision';
  end if;

  v_platform := v_total - v_customer_reward - v_merchant_reward;
  if v_platform < 0 then
    raise exception 'Referral allocations exceed the total commission';
  end if;

  select id into v_receivable
    from public.ledger_accounts
   where code = 'COMMISSION_RECEIVABLE';
  select id into v_platform_account
    from public.ledger_accounts
   where code = 'PLATFORM_COMMISSION_REVENUE';
  select id into v_customer_account
    from public.ledger_accounts
   where code = 'CUSTOMER_REFERRAL_PAYABLE';
  select id into v_merchant_account
    from public.ledger_accounts
   where code = 'MERCHANT_REFERRAL_PAYABLE';

  if v_receivable is null or v_platform_account is null
     or v_customer_account is null or v_merchant_account is null then
    raise exception 'Required commission ledger accounts are missing';
  end if;

  insert into public.ledger_transactions(operation_id, reference, kind)
  values (p_operation_id, v_reference, 'commission_accrual')
  returning id into v_transaction_id;

  insert into public.ledger_entries(transaction_id, account_id, debit_mru)
  values (v_transaction_id, v_receivable, v_total);

  insert into public.ledger_entries(transaction_id, account_id, credit_mru)
  values (v_transaction_id, v_platform_account, v_platform);

  if v_customer_reward > 0 then
    insert into public.ledger_entries(transaction_id, account_id, credit_mru)
    values (v_transaction_id, v_customer_account, v_customer_reward);
  end if;

  if v_merchant_reward > 0 then
    insert into public.ledger_entries(transaction_id, account_id, credit_mru)
    values (v_transaction_id, v_merchant_account, v_merchant_reward);
  end if;

  insert into public.deal_commissions(
    operation_id,
    ledger_transaction_id,
    eligible_amount_mru,
    platform_amount_mru,
    customer_referral_amount_mru,
    merchant_referral_amount_mru
  )
  values (
    p_operation_id,
    v_transaction_id,
    v_eligible,
    v_platform,
    v_customer_reward,
    v_merchant_reward
  )
  returning id into v_commission_id;

  update public.operations
     set financial_status = case
           when v_already + v_eligible >= amount_mru then 'closed'
           else 'partially_closed'
         end,
         updated_at = now()
   where id = p_operation_id;

  return v_commission_id;
end;
$function$
;

comment on table public.business_referrals is
  'Independent business-level referrals. A business owner may have a separate personal referral.';
comment on function public.create_business_with_referral(text,text,text,text,text,text,text) is
  'Creates a business and resolves its optional business referral code atomically.';
comment on function public.qualify_referrals_after_full_collection() is
  'Qualifies personal and business referrals separately after completed operations are fully collected.';
comment on function public.reset_referrals_after_operation_refund() is
  'Resets both personal and business referral qualification after an operation refund.';

-- Rollback guide (manual; review dependencies first):
-- Drop the new trigger/functions/table/index and businesses.referral_code.
-- Restore the previous business insert policy and previous qualification/refund
-- functions only after verifying no records depend on business_referrals.

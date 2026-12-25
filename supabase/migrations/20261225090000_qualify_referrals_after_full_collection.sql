-- Qualify referral records only after a completed operation is fully collected.
-- Both customer and merchant referrals may be qualified by the same operation.
-- This migration is authored for review; do not apply to production without approval.

-- A single completed operation can legitimately qualify both parties' referral records.
-- referee_id remains unique, so each referred account can qualify only once.
alter table public.referrals
  drop constraint if exists referrals_qualified_operation_id_key;

create index if not exists referrals_qualified_operation_idx
  on public.referrals (qualified_operation_id)
  where qualified_operation_id is not null;

create or replace function public.qualify_referrals_after_full_collection()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_operation record;
  v_customer_referrer uuid;
  v_business_owner uuid;
  v_merchant_referrer uuid;
  v_confirmed_collection numeric(14,2);
begin
  if new.status <> 'recorded' then
    return new;
  end if;

  select
    o.id,
    o.customer_id,
    o.business_id,
    o.status,
    o.amount_mru,
    p.referred_by as customer_referrer,
    b.owner_id as business_owner,
    b.referred_by as merchant_referrer
  into v_operation
  from public.operations o
  join public.profiles p on p.id = o.customer_id
  left join public.businesses b on b.id = o.business_id
  where o.id = new.operation_id;

  if not found
     or v_operation.status <> 'completed'
     or v_operation.amount_mru <= 0 then
    return new;
  end if;

  select coalesce(sum(pc.amount_mru), 0)
    into v_confirmed_collection
    from public.payment_collections pc
   where pc.operation_id = new.operation_id
     and pc.status = 'confirmed';

  -- Partial collections can accrue commissions, but do not qualify a referral.
  if v_confirmed_collection < v_operation.amount_mru then
    return new;
  end if;

  v_customer_referrer := v_operation.customer_referrer;
  v_business_owner := v_operation.business_owner;
  v_merchant_referrer := v_operation.merchant_referrer;

  if v_customer_referrer is not null
     and v_customer_referrer <> v_operation.customer_id then
    update public.referrals
       set status = 'qualified',
           qualified_operation_id = new.operation_id,
           qualified_at = coalesce(qualified_at, now())
     where referee_id = v_operation.customer_id
       and referrer_id = v_customer_referrer
       and status = 'registered'
       and qualified_operation_id is null;
  end if;

  if v_business_owner is not null
     and v_merchant_referrer is not null
     and v_merchant_referrer <> v_business_owner then
    update public.referrals
       set status = 'qualified',
           qualified_operation_id = new.operation_id,
           qualified_at = coalesce(qualified_at, now())
     where referee_id = v_business_owner
       and referrer_id = v_merchant_referrer
       and status = 'registered'
       and qualified_operation_id is null;
  end if;

  return new;
end;
$$;

revoke execute on function public.qualify_referrals_after_full_collection() from public, anon, authenticated;

create trigger qualify_referrals_after_commission_recorded
after insert on public.deal_commissions
for each row
execute function public.qualify_referrals_after_full_collection();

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
  end if;

  return new;
end;
$$;

revoke execute on function public.reset_referrals_after_operation_refund() from public, anon, authenticated;

create trigger reset_referrals_after_operation_refund
after update of status on public.operations
for each row
execute function public.reset_referrals_after_operation_refund();

comment on function public.qualify_referrals_after_full_collection() is
  'Qualifies customer and merchant referrals only after a completed operation has confirmed collections covering its full amount. Runs atomically after a recorded commission accrual.';
comment on function public.reset_referrals_after_operation_refund() is
  'Returns referral records qualified by a refunded operation to registered so a later eligible operation can qualify them.';

-- Rollback guidance (manual, only before relying on multiple referrals per operation):
--   drop trigger if exists reset_referrals_after_operation_refund on public.operations;
--   drop function if exists public.reset_referrals_after_operation_refund();
--   drop trigger if exists qualify_referrals_after_commission_recorded on public.deal_commissions;
--   drop function if exists public.qualify_referrals_after_full_collection();
--   drop index if exists public.referrals_qualified_operation_idx;
--   alter table public.referrals
--     add constraint referrals_qualified_operation_id_key unique (qualified_operation_id);
-- The final UNIQUE constraint can be restored only if no operation has qualified
-- more than one referral record; inspect and resolve duplicates before rollback.

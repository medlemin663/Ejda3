-- Align the authoritative database commission close with TIMINIT's approved
-- business rule: 5% platform base + 1% for each eligible referral party.
-- Existing posted commissions are intentionally not recalculated or rewritten.

create or replace function public.close_deal_commission(
  p_operation_id uuid,
  p_reference text
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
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

  -- Preserve the existing stable-reference idempotency contract.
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

  -- The platform always receives the base 5%. Referral rewards are additional
  -- allocations, not deductions from an unconditional 7% platform fee.
  v_platform := round(v_eligible * 0.05, 2);
  v_total := v_platform + v_customer_reward + v_merchant_reward;

  if v_total <= 0 then
    raise exception 'Eligible amount is too small to produce a commission at MRU precision';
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
$$;

revoke execute on function public.close_deal_commission(uuid, text) from public, anon;
grant execute on function public.close_deal_commission(uuid, text) to authenticated;

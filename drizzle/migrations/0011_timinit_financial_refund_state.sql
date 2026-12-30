-- Keep accounting reversals distinct from an actual cash refund.
-- A refunded operation with prior cash collections enters refund_pending.
-- The business must separately record that the full collected amount was paid
-- back. This is an owner attestation with a reference, not payment-processor
-- proof or customer confirmation.

alter table public.operations
  drop constraint if exists operations_financial_status_check;

alter table public.operations
  add constraint operations_financial_status_check
  check (financial_status in (
    'uncollected',
    'partially_collected',
    'collected',
    'partially_closed',
    'closed',
    'refund_pending',
    'refunded'
  ));

create table if not exists public.cash_refunds (
  id uuid primary key default gen_random_uuid(),
  operation_id uuid not null unique references public.operations(id) on delete restrict,
  amount_mru numeric(14,2) not null check (amount_mru > 0),
  reference text not null check (char_length(trim(reference)) >= 3),
  refunded_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now()
);

alter table public.cash_refunds enable row level security;
revoke all on public.cash_refunds from anon, authenticated;
grant select on public.cash_refunds to authenticated;
grant all on public.cash_refunds to service_role;

create policy "Operation participants read cash refunds"
  on public.cash_refunds
  for select
  to authenticated
  using (
    exists (
      select 1
        from public.operations o
       where o.id = operation_id
         and (
           o.customer_id = (select auth.uid())
           or (select public.is_business_owner(o.business_id))
         )
    )
  );

create or replace function public.reverse_deal_commissions()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_commission record;
  v_transaction_id uuid;
  v_entry record;
  v_collected numeric(14,2);
begin
  if new.status = 'refunded' and old.status is distinct from 'refunded' then
    -- Capture the original amount before collection rows are marked reversed.
    select coalesce(sum(amount_mru), 0)
      into v_collected
      from public.payment_collections
     where operation_id = new.id;

    for v_commission in
      select *
        from public.deal_commissions
       where operation_id = new.id
         and status = 'recorded'
       for update
    loop
      insert into public.ledger_transactions(operation_id, reference, kind)
      values (
        new.id,
        'REV-' || v_commission.id::text,
        'commission_reversal'
      )
      returning id into v_transaction_id;

      for v_entry in
        select *
          from public.ledger_entries
         where transaction_id = v_commission.ledger_transaction_id
      loop
        insert into public.ledger_entries(
          transaction_id, account_id, debit_mru, credit_mru
        )
        values (
          v_transaction_id,
          v_entry.account_id,
          v_entry.credit_mru,
          v_entry.debit_mru
        );
      end loop;

      update public.deal_commissions
         set status = 'reversed'
       where id = v_commission.id
         and status = 'recorded';
    end loop;

    update public.payment_collections
       set status = 'reversed'
     where operation_id = new.id
       and status = 'confirmed';

    update public.operations
       set financial_status = case
             when v_collected > 0 then 'refund_pending'
             else 'refunded'
           end,
           updated_at = now()
     where id = new.id;
  end if;

  return new;
end;
$$;

drop trigger if exists reverse_commissions_on_refund on public.operations;

create trigger reverse_commissions_on_refund
after update of status on public.operations
for each row
execute function public.reverse_deal_commissions();

create or replace function public.record_cash_refund(
  p_operation_id uuid,
  p_reference text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_operation record;
  v_collected numeric(14,2);
  v_existing public.cash_refunds%rowtype;
  v_refund_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if p_operation_id is null
     or p_reference is null
     or char_length(trim(p_reference)) < 3 then
    raise exception 'A valid operation and refund reference are required';
  end if;

  select *
    into v_operation
    from public.operations
   where id = p_operation_id
   for update;

  if not found or not public.is_business_owner(v_operation.business_id) then
    raise exception 'Forbidden';
  end if;

  if v_operation.status <> 'refunded' then
    raise exception 'Operation must be refunded before recording cash repayment';
  end if;

  select *
    into v_existing
    from public.cash_refunds
   where operation_id = p_operation_id;

  if found then
    if v_existing.reference = left(trim(p_reference), 120) then
      return v_existing.id;
    end if;
    raise exception 'A cash refund is already recorded for this operation';
  end if;

  -- Collections are retained as reversed audit records; sum both statuses.
  select coalesce(sum(amount_mru), 0)
    into v_collected
    from public.payment_collections
   where operation_id = p_operation_id;

  if v_collected <= 0 then
    update public.operations
       set financial_status = 'refunded',
           updated_at = now()
     where id = p_operation_id;
    raise exception 'No collected cash exists to refund';
  end if;

  insert into public.cash_refunds(
    operation_id, amount_mru, reference, refunded_by
  )
  values (
    p_operation_id, v_collected, left(trim(p_reference), 120), auth.uid()
  )
  returning id into v_refund_id;

  update public.operations
     set financial_status = 'refunded',
         updated_at = now()
   where id = p_operation_id;

  insert into public.notifications(user_id, operation_id, title, body)
  values (
    v_operation.customer_id,
    p_operation_id,
    'تم تسجيل إعادة المبلغ نقداً',
    'تم تسجيل إعادة مبلغ ' || v_collected::text || ' MRU — المرجع: ' || left(trim(p_reference), 120)
  );

  return v_refund_id;
end;
$$;

revoke execute on function public.record_cash_refund(uuid, text) from public, anon;
grant execute on function public.record_cash_refund(uuid, text) to authenticated;

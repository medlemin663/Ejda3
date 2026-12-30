-- Make cash-collection retries safe without allowing duplicate collection.
-- The operation row lock serializes retries and competing collection attempts.
-- Reusing the same operation/reference/amount returns the original collection;
-- reusing the reference with a different amount is rejected.

create or replace function public.record_cash_collection(
  p_operation_id uuid,
  p_amount_mru numeric,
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
  v_reference text;
  v_existing public.payment_collections%rowtype;
  v_collection_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if p_operation_id is null
     or p_amount_mru is null
     or p_amount_mru <= 0
     or p_amount_mru > 1000000000
     or p_amount_mru <> round(p_amount_mru, 2)
     or p_reference is null
     or char_length(trim(p_reference)) < 3 then
    raise exception 'Invalid collection';
  end if;

  v_reference := left(trim(p_reference), 120);

  select *
    into v_operation
    from public.operations
   where id = p_operation_id
   for update;

  if not found or not public.is_business_owner(v_operation.business_id) then
    raise exception 'Forbidden';
  end if;

  -- Idempotency check occurs under the operation lock, before balance checks.
  select *
    into v_existing
    from public.payment_collections
   where operation_id = p_operation_id
     and reference = v_reference;

  if found then
    if v_existing.amount_mru = p_amount_mru
       and v_existing.status = 'confirmed' then
      return v_existing.id;
    end if;
    raise exception 'Collection reference already exists with different or reversed data';
  end if;

  if v_operation.status in ('cancelled', 'refunded', 'disputed') then
    raise exception 'Closed operation';
  end if;

  select coalesce(sum(amount_mru), 0)
    into v_collected
    from public.payment_collections
   where operation_id = p_operation_id
     and status = 'confirmed';

  if v_collected + p_amount_mru > v_operation.amount_mru then
    raise exception 'Collection exceeds operation amount';
  end if;

  insert into public.payment_collections(
    operation_id, amount_mru, reference, collected_by
  )
  values (
    p_operation_id, p_amount_mru, v_reference, auth.uid()
  )
  returning id into v_collection_id;

  update public.operations
     set financial_status = case
           when v_collected + p_amount_mru >= amount_mru then 'collected'
           else 'partially_collected'
         end,
         updated_at = now()
   where id = p_operation_id;

  insert into public.notifications(user_id, operation_id, title, body)
  values (
    v_operation.customer_id,
    p_operation_id,
    'تم توثيق تحصيل مالي',
    'المبلغ المحصل: ' || p_amount_mru::text || ' MRU — ' || v_operation.reference
  );

  return v_collection_id;
end;
$$;

revoke execute on function public.record_cash_collection(uuid, numeric, text) from public, anon;
grant execute on function public.record_cash_collection(uuid, numeric, text) to authenticated;

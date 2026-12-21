-- Enforce an explicit, server-side operation state machine.
-- Business owners may advance an operation only through supported lifecycle steps.
-- Customers may cancel only their own pending or confirmed operations.
-- Paid/in-progress operations cannot be silently cancelled; use the refund/dispute path.

create or replace function public.transition_operation(
  p_operation_id uuid,
  p_status public.operation_status,
  p_note text default ''
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_operation public.operations%rowtype;
  v_is_owner boolean;
  v_allowed boolean := false;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if p_status is null then
    raise exception 'Target status is required';
  end if;

  select *
    into v_operation
    from public.operations
   where id = p_operation_id
   for update;

  if not found then
    raise exception 'Operation not found';
  end if;

  v_is_owner := v_operation.business_id is not null
    and public.is_business_owner(v_operation.business_id);

  -- Idempotent retries are accepted only for an authenticated participant.
  if v_operation.status = p_status then
    if not v_is_owner and v_operation.customer_id <> auth.uid() then
      raise exception 'Forbidden';
    end if;
    return p_operation_id;
  end if;

  if v_is_owner then
    v_allowed := case v_operation.status
      when 'created' then p_status in ('pending', 'cancelled')
      when 'pending' then p_status in ('confirmed', 'cancelled')
      when 'confirmed' then p_status in ('paid', 'in_progress', 'completed', 'cancelled')
      when 'paid' then p_status in ('in_progress', 'completed')
      when 'in_progress' then p_status = 'completed'
      when 'completed' then p_status in ('refunded', 'disputed')
      when 'disputed' then p_status = 'refunded'
      else false
    end;

    if not v_allowed then
      raise exception 'Invalid business transition: % -> %',
        v_operation.status, p_status;
    end if;
  else
    if v_operation.customer_id <> auth.uid()
       or v_operation.status not in ('pending', 'confirmed')
       or p_status <> 'cancelled' then
      raise exception 'Forbidden transition';
    end if;
  end if;

  update public.operations
     set status = p_status,
         updated_at = now()
   where id = p_operation_id;

  insert into public.operation_events(
    operation_id, actor_id, from_status, to_status, note
  )
  values (
    p_operation_id,
    auth.uid(),
    v_operation.status,
    p_status,
    left(coalesce(p_note, ''), 1000)
  );

  insert into public.notifications(user_id, operation_id, title, body)
  values (
    v_operation.customer_id,
    p_operation_id,
    'تم تحديث حالة عمليتك',
    'الحالة الجديدة: ' || p_status::text || ' — ' || v_operation.reference
  );

  if v_operation.operation_type = 'order' then
    update public.orders
       set status = p_status,
           updated_at = now()
     where id = v_operation.source_id;

    -- Restore stock only on the single permitted transition into a terminal
    -- cancellation/refund state. The operation row lock prevents duplicate
    -- concurrent transitions from restoring stock more than once.
    if p_status in ('cancelled', 'refunded') then
      update public.products p
         set stock = p.stock + oi.quantity,
             updated_at = now()
        from public.order_items oi
       where oi.order_id = v_operation.source_id
         and oi.product_id = p.id;
    end if;

  elsif v_operation.operation_type = 'appointment' then
    update public.appointments
       set status = p_status
     where id = v_operation.source_id;

  elsif v_operation.operation_type = 'rental' then
    update public.rental_bookings
       set status = p_status
     where id = v_operation.source_id;

  elsif v_operation.operation_type = 'trip' then
    update public.trip_bookings
       set status = p_status
     where id = v_operation.source_id;

    if p_status in ('cancelled', 'refunded') then
      update public.trips
         set seats_available = seats_available + 1
       where id = (
         select trip_id
           from public.trip_bookings
          where id = v_operation.source_id
       );
    end if;
  end if;

  return p_operation_id;
end;
$$;

revoke execute on function public.transition_operation(
  uuid, public.operation_status, text
) from public, anon;

grant execute on function public.transition_operation(
  uuid, public.operation_status, text
) to authenticated;

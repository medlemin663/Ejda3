-- Serialize transfers per sender before checking daily/monthly limits.
-- The previous implementation checked the aggregate limits before locking the
-- sender's loyalty account. Two concurrent transfers could both observe the
-- same pre-transfer totals and jointly exceed the configured limit.
create or replace function public.execute_point_transfer(
  p_approval_id uuid,
  p_idempotency_key text
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_approval record;
  v_policy record;
  v_transfer_id uuid;
  v_lock uuid;
  v_daily integer;
  v_monthly integer;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select id
    into v_transfer_id
    from public.point_transfers
   where sender_id = auth.uid()
     and idempotency_key = p_idempotency_key;

  if found then
    return v_transfer_id;
  end if;

  select *
    into v_approval
    from public.point_transfer_approvals
   where id = p_approval_id
     and sender_id = auth.uid()
     and purpose = 'transfer'
     and used_at is null
     and expires_at > now()
   for update;

  if not found then
    raise exception 'Confirmation expired or invalid';
  end if;

  select *
    into v_policy
    from public.point_policies
   where id = true;

  if not v_policy.transfer_enabled
     or v_approval.points < v_policy.minimum_transfer then
    raise exception 'Point transfers are unavailable';
  end if;

  -- Lock sender and recipient accounts in a stable order first. A second
  -- transfer from the same sender waits here and then observes the first
  -- committed transfer in its daily/monthly aggregate checks below.
  for v_lock in
    select user_id
      from public.loyalty_accounts
     where user_id in (v_approval.sender_id, v_approval.recipient_id)
     order by user_id
     for update
  loop
    null;
  end loop;

  select coalesce(sum(points), 0)
    into v_daily
    from public.point_transfers
   where sender_id = auth.uid()
     and created_at >= date_trunc('day', now());

  select coalesce(sum(points), 0)
    into v_monthly
    from public.point_transfers
   where sender_id = auth.uid()
     and created_at >= date_trunc('month', now());

  if v_daily + v_approval.points > v_policy.daily_transfer_limit
     or v_monthly + v_approval.points > v_policy.monthly_transfer_limit then
    raise exception 'Transfer limit exceeded';
  end if;

  if (
    select available_points
      from public.loyalty_accounts
     where user_id = v_approval.sender_id
  ) < v_approval.points then
    raise exception 'Insufficient points';
  end if;

  insert into public.point_transfers(
    sender_id,
    recipient_id,
    points,
    idempotency_key
  )
  values (
    v_approval.sender_id,
    v_approval.recipient_id,
    v_approval.points,
    p_idempotency_key
  )
  returning id into v_transfer_id;

  update public.loyalty_accounts
     set available_points = available_points - v_approval.points,
         updated_at = now()
   where user_id = v_approval.sender_id;

  update public.loyalty_accounts
     set available_points = available_points + v_approval.points,
         updated_at = now()
   where user_id = v_approval.recipient_id;

  insert into public.loyalty_transactions(user_id, points, kind, description)
  values
    (v_approval.sender_id, -v_approval.points, 'transfer_out', 'تحويل نقاط إلى مستخدم'),
    (v_approval.recipient_id, v_approval.points, 'transfer_in', 'نقاط مستلمة من مستخدم');

  update public.point_transfer_approvals
     set used_at = now()
   where id = p_approval_id;

  insert into public.notifications(user_id, title, body, kind)
  values
    (v_approval.sender_id, 'تم تحويل النقاط', 'أرسلت ' || v_approval.points::text || ' نقطة بنجاح', 'loyalty'),
    (v_approval.recipient_id, 'استلمت نقاطاً', 'وصلك ' || v_approval.points::text || ' نقطة', 'loyalty');

  return v_transfer_id;
end;
$$;

revoke execute on function public.execute_point_transfer(uuid, text)
  from public, anon;
grant execute on function public.execute_point_transfer(uuid, text)
  to authenticated, service_role;

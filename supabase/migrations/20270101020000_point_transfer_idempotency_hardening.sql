-- Harden the existing points-transfer idempotency contract.
-- This is an additive migration. It does not create a cash wallet or alter cash-ledger rows.

alter table public.point_transfers
  add column if not exists request_hash text;

-- Backfill historical transfers deterministically so the column can be NOT NULL.
update public.point_transfers
   set request_hash = encode(
     sha256(convert_to(jsonb_build_object(
       'operation', 'execute_point_transfer',
       'sender_id', sender_id,
       'recipient_id', recipient_id,
       'points', points
     )::text, 'UTF8')),
     'hex'
   )
 where request_hash is null;

alter table public.point_transfers
  alter column request_hash set not null;

create or replace function public.execute_point_transfer(
  p_approval_id uuid,
  p_idempotency_key text
)
returns uuid
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_approval public.point_transfer_approvals%rowtype;
  v_policy public.point_policies%rowtype;
  v_existing public.point_transfers%rowtype;
  v_transfer_id uuid;
  v_lock uuid;
  v_request_hash text;
  v_daily integer;
  v_monthly integer;
  v_sender_balance integer;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if p_idempotency_key is null
     or length(btrim(p_idempotency_key)) < 16
     or length(p_idempotency_key) > 200 then
    raise exception using
      errcode = '22023',
      message = 'A valid idempotency key is required';
  end if;

  -- Serialize reuse of the same key even when callers race with different
  -- approval IDs. The lock is transaction-scoped and does not persist state.
  perform pg_advisory_xact_lock(
    hashtextextended(auth.uid()::text || ':' || p_idempotency_key, 0)
  );

  -- Lock the approval before checking for a replay. It remains readable after
  -- use/expiry so a legitimate retry can still reproduce the original result.
  select *
    into v_approval
    from public.point_transfer_approvals
   where id = p_approval_id
     and sender_id = auth.uid()
     and purpose = 'transfer'
   for update;

  if not found then
    raise exception using
      errcode = '22023',
      message = 'Confirmation expired or invalid';
  end if;

  -- Hash the canonical business intent, not client-supplied JSON formatting.
  -- Different approval IDs with identical transfer intent are equivalent.
  v_request_hash := encode(
    sha256(convert_to(jsonb_build_object(
      'operation', 'execute_point_transfer',
      'sender_id', v_approval.sender_id,
      'recipient_id', v_approval.recipient_id,
      'points', v_approval.points
    )::text, 'UTF8')),
    'hex'
  );

  select *
    into v_existing
    from public.point_transfers
   where sender_id = auth.uid()
     and idempotency_key = p_idempotency_key;

  if found then
    if v_existing.request_hash <> v_request_hash then
      raise exception using
        errcode = '22023',
        message = 'Idempotency key was already used with a different transfer payload';
    end if;

    -- A server retry may have created a fresh short-lived approval before
    -- reaching this RPC. Consume that duplicate approval as part of the replay.
    update public.point_transfer_approvals
       set used_at = coalesce(used_at, now())
     where id = p_approval_id;

    return v_existing.id;
  end if;

  if v_approval.used_at is not null or v_approval.expires_at <= now() then
    raise exception using
      errcode = '22023',
      message = 'Confirmation expired or invalid';
  end if;

  select *
    into v_policy
    from public.point_policies
   where id = true;

  if not found or not v_policy.transfer_enabled
     or v_approval.points < v_policy.minimum_transfer then
    raise exception 'Point transfers are unavailable';
  end if;

  -- Lock sender and recipient accounts in a deterministic order. This both
  -- prevents negative balances and serializes per-sender limit calculations.
  for v_lock in
    select user_id
      from public.loyalty_accounts
     where user_id in (v_approval.sender_id, v_approval.recipient_id)
     order by user_id
     for update
  loop
    null;
  end loop;

  if (select count(*)
        from public.loyalty_accounts
       where user_id in (v_approval.sender_id, v_approval.recipient_id)) <> 2 then
    raise exception 'Loyalty account unavailable';
  end if;

  select available_points
    into v_sender_balance
    from public.loyalty_accounts
   where user_id = v_approval.sender_id;

  if v_sender_balance < v_approval.points then
    raise exception 'Insufficient points';
  end if;

  -- Evaluate limits only after acquiring the sender account lock. Transfers
  -- with different keys from the same sender therefore cannot race past limits.
  select coalesce(sum(points), 0)::integer
    into v_daily
    from public.point_transfers
   where sender_id = auth.uid()
     and created_at >= date_trunc('day', now());

  select coalesce(sum(points), 0)::integer
    into v_monthly
    from public.point_transfers
   where sender_id = auth.uid()
     and created_at >= date_trunc('month', now());

  if v_daily + v_approval.points > v_policy.daily_transfer_limit
     or v_monthly + v_approval.points > v_policy.monthly_transfer_limit then
    raise exception 'Transfer limit exceeded';
  end if;

  insert into public.point_transfers(
    sender_id, recipient_id, points, idempotency_key, request_hash
  )
  values (
    v_approval.sender_id,
    v_approval.recipient_id,
    v_approval.points,
    p_idempotency_key,
    v_request_hash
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

  insert into public.loyalty_transactions(
    user_id, points, kind, description
  )
  values
    (v_approval.sender_id, -v_approval.points, 'transfer_out', 'تحويل نقاط إلى مستخدم'),
    (v_approval.recipient_id, v_approval.points, 'transfer_in', 'نقاط مستلمة من مستخدم');

  update public.point_transfer_approvals
     set used_at = now()
   where id = p_approval_id;

  insert into public.notifications(user_id, title, body, kind)
  values
    (v_approval.sender_id, 'تم تحويل النقاط',
     'أرسلت ' || v_approval.points::text || ' نقطة بنجاح', 'loyalty'),
    (v_approval.recipient_id, 'استلمت نقاطاً',
     'وصلك ' || v_approval.points::text || ' نقطة', 'loyalty');

  return v_transfer_id;
end;
$function$;

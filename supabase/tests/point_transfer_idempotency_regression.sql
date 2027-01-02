\set ON_ERROR_STOP on

-- Isolated PostgreSQL regression for point-transfer idempotency and locking.
begin;

create schema auth;
create function auth.uid()
returns uuid
language sql
stable
as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid;
$$;

create table public.point_transfer_approvals (
  id uuid primary key,
  sender_id uuid not null,
  recipient_id uuid not null,
  points integer not null check (points > 0),
  purpose text not null check (purpose in ('transfer', 'redemption')),
  used_at timestamptz,
  expires_at timestamptz not null
);

create table public.point_policies (
  id boolean primary key,
  transfer_enabled boolean not null,
  minimum_transfer integer not null,
  daily_transfer_limit integer not null,
  monthly_transfer_limit integer not null
);

create table public.loyalty_accounts (
  user_id uuid primary key,
  available_points integer not null check (available_points >= 0),
  pending_points integer not null default 0,
  redeemed_points integer not null default 0,
  updated_at timestamptz not null default now()
);

create table public.point_transfers (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null,
  recipient_id uuid not null,
  points integer not null check (points > 0),
  idempotency_key text not null,
  reference text not null unique default ('PTR-' || gen_random_uuid()::text),
  status text not null default 'completed' check (status = 'completed'),
  created_at timestamptz not null default now(),
  constraint point_transfers_sender_id_idempotency_key_key
    unique (sender_id, idempotency_key),
  constraint no_self_point_transfer check (sender_id <> recipient_id)
);

create table public.loyalty_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  points integer not null,
  kind text not null,
  description text not null default '',
  created_at timestamptz not null default now()
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  title text not null,
  body text not null,
  kind text not null,
  created_at timestamptz not null default now()
);

create function public.execute_point_transfer(uuid, text)
returns uuid
language plpgsql
as $$ begin return null; end $$;

insert into public.point_policies
  (id, transfer_enabled, minimum_transfer, daily_transfer_limit, monthly_transfer_limit)
values (true, true, 1, 500, 2000);

insert into public.loyalty_accounts(user_id, available_points) values
  ('11111111-1111-4111-8111-111111111111', 1000),
  ('22222222-2222-4222-8222-222222222222', 0),
  ('33333333-3333-4333-8333-333333333333', 0);

insert into public.point_transfer_approvals
  (id, sender_id, recipient_id, points, purpose, expires_at)
values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
   '11111111-1111-4111-8111-111111111111',
   '22222222-2222-4222-8222-222222222222',
   100, 'transfer', now() + interval '10 minutes'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
   '11111111-1111-4111-8111-111111111111',
   '33333333-3333-4333-8333-333333333333',
   200, 'transfer', now() + interval '10 minutes'),
  ('cccccccc-cccc-4ccc-8ccc-cccccccccccc',
   '11111111-1111-4111-8111-111111111111',
   '22222222-2222-4222-8222-222222222222',
   100, 'transfer', now() + interval '10 minutes');

\ir ../migrations/20270101020000_point_transfer_idempotency_hardening.sql

select set_config(
  'request.jwt.claim.sub',
  '11111111-1111-4111-8111-111111111111',
  true
);

do $same_key_replay$
declare
  first_id uuid;
  replay_id uuid;
begin
  first_id := public.execute_point_transfer(
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    'request-key-transfer-0001'
  );
  replay_id := public.execute_point_transfer(
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    'request-key-transfer-0001'
  );

  -- The server creates a new approval before each RPC attempt. The same
  -- business payload with a fresh approval must still replay the first result.
  if public.execute_point_transfer(
    'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
    'request-key-transfer-0001'
  ) <> first_id then
    raise exception 'FAIL: same-payload retry with a fresh approval did not replay';
  end if;

  if first_id <> replay_id then
    raise exception 'FAIL: replay did not return the original transfer id';
  end if;

  if (select count(*) from public.point_transfers) <> 1 then
    raise exception 'FAIL: same-key replay created a second transfer';
  end if;
  if (select available_points from public.loyalty_accounts
      where user_id = '11111111-1111-4111-8111-111111111111') <> 900 then
    raise exception 'FAIL: sender balance was not debited exactly once';
  end if;
  if (select available_points from public.loyalty_accounts
      where user_id = '22222222-2222-4222-8222-222222222222') <> 100 then
    raise exception 'FAIL: recipient balance was not credited exactly once';
  end if;
  if (select count(*) from public.loyalty_transactions) <> 2 then
    raise exception 'FAIL: transfer ledger rows were duplicated or incomplete';
  end if;
  if (select count(*) from public.notifications) <> 2 then
    raise exception 'FAIL: transfer notifications were duplicated or incomplete';
  end if;
  if (select used_at from public.point_transfer_approvals
      where id = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc') is null then
    raise exception 'FAIL: duplicate retry approval was left unused';
  end if;
end;
$same_key_replay$;

do $same_key_different_payload$
begin
  begin
    perform public.execute_point_transfer(
      'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      'request-key-transfer-0001'
    );
    raise exception 'FAIL: same key with a different payload was accepted';
  exception
    when sqlstate '22023' then
      if sqlerrm not like '%different transfer payload%' then
        raise;
      end if;
  end;

  if (select count(*) from public.point_transfers) <> 1 then
    raise exception 'FAIL: payload mismatch created a transfer';
  end if;
  if (select available_points from public.loyalty_accounts
      where user_id = '33333333-3333-4333-8333-333333333333') <> 0 then
    raise exception 'FAIL: payload mismatch credited another recipient';
  end if;
end;
$same_key_different_payload$;

select 'PASS: point-transfer replay, payload mismatch, single debit/credit, and side-effect cardinality' as result;

rollback;

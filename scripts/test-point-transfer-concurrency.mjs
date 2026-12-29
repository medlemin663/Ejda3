import { spawn } from "node:child_process";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error("DATABASE_URL is required for the isolated point-transfer concurrency test.");
}

const sender = "11111111-1111-4111-8111-111111111111";
const recipientA = "22222222-2222-4222-8222-222222222222";
const recipientB = "33333333-3333-4333-8333-333333333333";
const approvalA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const approvalB = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

function psql(args, applicationName) {
  return new Promise((resolve) => {
    const child = spawn(
      "psql",
      [databaseUrl, "-X", "-v", "ON_ERROR_STOP=1", ...args],
      {
        env: { ...process.env, PGAPPNAME: applicationName },
        stdio: ["ignore", "pipe", "pipe"],
      },
    );
    let stdout = "";
    let stderr = "";
    child.stdout.setEncoding("utf8").on("data", (chunk) => (stdout += chunk));
    child.stderr.setEncoding("utf8").on("data", (chunk) => (stderr += chunk));
    child.on("close", (code) => resolve({ code, stdout, stderr }));
  });
}

const setup = `
create role anon nologin;
create role authenticated nologin;
create role service_role nologin;
create schema auth;
create function auth.uid()
returns uuid
language sql
stable
as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;

create table public.point_policies (
  id boolean primary key check (id),
  transfer_enabled boolean not null,
  daily_transfer_limit integer not null,
  monthly_transfer_limit integer not null,
  minimum_transfer integer not null
);
create table public.point_transfer_approvals (
  id uuid primary key,
  sender_id uuid not null,
  recipient_id uuid not null,
  points integer not null,
  purpose text not null,
  expires_at timestamptz not null,
  used_at timestamptz
);
create table public.point_transfers (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null,
  recipient_id uuid not null,
  points integer not null,
  idempotency_key text not null,
  created_at timestamptz not null default now(),
  unique(sender_id, idempotency_key)
);
create table public.loyalty_accounts (
  user_id uuid primary key,
  available_points integer not null,
  updated_at timestamptz not null default now()
);
create table public.loyalty_transactions (
  user_id uuid not null,
  points integer not null,
  kind text not null,
  description text not null
);
create table public.notifications (
  user_id uuid not null,
  title text not null,
  body text not null,
  kind text not null
);
insert into public.point_policies values (true, true, 5000, 10000, 1);
insert into public.loyalty_accounts(user_id, available_points) values
  ('${sender}', 10000),
  ('${recipientA}', 0),
  ('${recipientB}', 0);
insert into public.point_transfer_approvals
  (id, sender_id, recipient_id, points, purpose, expires_at)
values
  ('${approvalA}', '${sender}', '${recipientA}', 3000, 'transfer', now() + interval '10 minutes'),
  ('${approvalB}', '${sender}', '${recipientB}', 3000, 'transfer', now() + interval '10 minutes');
`;

const cleanup = `
drop function if exists public.execute_point_transfer(uuid, text);
drop table if exists public.notifications;
drop table if exists public.loyalty_transactions;
drop table if exists public.loyalty_accounts;
drop table if exists public.point_transfers;
drop table if exists public.point_transfer_approvals;
drop table if exists public.point_policies;
drop schema if exists auth cascade;
drop role if exists anon;
drop role if exists authenticated;
drop role if exists service_role;
`;

async function waitFor(predicate, description, timeoutMs = 10000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await predicate()) return;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`Timed out waiting for ${description}`);
}

let holder;
try {
  const setupResult = await psql(["-c", setup], "point-transfer-setup");
  if (setupResult.code !== 0) {
    throw new Error(`Fixture setup failed: ${setupResult.stderr}`);
  }

  const migrationResult = await psql(
    [
      "-f",
      new URL(
        "../supabase/migrations/20261229141000_serialize_point_transfer_limits.sql",
        import.meta.url,
      ).pathname,
    ],
    "point-transfer-migration",
  );
  if (migrationResult.code !== 0) {
    throw new Error(`Migration failed: ${migrationResult.stderr}`);
  }

  holder = psql(
    [
      "-c",
      `begin; select user_id from public.loyalty_accounts where user_id = '${sender}' for update; select pg_sleep(8); commit;`,
    ],
    "point-transfer-lock-holder",
  );

  await waitFor(async () => {
    const result = await psql(
      [
        "-At",
        "-c",
        "select count(*) from pg_stat_activity where application_name = 'point-transfer-lock-holder' and query like '%pg_sleep%'",
      ],
      "point-transfer-observer",
    );
    return result.code === 0 && Number(result.stdout.trim()) === 1;
  }, "sender account lock");

  const transfer = (approvalId, key, appName) =>
    psql(
      [
        "-c",
        `select set_config('request.jwt.claim.sub', '${sender}', false); select public.execute_point_transfer('${approvalId}', '${key}');`,
      ],
      appName,
    );

  const first = transfer(approvalA, "parallel-transfer-a", "point-transfer-client-a");
  const second = transfer(approvalB, "parallel-transfer-b", "point-transfer-client-b");

  await waitFor(async () => {
    const result = await psql(
      [
        "-At",
        "-c",
        "select count(*) from pg_stat_activity where application_name in ('point-transfer-client-a', 'point-transfer-client-b') and wait_event_type = 'Lock'",
      ],
      "point-transfer-observer",
    );
    return result.code === 0 && Number(result.stdout.trim()) === 2;
  }, "both transfer sessions waiting on the sender lock");

  const [a, b] = await Promise.all([first, second]);
  await holder;

  const successful = [a, b].filter((result) => result.code === 0).length;
  const limited = [a, b].filter(
    (result) => result.code !== 0 && result.stderr.includes("Transfer limit exceeded"),
  ).length;

  if (successful !== 1 || limited !== 1) {
    throw new Error(
      `Expected one successful 3000-point transfer and one limit rejection; got success=${successful}, rejected=${limited}. A=${a.stderr} B=${b.stderr}`,
    );
  }

  const totals = await psql(
    [
      "-At",
      "-c",
      `select coalesce(sum(points), 0) from public.point_transfers where sender_id = '${sender}'`,
    ],
    "point-transfer-assertion",
  );
  if (totals.code !== 0 || Number(totals.stdout.trim()) !== 3000) {
    throw new Error(`Unexpected committed transfer total: ${totals.stdout} ${totals.stderr}`);
  }

  console.log("Point transfer concurrency regression: passed (one transfer accepted, one limit-rejected).");
} finally {
  if (holder) await holder;
  const cleanupResult = await psql(["-c", cleanup], "point-transfer-cleanup");
  if (cleanupResult.code !== 0) {
    console.error(`Fixture cleanup failed: ${cleanupResult.stderr}`);
  }
}

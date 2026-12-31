-- TIMINIT engine runtime foundation.
-- Durable, idempotent execution primitives for the seven engines in timinit3.md.
-- This migration is additive. It does not schedule workers or mutate production data.

create table if not exists public.engine_definitions (
  engine_key text primary key,
  name_ar text not null,
  description text not null default '',
  version integer not null default 1 check (version > 0),
  is_enabled boolean not null default false,
  max_attempts integer not null default 5 check (max_attempts between 1 and 20),
  timeout_seconds integer not null default 120 check (timeout_seconds between 5 and 3600),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into public.engine_definitions(engine_key, name_ar, description, is_enabled)
values
 ('routing','محرك التوجيه','مطابقة عناصر الطلبات مع الموردين المؤهلين حسب النشاط والموقع والتوفر.',false),
 ('batching','محرك التجميع','تجميع الطلبات المؤهلة حسب المصدر والوجهة والقيود التشغيلية.',false),
 ('opportunities','محرك الفرص','إنشاء فرص الطلب إلى العرض والعرض إلى الطلب والاكتشاف.',false),
 ('trip_fleet','محرك الرحلات والأسطول','مطابقة الرحلات والمركبات والسائقين والسعات.',false),
 ('pricing','محرك التسعير','احتساب عروض النقل والتوصيل وفق قواعد تسعير معتمدة.',false),
 ('backhaul','محرك التحميل العكسي','مطابقة فرص العودة مع مسار الناقل وتكلفة الانحراف.',false),
 ('settlement','محرك التسوية','تجهيز التسويات وربطها بدفتر الأستاذ القائم دون إنشاء دفتر موازٍ.',false)
on conflict (engine_key) do nothing;

create table if not exists public.engine_jobs (
  id uuid primary key default gen_random_uuid(),
  engine_key text not null references public.engine_definitions(engine_key) on delete restrict,
  job_type text not null,
  payload jsonb not null default '{}'::jsonb,
  dedupe_key text,
  status text not null default 'queued'
    check (status in ('queued','running','succeeded','dead','cancelled')),
  priority smallint not null default 100 check (priority between 0 and 1000),
  attempts integer not null default 0 check (attempts >= 0),
  max_attempts integer not null default 5 check (max_attempts between 1 and 20),
  available_at timestamptz not null default now(),
  locked_by text,
  lease_token uuid,
  locked_until timestamptz,
  last_error_code text,
  last_error text,
  result jsonb,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  constraint engine_job_lease_consistency check (
    (status = 'running' and locked_by is not null and lease_token is not null and locked_until is not null)
    or (status <> 'running' and locked_by is null and lease_token is null and locked_until is null)
  )
);

create unique index if not exists engine_jobs_dedupe_uidx
  on public.engine_jobs(engine_key, dedupe_key) where dedupe_key is not null;
create index if not exists engine_jobs_claim_idx
  on public.engine_jobs(priority asc, available_at asc, created_at asc)
  where status = 'queued';
create index if not exists engine_jobs_expired_lease_idx
  on public.engine_jobs(locked_until) where status = 'running';

create table if not exists public.engine_job_attempts (
  id bigint generated always as identity primary key,
  job_id uuid not null references public.engine_jobs(id) on delete cascade,
  attempt_no integer not null,
  worker_id text not null,
  lease_token uuid not null,
  outcome text not null check (outcome in ('claimed','succeeded','retry_scheduled','dead')),
  error_code text,
  error_message text,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  unique(job_id, attempt_no)
);
create index if not exists engine_job_attempts_job_idx
  on public.engine_job_attempts(job_id, attempt_no desc);

create table if not exists public.domain_event_outbox (
  id uuid primary key default gen_random_uuid(),
  event_name text not null,
  aggregate_type text not null,
  aggregate_id uuid not null,
  event_version integer not null default 1 check (event_version > 0),
  payload jsonb not null default '{}'::jsonb,
  dedupe_key text not null unique,
  occurred_at timestamptz not null default now(),
  published_at timestamptz,
  publish_attempts integer not null default 0,
  last_error text
);
create index if not exists domain_event_outbox_pending_idx
  on public.domain_event_outbox(occurred_at) where published_at is null;

alter table public.engine_definitions enable row level security;
alter table public.engine_jobs enable row level security;
alter table public.engine_job_attempts enable row level security;
alter table public.domain_event_outbox enable row level security;

revoke all on public.engine_definitions, public.engine_jobs, public.engine_job_attempts, public.domain_event_outbox from anon, authenticated;
grant select on public.engine_definitions to authenticated;
grant all on public.engine_definitions, public.engine_jobs, public.engine_job_attempts, public.domain_event_outbox to service_role;

create or replace function public.enqueue_engine_job(
  p_engine_key text,
  p_job_type text,
  p_payload jsonb default '{}'::jsonb,
  p_dedupe_key text default null,
  p_priority smallint default 100,
  p_available_at timestamptz default now()
) returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare v_id uuid;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Service role required' using errcode = '42501';
  end if;
  if p_job_type is null or length(trim(p_job_type)) not between 2 and 100 then
    raise exception 'Invalid engine job type';
  end if;
  if p_payload is null or jsonb_typeof(p_payload) <> 'object' then
    raise exception 'Engine job payload must be a JSON object';
  end if;
  if p_priority not between 0 and 1000 then
    raise exception 'Invalid engine job priority';
  end if;

  insert into public.engine_jobs(engine_key, job_type, payload, dedupe_key, priority, max_attempts, available_at)
  select p_engine_key, trim(p_job_type), p_payload, nullif(trim(p_dedupe_key), ''),
         p_priority, d.max_attempts, coalesce(p_available_at, now())
  from public.engine_definitions d
  where d.engine_key = p_engine_key and d.is_enabled
  on conflict (engine_key, dedupe_key) where dedupe_key is not null
  do update set updated_at = public.engine_jobs.updated_at
  returning id into v_id;

  if v_id is null then
    select id into v_id from public.engine_jobs
    where engine_key = p_engine_key and dedupe_key = nullif(trim(p_dedupe_key), '');
    if v_id is null then
      raise exception 'Engine is disabled or unknown: %', p_engine_key;
    end if;
  end if;
  return v_id;
end;
$$;

create or replace function public.claim_engine_jobs(
  p_worker_id text,
  p_limit integer default 10,
  p_lease_seconds integer default 120
) returns table (
  job_id uuid, engine_key text, job_type text, payload jsonb,
  attempt_no integer, lease_token uuid, locked_until timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Service role required' using errcode = '42501';
  end if;
  if p_worker_id is null or length(trim(p_worker_id)) not between 2 and 120
     or p_limit not between 1 and 50 or p_lease_seconds not between 15 and 3600 then
    raise exception 'Invalid worker claim parameters';
  end if;

  -- A worker that disappeared on its final attempt must not leave a job running forever.
  with exhausted as (
    update public.engine_jobs j
    set status = 'dead', completed_at = now(), updated_at = now(),
        last_error_code = coalesce(j.last_error_code, 'LEASE_EXPIRED'),
        last_error = coalesce(j.last_error, 'Worker lease expired after final attempt'),
        locked_by = null, lease_token = null, locked_until = null
    where j.status = 'running' and j.locked_until < now()
      and j.attempts >= j.max_attempts
    returning j.id, j.attempts
  )
  update public.engine_job_attempts a
  set outcome = 'dead', error_code = 'LEASE_EXPIRED',
      error_message = 'Worker lease expired after final attempt', finished_at = now()
  from exhausted e
  where a.job_id = e.id and a.attempt_no = e.attempts and a.finished_at is null;

  return query
  with candidates as (
    select j.id
    from public.engine_jobs j
    join public.engine_definitions d on d.engine_key = j.engine_key and d.is_enabled
    where ((j.status = 'queued' and j.available_at <= now())
       or (j.status = 'running' and j.locked_until < now()))
      and j.attempts < j.max_attempts
    order by j.priority asc, j.available_at asc, j.created_at asc
    for update of j skip locked
    limit p_limit
  ), claimed as (
    update public.engine_jobs j
    set status = 'running', attempts = j.attempts + 1,
        locked_by = trim(p_worker_id), lease_token = gen_random_uuid(),
        locked_until = now() + make_interval(secs => p_lease_seconds),
        started_at = coalesce(j.started_at, now()), updated_at = now()
    from candidates c where j.id = c.id
    returning j.*
  ), logged as (
    insert into public.engine_job_attempts as attempt_log(
      job_id, attempt_no, worker_id, lease_token, outcome
    )
    select c.id, c.attempts, c.locked_by, c.lease_token, 'claimed' from claimed c
    returning attempt_log.job_id
  )
  select c.id, c.engine_key, c.job_type, c.payload, c.attempts, c.lease_token, c.locked_until
  from claimed c;
end;
$$;

create or replace function public.complete_engine_job(
  p_job_id uuid, p_worker_id text, p_lease_token uuid, p_result jsonb default '{}'::jsonb
) returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare v_attempt integer;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Service role required' using errcode = '42501';
  end if;
  update public.engine_jobs
  set status = 'succeeded', result = coalesce(p_result, '{}'::jsonb),
      completed_at = now(), updated_at = now(),
      locked_by = null, lease_token = null, locked_until = null
  where id = p_job_id and status = 'running'
    and locked_by = p_worker_id and lease_token = p_lease_token
  returning attempts into v_attempt;
  if not found then return false; end if;
  update public.engine_job_attempts
  set outcome = 'succeeded', finished_at = now()
  where job_id = p_job_id and attempt_no = v_attempt and lease_token = p_lease_token;
  return true;
end;
$$;

create or replace function public.fail_engine_job(
  p_job_id uuid, p_worker_id text, p_lease_token uuid,
  p_error_code text, p_error_message text, p_retry_delay_seconds integer default 60
) returns text
language plpgsql
security definer
set search_path = public
as $$
declare v_attempt integer; v_max integer; v_status text; v_delay integer;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Service role required' using errcode = '42501';
  end if;
  if p_retry_delay_seconds not between 1 and 86400 then
    raise exception 'Invalid retry delay';
  end if;
  select attempts, max_attempts into v_attempt, v_max
  from public.engine_jobs
  where id = p_job_id and status = 'running'
    and locked_by = p_worker_id and lease_token = p_lease_token
  for update;
  if not found then return 'lease_lost'; end if;

  v_status := case when v_attempt >= v_max then 'dead' else 'queued' end;
  v_delay := least(86400, p_retry_delay_seconds * power(2, greatest(v_attempt - 1, 0))::integer);
  update public.engine_jobs
  set status = v_status, available_at = case when v_status = 'queued' then now() + make_interval(secs => v_delay) else available_at end,
      last_error_code = left(coalesce(p_error_code, 'ENGINE_ERROR'), 80),
      last_error = left(coalesce(p_error_message, 'Engine job failed'), 2000),
      completed_at = case when v_status = 'dead' then now() else null end,
      locked_by = null, lease_token = null, locked_until = null, updated_at = now()
  where id = p_job_id;
  update public.engine_job_attempts
  set outcome = case when v_status = 'dead' then 'dead' else 'retry_scheduled' end,
      error_code = left(coalesce(p_error_code, 'ENGINE_ERROR'), 80),
      error_message = left(coalesce(p_error_message, 'Engine job failed'), 2000),
      finished_at = now()
  where job_id = p_job_id and attempt_no = v_attempt and lease_token = p_lease_token;
  return v_status;
end;
$$;

revoke all on function public.enqueue_engine_job(text,text,jsonb,text,smallint,timestamptz) from public, anon, authenticated;
revoke all on function public.claim_engine_jobs(text,integer,integer) from public, anon, authenticated;
revoke all on function public.complete_engine_job(uuid,text,uuid,jsonb) from public, anon, authenticated;
revoke all on function public.fail_engine_job(uuid,text,uuid,text,text,integer) from public, anon, authenticated;
grant execute on function public.enqueue_engine_job(text,text,jsonb,text,smallint,timestamptz) to service_role;
grant execute on function public.claim_engine_jobs(text,integer,integer) to service_role;
grant execute on function public.complete_engine_job(uuid,text,uuid,jsonb) to service_role;
grant execute on function public.fail_engine_job(uuid,text,uuid,text,text,integer) to service_role;

comment on table public.engine_jobs is 'Durable worker queue with leases, bounded retries and idempotent enqueue keys.';
comment on table public.domain_event_outbox is 'Transactional outbox for domain events; external delivery is performed by a worker.';
comment on function public.claim_engine_jobs(text,integer,integer) is 'Claims eligible jobs using SKIP LOCKED and a per-claim lease token.';

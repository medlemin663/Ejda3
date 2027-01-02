\set ON_ERROR_STOP on

-- PostgreSQL 17 integration harness for the actual TIMINIT capability/engine migrations.
-- Runs in an isolated CI database; no Supabase production credentials or data are used.
begin;

create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;

create schema auth;
create schema storage;
create table storage.buckets (
  id text primary key,
  name text not null unique,
  public boolean not null default false,
  file_size_limit bigint,
  allowed_mime_types text[]
);
create table storage.objects (
  id uuid primary key default gen_random_uuid(),
  bucket_id text not null references storage.buckets(id),
  name text not null,
  unique(bucket_id, name)
);
create function storage.foldername(p_name text)
returns text[] language sql immutable as $foldername$
  select case
    when array_length(parts, 1) > 1 then parts[1:array_length(parts, 1) - 1]
    else '{}'::text[]
  end
  from (select string_to_array(p_name, '/') as parts) s
$foldername$;
alter table storage.objects enable row level security;
grant usage on schema storage to authenticated, service_role;
grant select, insert, delete on storage.objects to authenticated;
grant all on storage.buckets, storage.objects to service_role;
create table auth.users (id uuid primary key, email text);
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
create function auth.jwt() returns jsonb language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb, '{}'::jsonb)
$$;
create function auth.role() returns text language sql stable as $$
  select coalesce(auth.jwt()->>'role', current_user)
$$;
grant usage on schema auth to anon, authenticated, service_role;
grant execute on function auth.uid(), auth.jwt(), auth.role() to anon, authenticated, service_role;

create table public.profiles (id uuid primary key);
create table public.businesses (
  id uuid primary key,
  owner_id uuid not null references public.profiles(id),
  name text not null
);
create table public.user_roles (user_id uuid not null, role text not null, primary key(user_id, role));

create function public.has_role(p_user_id uuid, p_role text)
returns boolean language sql stable security definer set search_path = public, auth as $$
  select coalesce(
    (auth.role() = 'service_role')
    or (p_user_id = auth.uid() and exists (
      select 1 from public.user_roles ur where ur.user_id = p_user_id and ur.role = p_role
    )),
    false
  )
$$;
create function public.is_business_owner(p_business_id uuid)
returns boolean language sql stable security definer set search_path = public, auth as $$
  select exists (
    select 1 from public.businesses b
    where b.id = p_business_id and b.owner_id = auth.uid()
  )
$$;
grant execute on function public.has_role(uuid, text), public.is_business_owner(uuid)
  to authenticated, service_role;

insert into public.profiles(id) values
  ('11111111-1111-4111-8111-111111111111'),
  ('22222222-2222-4222-8222-222222222222'),
  ('44444444-4444-4444-8444-444444444444');
insert into public.businesses(id, owner_id, name) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','11111111-1111-4111-8111-111111111111','Business A'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','22222222-2222-4222-8222-222222222222','Business B');
insert into public.user_roles(user_id, role) values
  ('11111111-1111-4111-8111-111111111111','customer'),
  ('22222222-2222-4222-8222-222222222222','customer'),
  ('44444444-4444-4444-8444-444444444444','platform_admin');

\ir ../migrations/20261231120000_capability_activation_foundation.sql
\ir ../migrations/20261231123000_harden_capability_application_review.sql
\ir ../migrations/20261231130000_engine_runtime_foundation.sql
\ir ../migrations/20261231133000_capability_catalog_engine_alignment.sql
\ir ../migrations/20261231140000_capability_application_submission_guards.sql
\ir ../migrations/20261231150000_capability_document_storage_and_audit.sql
\ir ../migrations/20261231160000_seed_narim_sub_capabilities.sql
\ir ../migrations/20270101090000_engine_registry_alignment.sql

-- Catalog: 28 primary families plus the 100 sub-capabilities supplied by the platform owner.
do $$
begin
  if (select count(*) from public.capability_taxonomy where country='MR' and level=1) <> 28 then
    raise exception 'FAIL: expected exactly 28 Mauritania primary capability families';
  end if;
  if (select count(*) from public.capability_taxonomy where country='MR' and level=2) <> 100 then
    raise exception 'FAIL: expected exactly 100 owner-supplied NARIM-derived sub-capabilities';
  end if;
  if exists (
    select 1 from public.capability_taxonomy child
    left join public.capability_taxonomy parent on parent.id=child.parent_id
    where child.country='MR' and child.level=2
      and (parent.id is null or parent.level<>1)
  ) then
    raise exception 'FAIL: sub-capability has an invalid parent';
  end if;
  if exists (
    select 1 from public.capability_taxonomy
    where country='MR' and level=2
      and (classification_system<>'NARIM' or classification_code is null)
  ) then
    raise exception 'FAIL: sub-capability classification metadata is missing';
  end if;
  if (select count(*) from public.engine_definitions where engine_key in
    ('routing','batching','opportunities','trips','fleet','pricing','tracking','settlement')) <> 8 then
    raise exception 'FAIL: expected eight distinct core engine definitions';
  end if;
  if exists (select 1 from public.engine_definitions where engine_key in
    ('routing','batching','opportunities','trips','fleet','pricing','tracking','settlement') and is_enabled) then
    raise exception 'FAIL: core engines must remain disabled until workers are verified';
  end if;
  if (select count(*) from public.engine_definitions where engine_key in
    ('search_discovery','recommendation','matching','pricing','payment','settlement',
     'delivery_routing','notification','sync','media','geo','trust_rating',
     'fraud_detection','dispute','analytics','workflow','audit_logging','compliance')) <> 18 then
    raise exception 'FAIL: expected all 18 logical engines in the registry';
  end if;
  if exists (select 1 from public.engine_definitions where engine_key in
    ('search_discovery','recommendation','matching','payment','delivery_routing',
     'notification','sync','media','geo','trust_rating','fraud_detection',
     'dispute','analytics','workflow','audit_logging','compliance') and is_enabled) then
    raise exception 'FAIL: newly registered engines must remain disabled';
  end if;
end;
$$;

-- Four requirement types are represented in the schema. This fixture makes one
-- capability require a document, a fee, a reason and a commission policy.
insert into public.capability_requirements
  (capability_id, requirement_type, document_code, document_name_ar, document_required,
   fee_amount, reason_min_chars, reason_max_chars, commission_type, commission_rate,
   calculation_base, is_required)
values
  ('urban_transport','document','transport_license','رخصة نقل',true,null,null,null,null,null,null,true),
  ('urban_transport','fee',null,null,false,5000,null,null,null,null,null,true),
  ('urban_transport','reason',null,null,false,null,10,500,null,null,null,true),
  ('urban_transport','commission',null,null,false,null,null,null,'percentage',2,'paid_transaction',true),
  ('restaurants','fee',null,null,false,null,null,null,null,null,null,true);

-- Seed a capability for B as the database owner; A must not see or alter it.
insert into public.entity_capabilities(applicant_id, capability_id, status)
values ('22222222-2222-4222-8222-222222222222','urban_transport','active');

-- A and B submit independent drafts; each must only see their own records.
set local role authenticated;
select set_config('request.jwt.claims','{"role":"authenticated"}',true);
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);

do $$
begin
  begin
    insert into public.capability_applications(
      applicant_id, business_id, capability_id, status, reason_text, submitted_at
    ) values (
      '11111111-1111-4111-8111-111111111111',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','restaurants','submitted',
      'مطعم تجريبي مع بيانات مكتملة',now()
    );
    raise exception 'FAIL: application bypassed a required fee with no configured amount';
  exception when insufficient_privilege then null;
  end;
end;
$$;

insert into public.capability_applications(applicant_id, business_id, capability_id, status, reason_text)
values ('11111111-1111-4111-8111-111111111111',
        'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','urban_transport','draft',
        'خدمة نقل داخل المدينة');

do $$
begin
  if (select count(*) from public.capability_applications) <> 1 then
    raise exception 'FAIL: applicant A cannot read their own application or can read another applicant';
  end if;
end;
$$;

-- Applicant A must not be able to create an application for B's business.
do $$
begin
  begin
    insert into public.capability_applications(applicant_id, business_id, capability_id, status)
    values ('11111111-1111-4111-8111-111111111111',
            'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','urban_transport','draft');
    raise exception 'FAIL: applicant A created an application for business B';
  exception when insufficient_privilege then null;
  end;
end;
$$;

-- The applicant may attach metadata only to their own draft; not to another account's application.
insert into public.capability_application_documents(application_id, document_code, storage_path)
select id, 'transport_license',
       applicant_id::text || '/' || id::text || '/transport_license/license.pdf'
from public.capability_applications
where applicant_id='11111111-1111-4111-8111-111111111111';

-- The private bucket accepts only the applicant's own draft and required document path.
insert into storage.objects(bucket_id, name)
select 'capability-documents', d.storage_path
from public.capability_application_documents d
join public.capability_applications a on a.id = d.application_id
where a.applicant_id='11111111-1111-4111-8111-111111111111';

do $storage_check$
begin
  if (select count(*) from storage.objects where bucket_id='capability-documents') <> 1 then
    raise exception 'FAIL: applicant could not upload their own required document';
  end if;
  begin
    insert into storage.objects(bucket_id, name)
    select 'capability-documents',
      '22222222-2222-4222-8222-222222222222/' || a.id::text || '/transport_license/forged.pdf'
    from public.capability_applications a
    where a.applicant_id='11111111-1111-4111-8111-111111111111';
    raise exception 'FAIL: another applicant uploaded into A application folder';
  exception when insufficient_privilege or check_violation then null;
  end;
end;
$storage_check$;

-- A must not self-grant or modify an entity capability.
do $$
begin
  begin
    insert into public.entity_capabilities(applicant_id, capability_id, status)
    values ('11111111-1111-4111-8111-111111111111','urban_transport','active');
    raise exception 'FAIL: applicant self-granted an active capability';
  exception when insufficient_privilege then null;
  end;
end;
$$;

-- A cannot mark their own fee paid or alter the fee amount.
do $$
begin
  begin
    update public.capability_applications
    set fee_paid=5000, fee_status='paid', fee_required=5000
    where applicant_id='11111111-1111-4111-8111-111111111111';
    raise exception 'FAIL: applicant forged a paid fee';
  exception when insufficient_privilege then null;
  end;
end;
$$;

-- A cannot submit until the required fee is confirmed by trusted server code.
do $$
begin
  begin
    update public.capability_applications set status='submitted'
    where applicant_id='11111111-1111-4111-8111-111111111111';
    raise exception 'FAIL: application submitted with unpaid required fee';
  exception when insufficient_privilege or check_violation then null;
  end;
end;
$$;

-- Only service_role can confirm payment; then the applicant may submit.
reset role;
set local role service_role;
select set_config('request.jwt.claims','{"role":"service_role"}',true);
select set_config('request.jwt.claim.sub','',true);
update public.capability_applications
set fee_paid=5000, fee_status='paid'
where applicant_id='11111111-1111-4111-8111-111111111111';
reset role;

set local role authenticated;
select set_config('request.jwt.claims','{"role":"authenticated"}',true);
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
update public.capability_applications set status='submitted'
where applicant_id='11111111-1111-4111-8111-111111111111';

-- Admin cannot approve while the required document remains pending.
select set_config('request.jwt.claim.sub','44444444-4444-4444-8444-444444444444',true);
do $$
begin
  begin
    update public.capability_applications set status='approved'
    where applicant_id='11111111-1111-4111-8111-111111111111';
    raise exception 'FAIL: admin approved without accepted required document';
  exception when check_violation then null;
  end;
end;
$$;

update public.capability_application_documents
set status='accepted', reviewed_by='44444444-4444-4444-8444-444444444444',
    reviewed_at=now()
where document_code='transport_license';
update public.capability_applications set status='under_review'
where applicant_id='11111111-1111-4111-8111-111111111111';
update public.capability_applications set status='approved'
where applicant_id='11111111-1111-4111-8111-111111111111';

do $$
begin
  if not exists (
    select 1 from public.entity_capabilities
    where applicant_id='11111111-1111-4111-8111-111111111111'
      and capability_id='urban_transport' and status='active'
  ) then
    raise exception 'FAIL: approved application did not grant the capability';
  end if;
  if not exists (
    select 1 from public.capability_application_audit
    where action='document_added' and actor_id='11111111-1111-4111-8111-111111111111'
  ) or not exists (
    select 1 from public.capability_application_audit
    where action='document_reviewed' and actor_id='44444444-4444-4444-8444-444444444444'
  ) or not exists (
    select 1 from public.capability_application_audit
    where action='status_changed' and to_status='approved'
  ) then
    raise exception 'FAIL: capability application/document audit events are missing';
  end if;
end;
$$;

-- Engine runtime: dedupe is stable, claims are leased, and stale workers cannot complete.
reset role;
update public.engine_definitions set is_enabled=true where engine_key='routing';

set local role authenticated;
select set_config('request.jwt.claims','{"role":"authenticated"}',true);
do $$
begin
  begin
    perform public.enqueue_engine_job(
      'routing','route_order_item','{"order_item_id":"test-item"}'::jsonb,'forbidden-client-key'
    );
    raise exception 'FAIL: authenticated client enqueued a privileged engine job';
  exception when insufficient_privilege then null;
  end;
end;
$$;
reset role;

set local role service_role;
select set_config('request.jwt.claims','{"role":"service_role"}',true);
select set_config('request.jwt.claim.sub','',true);
do $$
declare
  v_job_id uuid;
  v_duplicate_id uuid;
  v_claim record;
begin
  v_job_id := public.enqueue_engine_job(
    'routing','route_order_item','{"order_item_id":"test-item"}'::jsonb,'routing-item-001'
  );
  v_duplicate_id := public.enqueue_engine_job(
    'routing','route_order_item','{"order_item_id":"test-item"}'::jsonb,'routing-item-001'
  );
  if v_job_id <> v_duplicate_id then
    raise exception 'FAIL: duplicate enqueue created a second job';
  end if;
  if (select count(*) from public.engine_jobs where engine_key='routing' and dedupe_key='routing-item-001') <> 1 then
    raise exception 'FAIL: engine job deduplication did not hold';
  end if;

  select * into v_claim from public.claim_engine_jobs('integration-worker',1,120);
  if v_claim.job_id is distinct from v_job_id or v_claim.attempt_no <> 1 then
    raise exception 'FAIL: engine job claim returned an unexpected job or attempt';
  end if;
  if public.complete_engine_job(v_job_id,'integration-worker',gen_random_uuid(),'{}'::jsonb) then
    raise exception 'FAIL: stale worker completed a job with the wrong lease token';
  end if;
  if not public.complete_engine_job(v_job_id,'integration-worker',v_claim.lease_token,'{"ok":true}'::jsonb) then
    raise exception 'FAIL: current lease owner could not complete the job';
  end if;
  if (select status from public.engine_jobs where id=v_job_id) <> 'succeeded' then
    raise exception 'FAIL: completed engine job did not reach succeeded state';
  end if;
end;
$$;
reset role;

-- A cannot read B's application even when it exists.
reset role;
insert into public.capability_applications(applicant_id, business_id, capability_id, status)
values ('22222222-2222-4222-8222-222222222222',
        'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','urban_transport','draft');
set local role authenticated;
select set_config('request.jwt.claims','{"role":"authenticated"}',true);
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
do $$
begin
  if exists (select 1 from public.capability_applications
             where applicant_id='22222222-2222-4222-8222-222222222222') then
    raise exception 'FAIL: applicant A can read applicant B application';
  end if;
end;
$$;

reset role;
select 'PASS: capability and engine registry migrations, private storage RLS, append-only audit events, 28-family seed, 18 logical engines disabled by default, applicant isolation, fee/document gates, approval grants, and engine queue dedupe/lease guards' as result;
rollback;

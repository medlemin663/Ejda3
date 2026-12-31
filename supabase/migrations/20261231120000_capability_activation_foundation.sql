-- TIMINIT capability activation foundation.
-- Additive only: reuses profiles/businesses as applicant identities and does not
-- replace marketplace categories or existing business/referral/brokerage flows.
-- Production application is intentionally separate and requires owner approval.

create table if not exists public.capability_taxonomy (
  id text primary key,
  parent_id text references public.capability_taxonomy(id) on delete restrict,
  level smallint not null default 1 check (level in (1, 2)),
  code text not null,
  name_ar text not null,
  name_fr text,
  name_en text,
  icon text,
  color text,
  country text not null default 'MR',
  region text,
  is_active boolean not null default true,
  sort_order integer not null default 99,
  kyc_level smallint not null default 1 check (kyc_level between 1 and 6),
  entity_types text[] not null default '{}',
  operational_tags text[] not null default '{}',
  default_limits jsonb not null default '{}'::jsonb,
  taxonomy_version text not null default '1.0',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint capability_taxonomy_parent_level_check
    check ((level = 1 and parent_id is null) or (level = 2 and parent_id is not null))
);
create unique index if not exists capability_taxonomy_country_code_uidx
  on public.capability_taxonomy(country, code);
create index if not exists capability_taxonomy_parent_sort_idx
  on public.capability_taxonomy(parent_id, sort_order) where is_active;

create table if not exists public.capability_requirements (
  id uuid primary key default gen_random_uuid(),
  capability_id text not null references public.capability_taxonomy(id) on delete cascade,
  requirement_type text not null check (requirement_type in ('document','fee','reason','commission')),
  document_code text,
  document_name_ar text,
  document_required boolean not null default true,
  fee_amount numeric(14,2) check (fee_amount is null or fee_amount >= 0),
  fee_currency text not null default 'MRU',
  fee_frequency text check (fee_frequency is null or fee_frequency in ('once','annual','monthly')),
  reason_min_chars integer check (reason_min_chars is null or reason_min_chars >= 0),
  reason_max_chars integer check (reason_max_chars is null or reason_max_chars >= 0),
  reason_prompt text,
  commission_type text,
  commission_rate numeric(7,4) check (commission_rate is null or commission_rate between 0 and 100),
  calculation_base text,
  min_commission numeric(14,2) not null default 0 check (min_commission >= 0),
  max_commission numeric(14,2),
  exempt_below numeric(14,2) not null default 0 check (exempt_below >= 0),
  tiers jsonb,
  is_required boolean not null default true,
  sort_order integer not null default 99,
  created_at timestamptz not null default now(),
  constraint capability_requirement_reason_range_check
    check (reason_min_chars is null or reason_max_chars is null or reason_min_chars <= reason_max_chars)
);
create index if not exists capability_requirements_capability_idx
  on public.capability_requirements(capability_id, sort_order);

create table if not exists public.capability_applications (
  id uuid primary key default gen_random_uuid(),
  applicant_id uuid not null references public.profiles(id) on delete restrict,
  business_id uuid references public.businesses(id) on delete restrict,
  capability_id text not null references public.capability_taxonomy(id) on delete restrict,
  status text not null default 'draft'
    check (status in ('draft','submitted','payment_pending','under_review','approved','rejected','withdrawn','expired')),
  reason_text text,
  fee_required numeric(14,2) not null default 0 check (fee_required >= 0),
  fee_paid numeric(14,2) not null default 0 check (fee_paid >= 0),
  fee_currency text not null default 'MRU',
  fee_status text not null default 'not_required'
    check (fee_status in ('not_required','pending','paid','failed','waived','refunded')),
  submitted_at timestamptz,
  reviewed_at timestamptz,
  reviewed_by uuid references public.profiles(id) on delete set null,
  rejection_reason text,
  activated_at timestamptz,
  expires_at timestamptz,
  requirements_snapshot jsonb not null default '[]'::jsonb,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint capability_application_fee_check check (fee_paid <= fee_required or fee_status = 'refunded')
);
create index if not exists capability_applications_applicant_idx
  on public.capability_applications(applicant_id, created_at desc);
create index if not exists capability_applications_review_queue_idx
  on public.capability_applications(status, submitted_at)
  where status in ('submitted','payment_pending','under_review');
create unique index if not exists capability_applications_one_open_per_capability_uidx
  on public.capability_applications(applicant_id, coalesce(business_id, '00000000-0000-0000-0000-000000000000'::uuid), capability_id)
  where status in ('draft','submitted','payment_pending','under_review');

create table if not exists public.capability_application_documents (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.capability_applications(id) on delete cascade,
  document_code text not null,
  storage_path text not null,
  original_file_name text,
  mime_type text,
  file_size_bytes bigint check (file_size_bytes is null or file_size_bytes between 1 and 10485760),
  status text not null default 'pending'
    check (status in ('pending','accepted','rejected','needs_resubmission')),
  reviewed_at timestamptz,
  reviewed_by uuid references public.profiles(id) on delete set null,
  review_note text,
  created_at timestamptz not null default now(),
  unique(application_id, document_code, storage_path)
);
create index if not exists capability_application_documents_application_idx
  on public.capability_application_documents(application_id);

create table if not exists public.entity_capabilities (
  id uuid primary key default gen_random_uuid(),
  applicant_id uuid not null references public.profiles(id) on delete cascade,
  business_id uuid references public.businesses(id) on delete cascade,
  capability_id text not null references public.capability_taxonomy(id) on delete restrict,
  status text not null default 'pending_verification'
    check (status in ('pending_verification','active','suspended','expired','revoked')),
  application_id uuid references public.capability_applications(id) on delete set null,
  activated_at timestamptz,
  expires_at timestamptz,
  custom_limits jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists entity_capabilities_scope_uidx
  on public.entity_capabilities(applicant_id, capability_id, coalesce(business_id, '00000000-0000-0000-0000-000000000000'::uuid));

-- Applicant ownership is always checked against auth.uid(); privileged review
-- remains limited to platform_admin. No applicant can self-approve a capability.
alter table public.capability_taxonomy enable row level security;
alter table public.capability_requirements enable row level security;
alter table public.capability_applications enable row level security;
alter table public.capability_application_documents enable row level security;
alter table public.entity_capabilities enable row level security;

grant select on public.capability_taxonomy, public.capability_requirements to anon, authenticated;
grant select, insert, update on public.capability_applications to authenticated;
grant select, insert, update on public.capability_application_documents to authenticated;
grant select on public.entity_capabilities to authenticated;
grant all on public.capability_taxonomy, public.capability_requirements,
  public.capability_applications, public.capability_application_documents,
  public.entity_capabilities to service_role;

drop policy if exists "Active capability taxonomy is public" on public.capability_taxonomy;
create policy "Active capability taxonomy is public"
  on public.capability_taxonomy for select to anon, authenticated using (is_active);

drop policy if exists "Capability requirements are public" on public.capability_requirements;
create policy "Capability requirements are public"
  on public.capability_requirements for select to anon, authenticated
  using (exists (select 1 from public.capability_taxonomy t where t.id = capability_id and t.is_active));

drop policy if exists "Applicants read own capability applications" on public.capability_applications;
create policy "Applicants read own capability applications"
  on public.capability_applications for select to authenticated
  using (applicant_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'platform_admin')));

drop policy if exists "Applicants create own draft capability applications" on public.capability_applications;
create policy "Applicants create own draft capability applications"
  on public.capability_applications for insert to authenticated
  with check (applicant_id = (select auth.uid()) and status = 'draft'
    and (business_id is null or (select public.is_business_owner(business_id)))
    and reviewed_at is null and reviewed_by is null and activated_at is null);

drop policy if exists "Applicants update own draft capability applications" on public.capability_applications;
create policy "Applicants update own draft capability applications"
  on public.capability_applications for update to authenticated
  using (applicant_id = (select auth.uid()) and status = 'draft')
  with check (applicant_id = (select auth.uid()) and status = 'draft'
    and (business_id is null or (select public.is_business_owner(business_id)))
    and reviewed_at is null and reviewed_by is null and activated_at is null);

drop policy if exists "Applicants read own capability documents" on public.capability_application_documents;
create policy "Applicants read own capability documents"
  on public.capability_application_documents for select to authenticated
  using (exists (select 1 from public.capability_applications a
    where a.id = application_id and (a.applicant_id = (select auth.uid())
      or (select public.has_role((select auth.uid()), 'platform_admin')))));

drop policy if exists "Applicants add documents to own drafts" on public.capability_application_documents;
create policy "Applicants add documents to own drafts"
  on public.capability_application_documents for insert to authenticated
  with check (exists (select 1 from public.capability_applications a
    where a.id = application_id and a.applicant_id = (select auth.uid()) and a.status = 'draft'));

drop policy if exists "Applicants read own active capabilities" on public.entity_capabilities;
create policy "Applicants read own active capabilities"
  on public.entity_capabilities for select to authenticated
  using (applicant_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'platform_admin')));

comment on table public.capability_taxonomy is
  'Business capability taxonomy; distinct from marketplace product/service categories.';
comment on table public.capability_applications is
  'Applications to activate a capability. Approval and activation are server/admin controlled.';
comment on table public.capability_application_documents is
  'Private document metadata. Storage bucket policies must be configured before uploads are enabled.';
comment on table public.entity_capabilities is
  'Capabilities granted to a profile/business after the applicable activation flow.';

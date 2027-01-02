-- Phase 9: payment-provider sandbox records and delivery orchestration.
-- No live payment collection, wallet, escrow, or custody of customer funds is enabled.
-- Payment attempts are sandbox-only until provider/legal approval is recorded in a later migration.

create table public.payment_attempts (
  id uuid primary key default gen_random_uuid(),
  operation_id uuid not null references public.operations(id) on delete restrict,
  provider text not null default 'moosyl' check (provider = 'moosyl'),
  environment text not null default 'sandbox' check (environment = 'sandbox'),
  idempotency_key text not null unique check (char_length(trim(idempotency_key)) between 8 and 160),
  provider_transaction_id text not null unique,
  provider_payment_id text unique,
  amount_mru bigint not null check (amount_mru > 0),
  currency text not null default 'MRU' check (currency = 'MRU'),
  status text not null default 'pending'
    check (status in ('pending','completed','failed','cancelled','expired')),
  checkout_url text,
  expires_at timestamptz,
  completed_at timestamptz,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint payment_attempt_checkout_https
    check (checkout_url is null or checkout_url like 'https://%'),
  constraint payment_attempt_completed_at
    check ((status = 'completed') = (completed_at is not null))
);

create index payment_attempts_operation_idx
  on public.payment_attempts(operation_id, created_at desc);
create index payment_attempts_status_idx
  on public.payment_attempts(status, created_at)
  where status = 'pending';

alter table public.payment_attempts enable row level security;
grant select on public.payment_attempts to authenticated;
revoke insert, update, delete, truncate, references, trigger on public.payment_attempts
  from anon, authenticated;
grant all on public.payment_attempts to service_role;

create policy "Operation participants read payment attempts"
  on public.payment_attempts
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

-- Store only a delivery ID, event metadata and a digest, never the raw webhook body.
-- Rows may be inserted only after HMAC verification by the trusted server endpoint.
create table public.payment_provider_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null default 'moosyl' check (provider = 'moosyl'),
  environment text not null default 'sandbox' check (environment = 'sandbox'),
  provider_delivery_id text not null unique,
  event_type text not null
    check (event_type in ('payment-created','payment-updated')),
  provider_transaction_id text not null,
  provider_payment_id text,
  provider_status text not null
    check (provider_status in ('pending','completed','failed','cancelled')),
  payload_sha256 text not null
    check (payload_sha256 ~ '^[0-9a-f]{64}$'),
  signature_verified boolean not null check (signature_verified = true),
  payment_attempt_id uuid references public.payment_attempts(id) on delete restrict,
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  processing_error_code text
);

create index payment_provider_events_transaction_idx
  on public.payment_provider_events(provider_transaction_id, received_at desc);
alter table public.payment_provider_events enable row level security;
revoke all on public.payment_provider_events from anon, authenticated;
grant all on public.payment_provider_events to service_role;

create table public.delivery_partners (
  id uuid primary key default gen_random_uuid(),
  partner_key text not null unique
    check (partner_key ~ '^[a-z0-9][a-z0-9_-]{1,59}$'),
  display_name text not null check (char_length(trim(display_name)) between 2 and 120),
  website_url text,
  integration_mode text not null default 'manual'
    check (integration_mode in ('manual','api')),
  status text not null default 'pending'
    check (status in ('pending','active','suspended')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint delivery_partner_website_https
    check (website_url is null or website_url like 'https://%')
);

alter table public.delivery_partners enable row level security;
grant select on public.delivery_partners to anon, authenticated;
revoke insert, update, delete, truncate, references, trigger on public.delivery_partners
  from anon, authenticated;
grant all on public.delivery_partners to service_role;

create policy "Public can read active delivery partners"
  on public.delivery_partners
  for select
  to anon, authenticated
  using (status = 'active');

create table public.delivery_jobs (
  id uuid primary key default gen_random_uuid(),
  operation_id uuid not null references public.operations(id) on delete restrict,
  partner_id uuid references public.delivery_partners(id) on delete restrict,
  reference text not null unique
    default ('DL-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12))),
  status text not null default 'requested'
    check (status in ('requested','accepted','picked_up','in_transit','delivered','failed','cancelled','returned')),
  pickup_address text not null check (char_length(trim(pickup_address)) between 3 and 500),
  delivery_address text not null check (char_length(trim(delivery_address)) between 3 and 500),
  recipient_name text,
  recipient_phone text,
  delivery_fee_mru numeric(14,2) not null default 0 check (delivery_fee_mru >= 0),
  partner_tracking_reference text,
  tracking_url text,
  estimated_delivery_at timestamptz,
  delivered_at timestamptz,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint delivery_tracking_https
    check (tracking_url is null or tracking_url like 'https://%'),
  constraint delivery_delivered_at
    check ((status = 'delivered') = (delivered_at is not null))
);

create index delivery_jobs_operation_idx
  on public.delivery_jobs(operation_id, created_at desc);
create index delivery_jobs_partner_status_idx
  on public.delivery_jobs(partner_id, status, created_at desc);

alter table public.delivery_jobs enable row level security;
grant select on public.delivery_jobs to authenticated;
revoke insert, update, delete, truncate, references, trigger on public.delivery_jobs
  from anon, authenticated;
grant all on public.delivery_jobs to service_role;

create policy "Operation participants read delivery jobs"
  on public.delivery_jobs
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

create table public.delivery_events (
  id uuid primary key default gen_random_uuid(),
  delivery_job_id uuid not null references public.delivery_jobs(id) on delete restrict,
  status text not null
    check (status in ('requested','accepted','picked_up','in_transit','delivered','failed','cancelled','returned')),
  note text not null default '' check (char_length(note) <= 1000),
  event_source text not null default 'platform'
    check (event_source in ('platform','partner_webhook','partner_portal','support')),
  external_event_id text,
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique(event_source, external_event_id)
);

create index delivery_events_job_idx
  on public.delivery_events(delivery_job_id, occurred_at desc);
alter table public.delivery_events enable row level security;
grant select on public.delivery_events to authenticated;
revoke insert, update, delete, truncate, references, trigger on public.delivery_events
  from anon, authenticated;
grant all on public.delivery_events to service_role;

create policy "Operation participants read delivery events"
  on public.delivery_events
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.delivery_jobs d
      join public.operations o on o.id = d.operation_id
      where d.id = delivery_job_id
        and (
          o.customer_id = (select auth.uid())
          or (select public.is_business_owner(o.business_id))
        )
    )
  );

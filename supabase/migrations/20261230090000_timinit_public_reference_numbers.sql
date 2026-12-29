-- Phase 2 foundation: stable, human-readable public references.
-- Additive only: existing UUID primary keys and relationships remain unchanged.
create sequence if not exists public.timinit_public_number_seq;

alter table public.profiles add column if not exists public_number text;
alter table public.businesses add column if not exists public_number text;
alter table public.operations add column if not exists public_number text;
alter table public.products add column if not exists public_number text;

update public.profiles
set public_number = 'TIM-U-' || lpad(nextval('public.timinit_public_number_seq')::text, 10, '0')
where public_number is null;
update public.businesses
set public_number = 'TIM-B-' || lpad(nextval('public.timinit_public_number_seq')::text, 10, '0')
where public_number is null;
update public.operations
set public_number = 'TIM-O-' || lpad(nextval('public.timinit_public_number_seq')::text, 10, '0')
where public_number is null;
update public.products
set public_number = 'TIM-P-' || lpad(nextval('public.timinit_public_number_seq')::text, 10, '0')
where public_number is null;

alter table public.profiles alter column public_number set default ('TIM-U-' || lpad(nextval('public.timinit_public_number_seq')::text, 10, '0'));
alter table public.businesses alter column public_number set default ('TIM-B-' || lpad(nextval('public.timinit_public_number_seq')::text, 10, '0'));
alter table public.operations alter column public_number set default ('TIM-O-' || lpad(nextval('public.timinit_public_number_seq')::text, 10, '0'));
alter table public.products alter column public_number set default ('TIM-P-' || lpad(nextval('public.timinit_public_number_seq')::text, 10, '0'));

alter table public.profiles alter column public_number set not null;
alter table public.businesses alter column public_number set not null;
alter table public.operations alter column public_number set not null;
alter table public.products alter column public_number set not null;

create unique index if not exists profiles_public_number_uidx on public.profiles(public_number);
create unique index if not exists businesses_public_number_uidx on public.businesses(public_number);
create unique index if not exists operations_public_number_uidx on public.operations(public_number);
create unique index if not exists products_public_number_uidx on public.products(public_number);

comment on column public.profiles.public_number is 'Stable public account reference; never use as an authentication secret.';
comment on column public.businesses.public_number is 'Stable public business reference.';
comment on column public.operations.public_number is 'Stable public operation reference for receipts, support and dispute tracking.';
comment on column public.products.public_number is 'Stable public product/listing reference.';

\set ON_ERROR_STOP on

-- Reproduce the live production shape: equivalent exclusion constraints exist
-- under legacy names, while the migration is not recorded in migration history.
begin;
create extension if not exists btree_gist;
create type public.operation_status as enum (
  'created', 'pending', 'confirmed', 'paid', 'in_progress',
  'completed', 'cancelled', 'refunded', 'disputed'
);

create table public.appointments (
  id uuid primary key,
  service_id uuid not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status public.operation_status not null default 'pending'
);
alter table public.appointments
  add constraint no_overlapping_appointments
  exclude using gist (
    service_id with =,
    tstzrange(starts_at, ends_at, '[)') with &&
  )
  where (status in ('pending', 'confirmed', 'paid', 'in_progress'));

create table public.rental_bookings (
  id uuid primary key,
  item_id uuid not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status public.operation_status not null default 'pending'
);
alter table public.rental_bookings
  add constraint no_overlapping_rentals
  exclude using gist (
    item_id with =,
    tstzrange(starts_at, ends_at, '[)') with &&
  )
  where (status in ('pending', 'confirmed', 'paid', 'in_progress'));

\ir ../migrations/20261229150000_enforce_booking_no_overlap.sql

do $assert_existing_constraints_preserved$
begin
  if (select count(*) from pg_constraint
      where conrelid = 'public.appointments'::regclass and contype = 'x') <> 1 then
    raise exception 'FAIL: migration duplicated or removed the existing appointment exclusion constraint';
  end if;

  if (select count(*) from pg_constraint
      where conrelid = 'public.rental_bookings'::regclass and contype = 'x') <> 1 then
    raise exception 'FAIL: migration duplicated or removed the existing rental exclusion constraint';
  end if;

  if not exists (
    select 1 from pg_constraint c
    join pg_class i on i.oid = c.conindid
    where c.conrelid = 'public.appointments'::regclass
      and c.contype = 'x'
      and i.relname = 'no_overlapping_appointments'
  ) then
    raise exception 'FAIL: appointment exclusion backing index was not preserved';
  end if;

  if not exists (
    select 1 from pg_constraint c
    join pg_class i on i.oid = c.conindid
    where c.conrelid = 'public.rental_bookings'::regclass
      and c.contype = 'x'
      and i.relname = 'no_overlapping_rentals'
  ) then
    raise exception 'FAIL: rental exclusion backing index was not preserved';
  end if;
end;
$assert_existing_constraints_preserved$;

insert into public.appointments (id, service_id, starts_at, ends_at, status)
values ('10000000-0000-4000-8000-000000000001',
        '20000000-0000-4000-8000-000000000001',
        '2030-01-01 10:00+00', '2030-01-01 11:00+00', 'pending');

do $appointment_overlap$
begin
  begin
    insert into public.appointments (id, service_id, starts_at, ends_at, status)
    values ('10000000-0000-4000-8000-000000000002',
            '20000000-0000-4000-8000-000000000001',
            '2030-01-01 10:30+00', '2030-01-01 11:30+00', 'confirmed');
    raise exception 'FAIL: overlapping appointment was accepted';
  exception when exclusion_violation then
    null;
  end;
end;
$appointment_overlap$;

insert into public.rental_bookings (id, item_id, starts_at, ends_at, status)
values ('30000000-0000-4000-8000-000000000001',
        '40000000-0000-4000-8000-000000000001',
        '2030-02-01 08:00+00', '2030-02-03 08:00+00', 'pending');

do $rental_overlap$
begin
  begin
    insert into public.rental_bookings (id, item_id, starts_at, ends_at, status)
    values ('30000000-0000-4000-8000-000000000002',
            '40000000-0000-4000-8000-000000000001',
            '2030-02-02 08:00+00', '2030-02-04 08:00+00', 'pending');
    raise exception 'FAIL: overlapping rental was accepted';
  exception when exclusion_violation then
    null;
  end;
end;
$rental_overlap$;

select 'PASS: pre-existing booking exclusion constraints and their backing indexes are preserved without duplication' as result;
rollback;

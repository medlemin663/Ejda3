\set ON_ERROR_STOP on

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
create index no_overlapping_appointments on public.appointments
  using gist (service_id, tstzrange(starts_at, ends_at, '[)'))
  where status in ('pending', 'confirmed', 'paid', 'in_progress');

create table public.rental_bookings (
  id uuid primary key,
  item_id uuid not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status public.operation_status not null default 'pending'
);
create index no_overlapping_rentals on public.rental_bookings
  using gist (item_id, tstzrange(starts_at, ends_at, '[)'))
  where status in ('pending', 'confirmed', 'paid', 'in_progress');

\ir ../migrations/20261229150000_enforce_booking_no_overlap.sql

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

-- Adjacent intervals and cancelled appointments remain valid.
insert into public.appointments (id, service_id, starts_at, ends_at, status)
values
  ('10000000-0000-4000-8000-000000000003',
   '20000000-0000-4000-8000-000000000001',
   '2030-01-01 11:00+00', '2030-01-01 12:00+00', 'pending'),
  ('10000000-0000-4000-8000-000000000004',
   '20000000-0000-4000-8000-000000000001',
   '2030-01-01 10:15+00', '2030-01-01 10:45+00', 'cancelled');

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

select 'PASS: appointment and rental overlap constraints reject conflicts and allow adjacent/cancelled bookings' as result;
rollback;

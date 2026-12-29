-- Enforce the no-overlap booking rules at the database boundary.
-- The previous GiST indexes accelerated overlap queries but did not prevent
-- concurrent overlapping inserts. Live preflight on 2026-12-29 found zero
-- active overlaps in either table before this constraint was prepared.
do $preflight$
begin
  if exists (
    select 1
      from public.appointments a
      join public.appointments b
        on a.id < b.id
       and a.service_id = b.service_id
       and tstzrange(a.starts_at, a.ends_at, '[)') && tstzrange(b.starts_at, b.ends_at, '[)')
     where a.status in ('pending', 'confirmed', 'paid', 'in_progress')
       and b.status in ('pending', 'confirmed', 'paid', 'in_progress')
  ) then
    raise exception 'Cannot add appointment overlap constraint: active overlaps already exist';
  end if;

  if exists (
    select 1
      from public.rental_bookings a
      join public.rental_bookings b
        on a.id < b.id
       and a.item_id = b.item_id
       and tstzrange(a.starts_at, a.ends_at, '[)') && tstzrange(b.starts_at, b.ends_at, '[)')
     where a.status in ('pending', 'confirmed', 'paid', 'in_progress')
       and b.status in ('pending', 'confirmed', 'paid', 'in_progress')
  ) then
    raise exception 'Cannot add rental overlap constraint: active overlaps already exist';
  end if;
end;
$preflight$;

alter table public.appointments
  add constraint appointments_no_overlapping_active_bookings
  exclude using gist (
    service_id with =,
    tstzrange(starts_at, ends_at, '[)') with &&
  )
  where (status in ('pending', 'confirmed', 'paid', 'in_progress'));

alter table public.rental_bookings
  add constraint rental_bookings_no_overlapping_active_bookings
  exclude using gist (
    item_id with =,
    tstzrange(starts_at, ends_at, '[)') with &&
  )
  where (status in ('pending', 'confirmed', 'paid', 'in_progress'));

-- The exclusion constraints create equivalent GiST indexes; remove the old
-- non-unique lookup indexes to avoid maintaining duplicate index structures.
drop index if exists public.no_overlapping_appointments;
drop index if exists public.no_overlapping_rentals;

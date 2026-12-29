-- Enforce the no-overlap booking rules at the database boundary.
-- Live re-audit on 2026-12-29 found equivalent exclusion constraints already
-- installed under the legacy names no_overlapping_appointments and
-- no_overlapping_rentals, but absent from supabase_migrations.schema_migrations.
-- This migration therefore recognizes equivalent constraints and never creates
-- duplicate backing indexes or drops an index owned by a constraint.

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
    raise exception 'Cannot enforce appointment overlap constraint: active overlaps already exist';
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
    raise exception 'Cannot enforce rental overlap constraint: active overlaps already exist';
  end if;
end;
$preflight$;

do $appointment_constraint$
declare
  v_definition text;
begin
  select pg_get_constraintdef(oid)
    into v_definition
    from pg_constraint
   where conrelid = 'public.appointments'::regclass
     and contype = 'x'
     and position('service_id WITH =' in pg_get_constraintdef(oid)) > 0
     and position('tstzrange(starts_at, ends_at' in pg_get_constraintdef(oid)) > 0
     and position('in_progress' in pg_get_constraintdef(oid)) > 0
   limit 1;

  if v_definition is null then
    alter table public.appointments
      add constraint appointments_no_overlapping_active_bookings
      exclude using gist (
        service_id with =,
        tstzrange(starts_at, ends_at, '[)') with &&
      )
      where (status in ('pending', 'confirmed', 'paid', 'in_progress'));
  end if;
end;
$appointment_constraint$;

do $rental_constraint$
declare
  v_definition text;
begin
  select pg_get_constraintdef(oid)
    into v_definition
    from pg_constraint
   where conrelid = 'public.rental_bookings'::regclass
     and contype = 'x'
     and position('item_id WITH =' in pg_get_constraintdef(oid)) > 0
     and position('tstzrange(starts_at, ends_at' in pg_get_constraintdef(oid)) > 0
     and position('in_progress' in pg_get_constraintdef(oid)) > 0
   limit 1;

  if v_definition is null then
    alter table public.rental_bookings
      add constraint rental_bookings_no_overlapping_active_bookings
      exclude using gist (
        item_id with =,
        tstzrange(starts_at, ends_at, '[)') with &&
      )
      where (status in ('pending', 'confirmed', 'paid', 'in_progress'));
  end if;
end;
$rental_constraint$;

-- Remove only legacy lookup indexes. An exclusion constraint owns its backing
-- index through pg_constraint.conindid, and that index must never be dropped.
do $drop_legacy_indexes$
declare
  v_index record;
begin
  for v_index in
    select ns.nspname as schema_name, idx.relname as index_name
      from pg_class idx
      join pg_namespace ns on ns.oid = idx.relnamespace
      join pg_index ix on ix.indexrelid = idx.oid
     where ns.nspname = 'public'
       and idx.relname in ('no_overlapping_appointments', 'no_overlapping_rentals')
       and not exists (
         select 1
           from pg_constraint c
          where c.conindid = idx.oid
       )
  loop
    execute format('drop index if exists %I.%I', v_index.schema_name, v_index.index_name);
  end loop;
end;
$drop_legacy_indexes$;

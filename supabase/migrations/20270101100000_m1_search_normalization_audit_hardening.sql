-- TIMINIT M1 correction: full Arabic normalization and append-only audit.
-- Rebuild expression indexes because the immutable normalizer's output changes.

create or replace function public.timinit_normalize_search_text(p_text text)
returns text
language sql
immutable
parallel safe
as $$
  select trim(regexp_replace(
    translate(
      regexp_replace(lower(coalesce(p_text, '')), '[\u064B-\u065F\u0670\u0640]', '', 'g'),
      'أإآٱىة',
      'اااايه'
    ),
    '[[:space:][:punct:]]+',
    ' ',
    'g'
  ));
$$;

drop index if exists public.products_listing_search_idx;
drop index if exists public.services_listing_search_idx;
drop index if exists public.rental_items_listing_search_idx;

create index products_listing_search_idx
  on public.products using gin (
    to_tsvector('simple', public.timinit_normalize_search_text(coalesce(name, '') || ' ' || coalesce(description, '')))
  ) where is_active = true;

create index services_listing_search_idx
  on public.services using gin (
    to_tsvector('simple', public.timinit_normalize_search_text(coalesce(name, '') || ' ' || coalesce(description, '') || ' ' || coalesce(city, '')))
  ) where is_active = true;

create index rental_items_listing_search_idx
  on public.rental_items using gin (
    to_tsvector('simple', public.timinit_normalize_search_text(coalesce(name, '') || ' ' || coalesce(description, '') || ' ' || coalesce(city, '')))
  ) where is_active = true;

-- Reject all ordinary UPDATE/DELETE attempts. Corrections are represented as
-- new events; privileged maintenance can explicitly disable the trigger.
create or replace function public.prevent_listing_audit_mutation()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  raise exception 'listing_audit_events is append-only';
end;
$$;

drop trigger if exists listing_audit_events_append_only on public.listing_audit_events;
create trigger listing_audit_events_append_only
  before update or delete on public.listing_audit_events
  for each row execute function public.prevent_listing_audit_mutation();

-- Capture lifecycle changes for services and rentals too, not products alone.
create or replace function public.capture_other_listing_audit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_event text;
  v_actor uuid;
  v_listing_id uuid;
  v_active boolean;
  v_business_id uuid;
begin
  v_actor := auth.uid();
  if tg_op = 'INSERT' then
    v_listing_id := new.id;
    v_active := new.is_active;
    v_business_id := new.business_id;
    v_event := case when v_active then 'published' else 'created' end;
  else
    v_listing_id := new.id;
    v_active := new.is_active;
    v_business_id := new.business_id;
    if old.is_active is distinct from new.is_active then
      v_event := case when v_active then 'published' else 'unpublished' end;
    else
      v_event := 'updated';
    end if;
  end if;

  insert into public.listing_audit_events(listing_type, listing_id, actor_id, event_type, event_data)
  values (
    case when tg_table_name = 'services' then 'service' else 'rental' end,
    v_listing_id,
    v_actor,
    v_event,
    jsonb_build_object('business_id', v_business_id, 'active', v_active)
  );
  return new;
end;
$$;

drop trigger if exists services_listing_audit on public.services;
create trigger services_listing_audit
  after insert or update on public.services
  for each row execute function public.capture_other_listing_audit();

drop trigger if exists rental_items_listing_audit on public.rental_items;
create trigger rental_items_listing_audit
  after insert or update on public.rental_items
  for each row execute function public.capture_other_listing_audit();

comment on function public.timinit_normalize_search_text(text)
  is 'Search normalization: Arabic alef variants, taa marbuta, alef maqsura, tashkeel and tatweel.';

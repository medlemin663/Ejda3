-- TIMINIT M1 foundation: Arabic/French-friendly listing search and immutable audit trail.
-- Additive only. Existing listing-media bucket and RLS policies are unchanged.

create or replace function public.timinit_normalize_search_text(p_text text)
returns text
language sql
immutable
parallel safe
as $$
  select trim(regexp_replace(
    translate(
      lower(coalesce(p_text, '')),
      'أإآٱى',
      'ااااي'
    ),
    '[ـ[:space:][:punct:]]+',
    ' ',
    'g'
  ));
$$;

create index if not exists products_listing_search_idx
  on public.products using gin (
    to_tsvector('simple', public.timinit_normalize_search_text(coalesce(name, '') || ' ' || coalesce(description, '')))
  ) where is_active = true;

create index if not exists services_listing_search_idx
  on public.services using gin (
    to_tsvector('simple', public.timinit_normalize_search_text(coalesce(name, '') || ' ' || coalesce(description, '') || ' ' || coalesce(city, '')))
  ) where is_active = true;

create index if not exists rental_items_listing_search_idx
  on public.rental_items using gin (
    to_tsvector('simple', public.timinit_normalize_search_text(coalesce(name, '') || ' ' || coalesce(description, '') || ' ' || coalesce(city, '')))
  ) where is_active = true;

create table if not exists public.listing_audit_events (
  id bigint generated always as identity primary key,
  listing_type text not null check (listing_type in ('product','service','rental')),
  listing_id uuid not null,
  actor_id uuid references public.profiles(id) on delete set null,
  event_type text not null check (event_type in ('created','published','unpublished','updated')),
  event_data jsonb not null default '{}'::jsonb,
  occurred_at timestamptz not null default now()
);

create index if not exists listing_audit_events_listing_idx
  on public.listing_audit_events(listing_type, listing_id, occurred_at desc);
create index if not exists listing_audit_events_actor_idx
  on public.listing_audit_events(actor_id, occurred_at desc);
alter table public.listing_audit_events enable row level security;
revoke all on public.listing_audit_events from anon, authenticated;
grant all on public.listing_audit_events to service_role;

create or replace function public.capture_product_listing_audit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_event text;
  v_actor uuid;
begin
  v_actor := auth.uid();
  if tg_op = 'INSERT' then
    v_event := case when new.is_active then 'published' else 'created' end;
    insert into public.listing_audit_events(listing_type, listing_id, actor_id, event_type, event_data)
    values ('product', new.id, v_actor, v_event,
      jsonb_build_object('store_id', new.store_id, 'active', new.is_active));
    return new;
  end if;

  if old.is_active is distinct from new.is_active then
    v_event := case when new.is_active then 'published' else 'unpublished' end;
  else
    v_event := 'updated';
  end if;

  insert into public.listing_audit_events(listing_type, listing_id, actor_id, event_type, event_data)
  values ('product', new.id, v_actor, v_event,
    jsonb_build_object('store_id', new.store_id, 'active', new.is_active));
  return new;
end;
$$;

drop trigger if exists products_listing_audit on public.products;
create trigger products_listing_audit
  after insert or update on public.products
  for each row execute function public.capture_product_listing_audit();

-- Search is deliberately public-read only, bounded, and never returns owner IDs,
-- phone numbers, private storage paths, or inactive listings.
create or replace function public.search_public_listings(
  p_query text default '',
  p_sector text default 'all',
  p_city text default null,
  p_limit integer default 20,
  p_offset integer default 0
)
returns table (
  listing_type text,
  listing_id uuid,
  name text,
  description text,
  city text,
  price_mru numeric,
  image_url text,
  media_urls text[],
  relevance real
)
language plpgsql
stable
security invoker
set search_path = public
as $$
declare
  v_query text := public.timinit_normalize_search_text(left(coalesce(p_query, ''), 100));
  v_tsquery tsquery;
begin
  if p_sector not in ('all','market','services','rental') then
    raise exception 'Invalid listing sector';
  end if;
  if p_limit < 1 or p_limit > 50 or p_offset < 0 or p_offset > 500 then
    raise exception 'Invalid pagination';
  end if;
  if length(v_query) > 0 then
    v_tsquery := plainto_tsquery('simple', v_query);
  else
    v_tsquery := ''::tsquery;
  end if;

  return query
  with candidates as (
    select 'product'::text as kind, p.id, p.name, p.description,
      s.city, p.price_mru, p.image_url, coalesce(p.media_urls, '{}'::text[]) as media,
      case when v_query = '' then 0.0::real else
        ts_rank(to_tsvector('simple', public.timinit_normalize_search_text(coalesce(p.name,'') || ' ' || coalesce(p.description,''))), v_tsquery)
      end as score
    from public.products p
    join public.stores s on s.id = p.store_id
    where p.is_active = true
      and (p_sector in ('all','market'))
      and (p_city is null or public.timinit_normalize_search_text(s.city) = public.timinit_normalize_search_text(p_city))
      and (v_query = '' or to_tsvector('simple', public.timinit_normalize_search_text(coalesce(p.name,'') || ' ' || coalesce(p.description,''))) @@ v_tsquery
           or public.timinit_normalize_search_text(coalesce(p.name,'') || ' ' || coalesce(p.description,'')) like '%' || v_query || '%')

    union all

    select 'service'::text, s.id, s.name, s.description, s.city, s.price_mru,
      s.image_url, '{}'::text[],
      case when v_query = '' then 0.0::real else
        ts_rank(to_tsvector('simple', public.timinit_normalize_search_text(coalesce(s.name,'') || ' ' || coalesce(s.description,'') || ' ' || coalesce(s.city,''))), v_tsquery)
      end
    from public.services s
    where s.is_active = true
      and p_sector in ('all','services')
      and (p_city is null or public.timinit_normalize_search_text(s.city) = public.timinit_normalize_search_text(p_city))
      and (v_query = '' or to_tsvector('simple', public.timinit_normalize_search_text(coalesce(s.name,'') || ' ' || coalesce(s.description,'') || ' ' || coalesce(s.city,''))) @@ v_tsquery
           or public.timinit_normalize_search_text(coalesce(s.name,'') || ' ' || coalesce(s.description,'') || ' ' || coalesce(s.city,'')) like '%' || v_query || '%')

    union all

    select 'rental'::text, r.id, r.name, r.description, r.city, r.price_per_day_mru,
      r.image_url, coalesce(r.media_urls, '{}'::text[]),
      case when v_query = '' then 0.0::real else
        ts_rank(to_tsvector('simple', public.timinit_normalize_search_text(coalesce(r.name,'') || ' ' || coalesce(r.description,'') || ' ' || coalesce(r.city,''))), v_tsquery)
      end
    from public.rental_items r
    where r.is_active = true
      and p_sector in ('all','rental')
      and (p_city is null or public.timinit_normalize_search_text(r.city) = public.timinit_normalize_search_text(p_city))
      and (v_query = '' or to_tsvector('simple', public.timinit_normalize_search_text(coalesce(r.name,'') || ' ' || coalesce(r.description,'') || ' ' || coalesce(r.city,''))) @@ v_tsquery
           or public.timinit_normalize_search_text(coalesce(r.name,'') || ' ' || coalesce(r.description,'') || ' ' || coalesce(r.city,'')) like '%' || v_query || '%')
  )
  select c.kind, c.id, c.name, c.description, c.city, c.price_mru,
    c.image_url, c.media, c.score
  from candidates c
  order by c.score desc, c.id
  limit p_limit offset p_offset;
end;
$$;

revoke all on function public.search_public_listings(text,text,text,integer,integer) from public;
grant execute on function public.search_public_listings(text,text,text,integer,integer) to anon, authenticated;
revoke all on function public.timinit_normalize_search_text(text) from public, anon, authenticated;

comment on function public.search_public_listings(text,text,text,integer,integer)
  is 'Bounded public search over active product, service and rental listings. FTS with normalized substring fallback.';
comment on table public.listing_audit_events
  is 'Append-only product listing lifecycle events; writes are performed by a SECURITY DEFINER trigger.';

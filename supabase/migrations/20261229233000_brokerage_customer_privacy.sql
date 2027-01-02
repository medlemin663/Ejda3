-- Hide original-owner and internal brokerage identifiers from customer-facing API reads.
-- Participants retain access through narrowly scoped, authenticated RPCs.

-- Open listings remain discoverable to signed-in brokers, but the owner's UUID and
-- internal business link are not part of the direct Data API projection.
revoke select on table public.brokerage_listings from authenticated;
revoke select (owner_id, business_id) on table public.brokerage_listings from authenticated;
grant select (id, title, description, category, city, status, created_at, updated_at)
  on table public.brokerage_listings to authenticated;

-- Public offers expose only customer-facing display data. In particular, do not
-- expose owner_id, broker_id, listing_id or agreement_id to customers.
revoke select on table public.brokerage_public_offers from anon, authenticated;
revoke select (
  id, agreement_id, listing_id, broker_id, owner_id, broker_display_name,
  title, description, category, city, display_price_mru, is_active,
  created_at, updated_at
) on table public.brokerage_public_offers from anon, authenticated;
grant select (
  id, broker_display_name, title, description, category, city,
  display_price_mru, is_active, created_at, updated_at
) on table public.brokerage_public_offers to anon, authenticated;

-- Promotion customers may see placement and schedule, not who requested or reviewed it.
revoke select on table public.brokerage_promotions from anon, authenticated;
revoke select (
  id, public_offer_id, requested_by, placement, duration_days, budget_mru,
  status, starts_at, ends_at, reviewed_by, reviewed_at, created_at
) on table public.brokerage_promotions from anon, authenticated;
grant select (
  id, public_offer_id, placement, duration_days, status, starts_at, ends_at, created_at
) on table public.brokerage_promotions to anon;
grant select (
  id, public_offer_id, placement, duration_days, budget_mru, status,
  starts_at, ends_at, created_at
) on table public.brokerage_promotions to authenticated;

-- The brokerage console needs owner/broker context, but that context must only
-- be returned to the listing owner or the broker participating in an agreement.
create or replace function public.get_brokerage_listings_for_user()
returns table (
  id uuid,
  title text,
  description text,
  category text,
  city text,
  status text,
  created_at timestamptz,
  is_mine boolean
)
language sql
stable
security definer
set search_path = public, pg_temp
as $function$
  select
    l.id,
    l.title,
    l.description,
    l.category,
    l.city,
    l.status::text,
    l.created_at,
    l.owner_id = auth.uid() as is_mine
  from public.brokerage_listings as l
  where auth.uid() is not null
    and (
      l.owner_id = auth.uid()
      or l.status = 'open'
      or exists (
        select 1
        from public.brokerage_agreements as a
        where a.listing_id = l.id
          and a.broker_id = auth.uid()
      )
    )
  order by l.created_at desc
  limit 100;
$function$;

revoke execute on function public.get_brokerage_listings_for_user() from public, anon;
grant execute on function public.get_brokerage_listings_for_user() to authenticated;

create or replace function public.get_my_brokerage_management_offers()
returns table (
  id uuid,
  agreement_id uuid,
  listing_id uuid,
  broker_id uuid,
  owner_id uuid,
  broker_display_name text,
  title text,
  description text,
  category text,
  city text,
  display_price_mru numeric,
  is_active boolean,
  created_at timestamptz,
  updated_at timestamptz
)
language sql
stable
security definer
set search_path = public, pg_temp
as $function$
  select
    p.id,
    p.agreement_id,
    p.listing_id,
    p.broker_id,
    p.owner_id,
    p.broker_display_name,
    p.title,
    p.description,
    p.category,
    p.city,
    p.display_price_mru,
    p.is_active,
    p.created_at,
    p.updated_at
  from public.brokerage_public_offers as p
  where auth.uid() is not null
    and (p.owner_id = auth.uid() or p.broker_id = auth.uid())
  order by p.created_at desc
  limit 100;
$function$;

revoke execute on function public.get_my_brokerage_management_offers() from public, anon;
grant execute on function public.get_my_brokerage_management_offers() to authenticated;


-- Customer-facing discovery returns display fields only and never exposes party IDs.
create or replace function public.get_active_brokerage_public_offers()
returns table (
  id uuid,
  broker_display_name text,
  title text,
  description text,
  category text,
  city text,
  display_price_mru numeric,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = public, pg_temp
as $function$
  select
    p.id,
    p.broker_display_name,
    p.title,
    p.description,
    p.category,
    p.city,
    p.display_price_mru,
    p.created_at
  from public.brokerage_public_offers as p
  where p.is_active = true
  order by p.created_at desc
  limit 100;
$function$;

revoke execute on function public.get_active_brokerage_public_offers() from public;
grant execute on function public.get_active_brokerage_public_offers() to anon, authenticated;

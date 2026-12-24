-- TIMINIT brokerage marketplace: owner-approved broker terms, private base prices and promotion requests.
-- Restore the private listing-media bucket required by the existing storage policies and signed-URL catalogue fetches.
insert into storage.buckets (id, name, public)
values ('listing-media', 'listing-media', false)
on conflict (id) do nothing;

-- This migration is committed for review only; it is NOT applied to any Supabase project.

create type public.brokerage_listing_status as enum ('open','paused','closed');
create type public.brokerage_pricing_model as enum (
  'fixed_commission',
  'percentage_commission',
  'fixed_markup',
  'percentage_markup'
);
create type public.brokerage_agreement_status as enum ('pending','active','rejected','withdrawn','completed');
create type public.brokerage_promotion_status as enum ('pending_review','approved','active','rejected','expired');
create type public.brokerage_promotion_placement as enum ('featured','homepage','category');

grant usage on type
  public.brokerage_listing_status,
  public.brokerage_pricing_model,
  public.brokerage_agreement_status,
  public.brokerage_promotion_status,
  public.brokerage_promotion_placement
to authenticated;
grant usage on type public.brokerage_promotion_status, public.brokerage_promotion_placement to anon;

create table public.brokerage_listings (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete restrict,
  business_id uuid references public.businesses(id) on delete restrict,
  title text not null check (char_length(trim(title)) between 3 and 160),
  description text not null default '' check (char_length(description) <= 5000),
  category text not null check (char_length(trim(category)) between 2 and 80),
  city text not null check (char_length(trim(city)) between 2 and 80),
  -- Confidential. It is intentionally excluded from SELECT grants to customers and anonymous users.
  base_price_mru numeric(14,2) not null check (base_price_mru > 0 and base_price_mru <= 100000000000),
  status public.brokerage_listing_status not null default 'open',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (business_id is null or owner_id is not null)
);

create index brokerage_listings_owner_idx on public.brokerage_listings(owner_id, created_at desc);
create index brokerage_listings_open_idx on public.brokerage_listings(status, city, category);

alter table public.brokerage_listings enable row level security;
revoke all on public.brokerage_listings from anon, authenticated;
grant select (id, owner_id, business_id, title, description, category, city, status, created_at, updated_at)
  on public.brokerage_listings to authenticated;
grant insert (owner_id, business_id, title, description, category, city, base_price_mru, status)
  on public.brokerage_listings to authenticated;
grant update (title, description, category, city, base_price_mru, status, updated_at)
  on public.brokerage_listings to authenticated;
grant all on public.brokerage_listings to service_role;

create policy "Owners create brokerage listings"
on public.brokerage_listings for insert to authenticated
with check (
  owner_id = (select auth.uid())
  and (business_id is null or (select public.is_business_owner(business_id)))
);
create policy "Owners update their brokerage listings"
on public.brokerage_listings for update to authenticated
using (owner_id = (select auth.uid()))
with check (
  owner_id = (select auth.uid())
  and (business_id is null or (select public.is_business_owner(business_id)))
);

create table public.brokerage_agreements (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.brokerage_listings(id) on delete restrict,
  owner_id uuid not null references public.profiles(id) on delete restrict,
  broker_id uuid not null references public.profiles(id) on delete restrict,
  proposed_by uuid not null references public.profiles(id) on delete restrict,
  pricing_model public.brokerage_pricing_model not null,
  pricing_value numeric(14,4) not null check (pricing_value > 0 and pricing_value <= 100000000),
  -- The following monetary breakdown is private to the owner and the broker.
  base_price_mru numeric(14,2) not null check (base_price_mru > 0),
  customer_price_mru numeric(14,2) not null check (customer_price_mru > 0),
  owner_net_mru numeric(14,2) not null check (owner_net_mru > 0),
  broker_earning_mru numeric(14,2) not null check (broker_earning_mru > 0),
  owner_approved_at timestamptz,
  broker_approved_at timestamptz,
  status public.brokerage_agreement_status not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (owner_id <> broker_id),
  check (owner_net_mru + broker_earning_mru = customer_price_mru),
  check (
    (pricing_model in ('fixed_commission','percentage_commission') and customer_price_mru = base_price_mru)
    or (pricing_model in ('fixed_markup','percentage_markup') and customer_price_mru > base_price_mru)
  )
);

create index brokerage_agreements_listing_idx on public.brokerage_agreements(listing_id, created_at desc);

create policy "Owners and signed-in brokers read open listings"
on public.brokerage_listings for select to authenticated
using (
  owner_id = (select auth.uid())
  or status = 'open'
  or exists (
    select 1 from public.brokerage_agreements a
    where a.listing_id = id and a.broker_id = (select auth.uid())
  )
);

create index brokerage_agreements_broker_idx on public.brokerage_agreements(broker_id, status, created_at desc);
create unique index brokerage_one_active_agreement_per_broker_listing
  on public.brokerage_agreements(listing_id, broker_id) where status = 'active';

alter table public.brokerage_agreements enable row level security;
grant select on public.brokerage_agreements to authenticated;
grant all on public.brokerage_agreements to service_role;
create policy "Only agreement parties can read private terms"
on public.brokerage_agreements for select to authenticated
using (owner_id = (select auth.uid()) or broker_id = (select auth.uid()));

create table public.brokerage_public_offers (
  id uuid primary key default gen_random_uuid(),
  agreement_id uuid not null unique references public.brokerage_agreements(id) on delete restrict,
  listing_id uuid not null references public.brokerage_listings(id) on delete restrict,
  broker_id uuid not null references public.profiles(id) on delete restrict,
  owner_id uuid not null references public.profiles(id) on delete restrict,
  broker_display_name text not null,
  title text not null,
  description text not null default '',
  category text not null,
  city text not null,
  -- This is the customer-facing final price. The original/base price is never stored here.
  display_price_mru numeric(14,2) not null check (display_price_mru > 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index brokerage_public_offers_discovery_idx
  on public.brokerage_public_offers(is_active, city, category, created_at desc);
alter table public.brokerage_public_offers enable row level security;
revoke all on public.brokerage_public_offers from anon, authenticated;
grant select (
  id, agreement_id, listing_id, broker_id, broker_display_name, title, description,
  category, city, display_price_mru, is_active, created_at, updated_at
) on public.brokerage_public_offers to anon;
grant select on public.brokerage_public_offers to authenticated;
grant all on public.brokerage_public_offers to service_role;

create or replace function public.can_manage_brokerage_public_offer(p_public_offer_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is not null and exists (
    select 1 from public.brokerage_public_offers p
    where p.id = p_public_offer_id
      and (p.broker_id = auth.uid() or p.owner_id = auth.uid())
  );
$$;
revoke execute on function public.can_manage_brokerage_public_offer(uuid) from public;
grant execute on function public.can_manage_brokerage_public_offer(uuid) to anon, authenticated;

create policy "Customers see active brokerage offers only"
on public.brokerage_public_offers for select to anon, authenticated
using (is_active or (select public.can_manage_brokerage_public_offer(id)));

create or replace function public.deactivate_brokerage_offers_when_listing_paused()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status <> 'open' and old.status is distinct from new.status then
    update public.brokerage_public_offers
       set is_active = false, updated_at = now()
     where listing_id = new.id and is_active;
  end if;
  return new;
end;
$$;
revoke execute on function public.deactivate_brokerage_offers_when_listing_paused() from public, anon, authenticated;
create trigger brokerage_listing_pause_deactivates_offers
after update of status on public.brokerage_listings
for each row execute function public.deactivate_brokerage_offers_when_listing_paused();

create table public.brokerage_events (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.brokerage_listings(id) on delete restrict,
  agreement_id uuid references public.brokerage_agreements(id) on delete restrict,
  actor_id uuid not null references public.profiles(id) on delete restrict,
  event_type text not null check (event_type in (
    'listing_created','proposal_submitted','owner_approved','broker_approved',
    'proposal_rejected','proposal_withdrawn','offer_paused','offer_activated',
    'promotion_requested','promotion_reviewed'
  )),
  note text not null default '' check (char_length(note) <= 1000),
  created_at timestamptz not null default now()
);
create index brokerage_events_listing_idx on public.brokerage_events(listing_id, created_at desc);
alter table public.brokerage_events enable row level security;
grant select on public.brokerage_events to authenticated;
grant all on public.brokerage_events to service_role;
create policy "Only brokerage participants read events"
on public.brokerage_events for select to authenticated
using (
  exists (select 1 from public.brokerage_listings l where l.id = listing_id and l.owner_id = (select auth.uid()))
  or exists (select 1 from public.brokerage_agreements a where a.id = agreement_id and a.broker_id = (select auth.uid()))
);

create table public.brokerage_promotions (
  id uuid primary key default gen_random_uuid(),
  public_offer_id uuid not null references public.brokerage_public_offers(id) on delete restrict,
  requested_by uuid not null references public.profiles(id) on delete restrict,
  placement public.brokerage_promotion_placement not null default 'featured',
  duration_days integer not null check (duration_days between 1 and 30),
  budget_mru numeric(14,2) not null default 0 check (budget_mru >= 0),
  status public.brokerage_promotion_status not null default 'pending_review',
  starts_at timestamptz,
  ends_at timestamptz,
  reviewed_by uuid references public.profiles(id) on delete restrict,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  check (
    (status = 'active' and starts_at is not null and ends_at > starts_at)
    or status <> 'active'
  )
);
create index brokerage_promotions_active_idx on public.brokerage_promotions(status, starts_at, ends_at);
alter table public.brokerage_promotions enable row level security;
revoke all on public.brokerage_promotions from anon, authenticated;
grant select (
  id, public_offer_id, placement, duration_days, status, starts_at, ends_at, created_at
) on public.brokerage_promotions to anon;
grant select on public.brokerage_promotions to authenticated;
grant insert, update on public.brokerage_promotions to authenticated;
grant all on public.brokerage_promotions to service_role;
create policy "Offer participants read promotion requests"
on public.brokerage_promotions for select to authenticated
using (
  requested_by = (select auth.uid())
  or exists (
    select 1 from public.brokerage_public_offers p
    join public.brokerage_agreements a on a.id = p.agreement_id
    where p.id = public_offer_id and (p.broker_id = (select auth.uid()) or a.owner_id = (select auth.uid()))
  )
  or (select public.has_role((select auth.uid()), 'platform_admin'))
);
create policy "Broker or owner can request promotion"
on public.brokerage_promotions for insert to authenticated
with check (
  requested_by = (select auth.uid())
  and status = 'pending_review'
  and starts_at is null and ends_at is null
  and exists (
    select 1 from public.brokerage_public_offers p
    join public.brokerage_agreements a on a.id = p.agreement_id
    where p.id = public_offer_id
      and (p.broker_id = (select auth.uid()) or a.owner_id = (select auth.uid()))
  )
);
create policy "Only platform admins review promotions"
on public.brokerage_promotions for update to authenticated
using ((select public.has_role((select auth.uid()), 'platform_admin')))
with check ((select public.has_role((select auth.uid()), 'platform_admin')));

create policy "Customers see active brokerage promotions"
on public.brokerage_promotions for select to anon, authenticated
using (
  status = 'active'
  and starts_at <= now()
  and ends_at > now()
  and exists (
    select 1 from public.brokerage_public_offers p
    where p.id = public_offer_id and p.is_active
  )
);

create or replace function public.log_brokerage_listing_created()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.brokerage_events(listing_id, actor_id, event_type)
  values (new.id, new.owner_id, 'listing_created');
  return new;
end;
$$;
revoke execute on function public.log_brokerage_listing_created() from public, anon, authenticated;
create trigger brokerage_listing_created_audit
after insert on public.brokerage_listings
for each row execute function public.log_brokerage_listing_created();

create or replace function public.get_brokerage_listing_base_price(p_listing_id uuid)
returns numeric
language plpgsql
security definer
set search_path = public
as $$
declare v_price numeric(14,2);
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select base_price_mru into v_price
  from public.brokerage_listings
  where id = p_listing_id and owner_id = auth.uid();
  if not found then raise exception 'Only the original owner can view the original asking price'; end if;
  return v_price;
end;
$$;
revoke execute on function public.get_brokerage_listing_base_price(uuid) from public, anon;
grant execute on function public.get_brokerage_listing_base_price(uuid) to authenticated;

create or replace function public.submit_brokerage_proposal(
  p_listing_id uuid,
  p_pricing_model public.brokerage_pricing_model,
  p_pricing_value numeric,
  p_broker_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_listing public.brokerage_listings%rowtype;
  v_broker uuid;
  v_customer_price numeric(14,2);
  v_owner_net numeric(14,2);
  v_broker_earning numeric(14,2);
  v_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_pricing_value is null or p_pricing_value <= 0 then raise exception 'Enter a positive commission or markup'; end if;

  select * into v_listing from public.brokerage_listings where id = p_listing_id for update;
  if not found or v_listing.status <> 'open' then raise exception 'Brokerage listing is not open'; end if;

  if auth.uid() = v_listing.owner_id then
    if p_broker_id is null or p_broker_id = v_listing.owner_id then raise exception 'Choose a valid broker'; end if;
    v_broker := p_broker_id;
  else
    if p_broker_id is not null and p_broker_id <> auth.uid() then raise exception 'Cannot submit for another broker'; end if;
    v_broker := auth.uid();
  end if;

  if p_pricing_model in ('percentage_commission','percentage_markup') and p_pricing_value > 100 then
    raise exception 'Percentage must be between 0 and 100';
  end if;

  if p_pricing_model = 'fixed_commission' then
    v_broker_earning := round(p_pricing_value,2);
    v_customer_price := v_listing.base_price_mru;
    v_owner_net := v_listing.base_price_mru - v_broker_earning;
  elsif p_pricing_model = 'percentage_commission' then
    v_broker_earning := round(v_listing.base_price_mru * p_pricing_value / 100,2);
    v_customer_price := v_listing.base_price_mru;
    v_owner_net := v_listing.base_price_mru - v_broker_earning;
  elsif p_pricing_model = 'fixed_markup' then
    v_broker_earning := round(p_pricing_value,2);
    v_customer_price := v_listing.base_price_mru + v_broker_earning;
    v_owner_net := v_listing.base_price_mru;
  else
    v_customer_price := round(v_listing.base_price_mru * (1 + p_pricing_value / 100),2);
    v_broker_earning := v_customer_price - v_listing.base_price_mru;
    v_owner_net := v_listing.base_price_mru;
  end if;

  if v_broker_earning <= 0 or v_owner_net <= 0 or v_customer_price <= 0 then
    raise exception 'The agreed values must leave a positive amount for both owner and broker';
  end if;
  if exists (
    select 1 from public.brokerage_agreements
    where listing_id = p_listing_id and broker_id = v_broker and status = 'active'
  ) then raise exception 'An active agreement already exists for this broker and listing'; end if;

  insert into public.brokerage_agreements(
    listing_id, owner_id, broker_id, proposed_by, pricing_model, pricing_value,
    base_price_mru, customer_price_mru, owner_net_mru, broker_earning_mru,
    owner_approved_at, broker_approved_at
  ) values (
    p_listing_id, v_listing.owner_id, v_broker, auth.uid(), p_pricing_model, p_pricing_value,
    v_listing.base_price_mru, v_customer_price, v_owner_net, v_broker_earning,
    case when auth.uid() = v_listing.owner_id then now() else null end,
    case when auth.uid() = v_broker then now() else null end
  ) returning id into v_id;

  insert into public.brokerage_events(listing_id, agreement_id, actor_id, event_type, note)
  values (p_listing_id, v_id, auth.uid(), 'proposal_submitted', 'تم تقديم عرض وساطة بانتظار موافقة الطرف الآخر');
  return v_id;
end;
$$;

create or replace function public.respond_brokerage_proposal(
  p_agreement_id uuid,
  p_accept boolean
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_agreement public.brokerage_agreements%rowtype;
  v_listing public.brokerage_listings%rowtype;
  v_name text;
  v_offer_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select * into v_agreement from public.brokerage_agreements where id = p_agreement_id for update;
  if not found or v_agreement.status <> 'pending' then raise exception 'Proposal is no longer pending'; end if;
  if auth.uid() not in (v_agreement.owner_id, v_agreement.broker_id) then raise exception 'Forbidden'; end if;

  if not p_accept then
    update public.brokerage_agreements set status = 'rejected', updated_at = now() where id = p_agreement_id;
    insert into public.brokerage_events(listing_id, agreement_id, actor_id, event_type, note)
    values (v_agreement.listing_id, p_agreement_id, auth.uid(), 'proposal_rejected', 'تم رفض عرض الوساطة');
    return p_agreement_id;
  end if;

  if auth.uid() = v_agreement.owner_id then
    update public.brokerage_agreements set owner_approved_at = coalesce(owner_approved_at, now()), updated_at = now()
    where id = p_agreement_id returning * into v_agreement;
    insert into public.brokerage_events(listing_id, agreement_id, actor_id, event_type)
    values (v_agreement.listing_id, p_agreement_id, auth.uid(), 'owner_approved');
  else
    update public.brokerage_agreements set broker_approved_at = coalesce(broker_approved_at, now()), updated_at = now()
    where id = p_agreement_id returning * into v_agreement;
    insert into public.brokerage_events(listing_id, agreement_id, actor_id, event_type)
    values (v_agreement.listing_id, p_agreement_id, auth.uid(), 'broker_approved');
  end if;

  if v_agreement.owner_approved_at is not null and v_agreement.broker_approved_at is not null then
    update public.brokerage_agreements set status = 'active', updated_at = now() where id = p_agreement_id;
    select * into v_listing from public.brokerage_listings where id = v_agreement.listing_id;
    if v_listing.status <> 'open' then
      raise exception 'The original listing is paused or closed';
    end if;
    select coalesce(nullif(trim(full_name),''), 'وسيط TIMINIT') into v_name
    from public.profiles where id = v_agreement.broker_id;
    insert into public.brokerage_public_offers(
      agreement_id, listing_id, broker_id, owner_id, broker_display_name, title, description,
      category, city, display_price_mru
    ) values (
      p_agreement_id, v_agreement.listing_id, v_agreement.broker_id, v_agreement.owner_id, coalesce(v_name,'وسيط TIMINIT'),
      v_listing.title, v_listing.description, v_listing.category, v_listing.city, v_agreement.customer_price_mru
    ) returning id into v_offer_id;
  end if;
  return p_agreement_id;
end;
$$;

create or replace function public.set_brokerage_offer_active(
  p_public_offer_id uuid,
  p_is_active boolean
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_offer public.brokerage_public_offers%rowtype;
  v_agreement public.brokerage_agreements%rowtype;
  v_listing public.brokerage_listings%rowtype;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select * into v_offer from public.brokerage_public_offers where id = p_public_offer_id for update;
  if not found then raise exception 'Offer not found'; end if;
  select * into v_agreement from public.brokerage_agreements where id = v_offer.agreement_id;
  if auth.uid() not in (v_offer.broker_id, v_agreement.owner_id) then raise exception 'Forbidden'; end if;
  if p_is_active then
    select * into v_listing from public.brokerage_listings where id = v_offer.listing_id;
    if v_listing.status <> 'open' or v_agreement.status <> 'active' then
      raise exception 'Only an active agreement on an open listing can be published';
    end if;
  end if;
  update public.brokerage_public_offers set is_active = p_is_active, updated_at = now() where id = p_public_offer_id;
  insert into public.brokerage_events(listing_id, agreement_id, actor_id, event_type)
  values (v_offer.listing_id, v_offer.agreement_id, auth.uid(), case when p_is_active then 'offer_activated' else 'offer_paused' end);
  return p_public_offer_id;
end;
$$;

revoke execute on function public.submit_brokerage_proposal(uuid, public.brokerage_pricing_model, numeric, uuid) from public, anon;
grant execute on function public.submit_brokerage_proposal(uuid, public.brokerage_pricing_model, numeric, uuid) to authenticated;
revoke execute on function public.respond_brokerage_proposal(uuid, boolean) from public, anon;
grant execute on function public.respond_brokerage_proposal(uuid, boolean) to authenticated;
revoke execute on function public.set_brokerage_offer_active(uuid, boolean) from public, anon;
grant execute on function public.set_brokerage_offer_active(uuid, boolean) to authenticated;

-- Promotion requests are requests only. They do not charge a wallet or go live until an admin reviews them.
create or replace function public.request_brokerage_promotion(
  p_public_offer_id uuid,
  p_placement public.brokerage_promotion_placement,
  p_duration_days integer,
  p_budget_mru numeric default 0
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_offer public.brokerage_public_offers%rowtype;
  v_agreement public.brokerage_agreements%rowtype;
  v_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_duration_days not between 1 and 30 or p_budget_mru < 0 then raise exception 'Invalid promotion request'; end if;
  select * into v_offer from public.brokerage_public_offers where id = p_public_offer_id;
  if not found or not v_offer.is_active then raise exception 'Only a published offer can be promoted'; end if;
  select * into v_agreement from public.brokerage_agreements where id = v_offer.agreement_id;
  if auth.uid() not in (v_offer.broker_id, v_agreement.owner_id) then raise exception 'Forbidden'; end if;
  insert into public.brokerage_promotions(public_offer_id, requested_by, placement, duration_days, budget_mru)
  values (p_public_offer_id, auth.uid(), p_placement, p_duration_days, coalesce(p_budget_mru,0))
  returning id into v_id;
  insert into public.brokerage_events(listing_id, agreement_id, actor_id, event_type, note)
  values (v_offer.listing_id, v_offer.agreement_id, auth.uid(), 'promotion_requested', 'طلب ترويج العرض بانتظار مراجعة المنصة');
  return v_id;
end;
$$;
revoke execute on function public.request_brokerage_promotion(uuid, public.brokerage_promotion_placement, integer, numeric) from public, anon;
grant execute on function public.request_brokerage_promotion(uuid, public.brokerage_promotion_placement, integer, numeric) to authenticated;

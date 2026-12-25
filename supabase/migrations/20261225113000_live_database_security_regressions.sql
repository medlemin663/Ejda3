-- Read-only audit follow-up: close seven verified database security/configuration gaps.
-- This migration is intentionally additive and is NOT applied to production by this PR.

-- DB-01: authenticated callers may only inspect their own roles.
-- Service-role server code retains the ability to inspect a supplied user id.
create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  if coalesce(auth.jwt()->>'role', '') <> 'service_role'
    and _user_id is distinct from auth.uid() then
    return false;
  end if;

  return exists (
    select 1
    from public.user_roles
    where user_id = _user_id
      and role = _role
  );
end;
$$;

revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

-- DB-02: qualify the outer listing id. The previous unqualified "id" resolved
-- to brokerage_agreements.id inside the EXISTS subquery.
drop policy if exists "Owners and signed-in brokers read open listings"
  on public.brokerage_listings;

create policy "Owners and signed-in brokers read open listings"
on public.brokerage_listings
for select
to authenticated
using (
  owner_id = (select auth.uid())
  or status = 'open'
  or exists (
    select 1
    from public.brokerage_agreements as agreement
    where agreement.listing_id = brokerage_listings.id
      and agreement.broker_id = (select auth.uid())
  )
);

-- DB-03: owners may edit business details without being able to promote their
-- own verification level. Trusted platform admins and server-side service
-- operations retain the ability to change verification_level.
create or replace function public.guard_business_verification_level()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is not null
    and new.verification_level is distinct from old.verification_level
    and not (
      public.has_role(auth.uid(), 'platform_admin')
      or public.has_role(auth.uid(), 'super_admin')
    )
  then
    raise exception 'Only platform administrators can change business verification level'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

drop trigger if exists guard_business_verification_level_update
  on public.businesses;

create trigger guard_business_verification_level_update
before update of verification_level
on public.businesses
for each row
execute function public.guard_business_verification_level();

revoke execute on function public.guard_business_verification_level()
  from public, anon, authenticated;

drop policy if exists "Owners update businesses" on public.businesses;

create policy "Owners update businesses"
on public.businesses
for update
to authenticated
using (owner_id = (select auth.uid()))
with check (owner_id = (select auth.uid()));

-- DB-04: keep listing media private and enforce conservative upload limits.
-- The 10 MiB cap is per object; clients should resize large camera images before upload.
-- The PostgreSQL regression fixture is in supabase/tests/security_regression.sql.
-- SVG is intentionally excluded; the bucket is for raster listing imagery.
insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'listing-media',
  'listing-media',
  false,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif']::text[]
)
on conflict (id) do update
set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;


-- DB-05: the first-admin bootstrap must reject a missing or non-matching email.
-- SQL NULL comparisons are not true in PL/pgSQL IF statements; use IS DISTINCT FROM.
create or replace function public.bootstrap_super_admin()
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_email text;
begin
  if auth.uid() is null or coalesce(auth.jwt()->>'aal', '') <> 'aal2' then
    raise exception 'Multi-factor authentication required';
  end if;

  if exists (
    select 1
    from public.user_roles
    where role = 'super_admin'
  ) then
    raise exception 'Super admin already assigned';
  end if;

  select lower(email)
    into v_email
    from auth.users
   where id = auth.uid();

  if v_email is distinct from 'medlemin065@gmail.com' then
    raise exception 'Account is not eligible';
  end if;

  insert into public.user_roles(user_id, role)
  values (auth.uid(), 'super_admin');

  insert into public.admin_audit_logs(actor_id, target_id, action, details)
  values (
    auth.uid(),
    auth.uid(),
    'bootstrap_super_admin',
    jsonb_build_object('method', 'verified_email_and_mfa')
  );

  return true;
end;
$$;

revoke execute on function public.bootstrap_super_admin()
  from public, anon;
grant execute on function public.bootstrap_super_admin()
  to authenticated, service_role;


-- DB-06: reject missing authenticated identities before allowing an offer withdrawal.
create or replace function public.respond_listing_offer(p_offer_id uuid, p_status text)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_offer record;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if p_status is null or p_status not in ('accepted', 'rejected', 'withdrawn') then
    raise exception 'Invalid offer status';
  end if;

  select *
    into v_offer
    from public.listing_offers
   where id = p_offer_id
   for update;

  if not found or v_offer.status <> 'pending' then
    raise exception 'Offer is not pending';
  end if;

  if p_status = 'withdrawn' then
    if v_offer.buyer_id is distinct from auth.uid() then
      raise exception 'Forbidden';
    end if;
  elsif not exists (
    select 1
    from public.products p
    join public.stores s on s.id = p.store_id
    where p.id = v_offer.product_id
      and public.is_business_owner(s.business_id)
  ) then
    raise exception 'Forbidden';
  end if;

  update public.listing_offers
     set status = p_status,
         updated_at = now()
   where id = p_offer_id;

  insert into public.notifications(user_id, title, body, kind)
  values (
    v_offer.buyer_id,
    'تحديث عرض السعر',
    'حالة العرض: ' || p_status,
    'operation'
  );

  return p_offer_id;
end;
$$;

revoke execute on function public.respond_listing_offer(uuid, text)
  from public, anon;
grant execute on function public.respond_listing_offer(uuid, text)
  to authenticated, service_role;

-- DB-07: SQL NULL must not pass the JSON array validation for a new order.
create or replace function public.place_order(
  p_store_id uuid,
  p_items jsonb,
  p_delivery_address text default '',
  p_notes text default ''
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_order_id uuid;
  v_item jsonb;
  v_product record;
  v_quantity integer;
  v_total numeric(14,2) := 0;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if p_items is null or jsonb_typeof(p_items) is distinct from 'array' then
    raise exception 'Invalid order items';
  end if;

  if jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > 50 then
    raise exception 'Invalid order items';
  end if;

  insert into public.orders(store_id, customer_id, delivery_address, notes)
  values (
    p_store_id,
    auth.uid(),
    left(p_delivery_address, 500),
    left(p_notes, 1000)
  )
  returning id into v_order_id;

  for v_item in
    select * from jsonb_array_elements(p_items)
  loop
    v_quantity := coalesce((v_item->>'quantity')::integer, 0);
    if v_quantity < 1 or v_quantity > 100 then
      raise exception 'Invalid quantity';
    end if;

    select *
      into v_product
      from public.products
     where id = (v_item->>'product_id')::uuid
       and store_id = p_store_id
       and is_active = true
     for update;

    if not found then
      raise exception 'Product unavailable';
    end if;

    if v_product.stock < v_quantity then
      raise exception 'Insufficient stock for %', v_product.name;
    end if;

    insert into public.order_items(
      order_id, product_id, product_name, unit_price_mru, quantity
    )
    values (
      v_order_id,
      v_product.id,
      v_product.name,
      v_product.price_mru,
      v_quantity
    );

    update public.products
       set stock = stock - v_quantity,
           updated_at = now()
     where id = v_product.id;

    v_total := v_total + v_product.price_mru * v_quantity;
  end loop;

  update public.orders
     set total_mru = v_total
   where id = v_order_id;

  insert into public.operations(
    operation_type, source_id, customer_id, business_id, amount_mru, status
  )
  select
    'order', v_order_id, auth.uid(), s.business_id, v_total, 'pending'
  from public.stores s
  where s.id = p_store_id;

  return v_order_id;
end;
$$;

revoke execute on function public.place_order(uuid, jsonb, text, text)
  from public, anon;
grant execute on function public.place_order(uuid, jsonb, text, text)
  to authenticated, service_role;

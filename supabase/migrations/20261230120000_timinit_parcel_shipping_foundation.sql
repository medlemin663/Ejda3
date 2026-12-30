-- TIMINIT parcel-shipping persistence foundation (proposal; not applied).
-- Additive tables and RPCs only. Passenger trip tables and existing operations remain untouched.

create table public.shipment_rate_cards (
  id uuid primary key default gen_random_uuid(),
  carrier_company_id uuid not null references public.transport_companies(id) on delete restrict,
  origin text not null check (char_length(trim(origin)) between 2 and 100),
  destination text not null check (char_length(trim(destination)) between 2 and 100),
  package_type text not null check (package_type in ('envelope','parcel','goods')),
  base_fee_mru numeric(14,2) not null default 0 check (base_fee_mru >= 0),
  per_kg_mru numeric(14,2) not null default 0 check (per_kg_mru >= 0),
  minimum_fee_mru numeric(14,2) not null default 0 check (minimum_fee_mru >= 0),
  maximum_weight_kg numeric(10,2) not null check (maximum_weight_kg > 0),
  volumetric_divisor_cm3_per_kg numeric(12,2) check (volumetric_divisor_cm3_per_kg is null or volumetric_divisor_cm3_per_kg > 0),
  is_active boolean not null default false,
  valid_until timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (lower(trim(origin)) <> lower(trim(destination)))
);
create index shipment_rate_cards_route_idx on public.shipment_rate_cards(lower(origin), lower(destination), package_type, is_active);
create index shipment_rate_cards_carrier_idx on public.shipment_rate_cards(carrier_company_id, created_at desc);
alter table public.shipment_rate_cards enable row level security;
grant select on public.shipment_rate_cards to anon, authenticated;
grant insert, update on public.shipment_rate_cards to authenticated;
grant all on public.shipment_rate_cards to service_role;

create policy "Public read active shipment rates" on public.shipment_rate_cards
  for select to anon using (is_active and (valid_until is null or valid_until > now()));
create policy "Authenticated read active rates or own" on public.shipment_rate_cards
  for select to authenticated using (
    (is_active and (valid_until is null or valid_until > now()))
    or exists (select 1 from public.transport_companies tc where tc.id = carrier_company_id and public.is_business_owner(tc.business_id))
  );
create policy "Carrier owners create shipment rates" on public.shipment_rate_cards
  for insert to authenticated with check (
    exists (select 1 from public.transport_companies tc where tc.id = carrier_company_id and tc.is_active and public.is_business_owner(tc.business_id))
  );
create policy "Carrier owners update shipment rates" on public.shipment_rate_cards
  for update to authenticated using (
    exists (select 1 from public.transport_companies tc where tc.id = carrier_company_id and public.is_business_owner(tc.business_id))
  ) with check (
    exists (select 1 from public.transport_companies tc where tc.id = carrier_company_id and public.is_business_owner(tc.business_id))
  );

create table public.shipment_requests (
  id uuid primary key default gen_random_uuid(),
  tracking_code text not null unique default ('TM' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 20))),
  customer_id uuid not null references public.profiles(id) on delete restrict,
  carrier_company_id uuid references public.transport_companies(id) on delete restrict,
  rate_card_id uuid references public.shipment_rate_cards(id) on delete restrict,
  status text not null default 'awaiting_quote' check (status in (
    'awaiting_quote','awaiting_carrier','accepted','picked_up','in_transit','at_destination',
    'out_for_delivery','delivered','delivery_failed','cancelled','returned','lost','damaged','disputed'
  )),
  origin text not null check (char_length(trim(origin)) between 2 and 100),
  destination text not null check (char_length(trim(destination)) between 2 and 100),
  package_type text not null check (package_type in ('envelope','parcel','goods')),
  actual_weight_kg numeric(10,2) not null check (actual_weight_kg > 0 and actual_weight_kg <= 10000),
  length_cm numeric(10,2) check (length_cm is null or length_cm between 0.01 and 2000),
  width_cm numeric(10,2) check (width_cm is null or width_cm between 0.01 and 2000),
  height_cm numeric(10,2) check (height_cm is null or height_cm between 0.01 and 2000),
  chargeable_weight_kg numeric(10,2),
  estimated_fee_mru numeric(14,2),
  currency text not null default 'MRU' check (currency = 'MRU'),
  service_level text not null default 'standard' check (service_level in ('standard','urgent')),
  sender_name text not null check (char_length(trim(sender_name)) between 2 and 120),
  sender_phone text not null check (char_length(sender_phone) between 7 and 24),
  recipient_name text not null check (char_length(trim(recipient_name)) between 2 and 120),
  recipient_phone text not null check (char_length(recipient_phone) between 7 and 24),
  origin_landmark text not null check (char_length(trim(origin_landmark)) between 2 and 240),
  destination_landmark text not null check (char_length(trim(destination_landmark)) between 2 and 240),
  contents_description text not null check (char_length(trim(contents_description)) between 2 and 500),
  pickup_mode text not null check (pickup_mode in ('door','office')),
  delivery_mode text not null check (delivery_mode in ('door','office')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (lower(trim(origin)) <> lower(trim(destination))),
  check ((length_cm is null and width_cm is null and height_cm is null) or (length_cm is not null and width_cm is not null and height_cm is not null)),
  check (
    (rate_card_id is null and carrier_company_id is null and estimated_fee_mru is null and chargeable_weight_kg is null)
    or (rate_card_id is not null and carrier_company_id is not null and estimated_fee_mru is not null and chargeable_weight_kg is not null)
  )
);
create index shipment_requests_customer_idx on public.shipment_requests(customer_id, created_at desc);
create index shipment_requests_carrier_idx on public.shipment_requests(carrier_company_id, status, created_at desc);
create index shipment_requests_tracking_idx on public.shipment_requests(tracking_code);
alter table public.shipment_requests enable row level security;
grant select on public.shipment_requests to authenticated;
grant all on public.shipment_requests to service_role;
create policy "Customers and assigned carrier owners read shipments" on public.shipment_requests
  for select to authenticated using (
    customer_id = (select auth.uid())
    or exists (select 1 from public.transport_companies tc where tc.id = carrier_company_id and public.is_business_owner(tc.business_id))
  );

create table public.shipment_events (
  id uuid primary key default gen_random_uuid(),
  shipment_id uuid not null references public.shipment_requests(id) on delete restrict,
  actor_id uuid references public.profiles(id) on delete set null,
  from_status text,
  to_status text not null check (to_status in (
    'awaiting_quote','awaiting_carrier','accepted','picked_up','in_transit','at_destination',
    'out_for_delivery','delivered','delivery_failed','cancelled','returned','lost','damaged','disputed'
  )),
  note text not null default '' check (char_length(note) <= 1000),
  created_at timestamptz not null default now()
);
create index shipment_events_shipment_idx on public.shipment_events(shipment_id, created_at asc);
alter table public.shipment_events enable row level security;
grant select on public.shipment_events to authenticated;
grant all on public.shipment_events to service_role;
create policy "Shipment participants read events" on public.shipment_events
  for select to authenticated using (
    exists (
      select 1 from public.shipment_requests sr
      where sr.id = shipment_id and (
        sr.customer_id = (select auth.uid())
        or exists (select 1 from public.transport_companies tc where tc.id = sr.carrier_company_id and public.is_business_owner(tc.business_id))
      )
    )
  );

create or replace function public.create_shipment_request(
  p_origin text, p_destination text, p_package_type text, p_actual_weight_kg numeric,
  p_length_cm numeric, p_width_cm numeric, p_height_cm numeric, p_service_level text,
  p_sender_name text, p_sender_phone text, p_recipient_name text, p_recipient_phone text,
  p_origin_landmark text, p_destination_landmark text, p_contents_description text,
  p_pickup_mode text, p_delivery_mode text
)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_rate public.shipment_rate_cards%rowtype;
  v_id uuid;
  v_volume numeric;
  v_volumetric_weight numeric := 0;
  v_chargeable_weight numeric;
  v_fee numeric;
  v_status text;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_origin is null or char_length(trim(p_origin)) not between 2 and 100
    or p_destination is null or char_length(trim(p_destination)) not between 2 and 100
    or lower(trim(p_origin)) = lower(trim(p_destination)) then raise exception 'Invalid shipment route'; end if;
  if p_package_type not in ('envelope','parcel','goods') then raise exception 'Invalid package type'; end if;
  if p_actual_weight_kg is null or p_actual_weight_kg <= 0 or p_actual_weight_kg > 10000 then raise exception 'Invalid shipment weight'; end if;
  if p_service_level not in ('standard','urgent') then raise exception 'Invalid service level'; end if;
  if p_pickup_mode not in ('door','office') or p_delivery_mode not in ('door','office') then raise exception 'Invalid handoff mode'; end if;
  if p_sender_name is null or char_length(trim(p_sender_name)) not between 2 and 120
    or p_recipient_name is null or char_length(trim(p_recipient_name)) not between 2 and 120 then raise exception 'Invalid contact name'; end if;
  if p_sender_phone is null or regexp_replace(p_sender_phone, '[[:space:]().-]', '', 'g') !~ '^\\+?[0-9]{7,20}
  if p_origin_landmark is null or char_length(trim(p_origin_landmark)) not between 2 and 240
    or p_destination_landmark is null or char_length(trim(p_destination_landmark)) not between 2 and 240
    or p_contents_description is null or char_length(trim(p_contents_description)) not between 2 and 500 then raise exception 'Invalid shipment details'; end if;
  if (p_length_cm is null or p_width_cm is null or p_height_cm is null)
    and not (p_length_cm is null and p_width_cm is null and p_height_cm is null) then raise exception 'All dimensions must be supplied together'; end if;
  if p_length_cm is not null and (p_length_cm <= 0 or p_length_cm > 2000 or p_width_cm <= 0 or p_width_cm > 2000 or p_height_cm <= 0 or p_height_cm > 2000) then raise exception 'Invalid shipment dimensions'; end if;

  select rc.* into v_rate
  from public.shipment_rate_cards rc
  join public.transport_companies tc on tc.id = rc.carrier_company_id and tc.is_active = true
  where rc.is_active and (rc.valid_until is null or rc.valid_until > now())
    and lower(trim(rc.origin)) = lower(trim(p_origin))
    and lower(trim(rc.destination)) = lower(trim(p_destination))
    and rc.package_type = p_package_type
    and rc.maximum_weight_kg >= p_actual_weight_kg
  order by rc.created_at desc
  limit 1;

  if found then
    v_volume := coalesce(p_length_cm,0) * coalesce(p_width_cm,0) * coalesce(p_height_cm,0);
    if v_rate.volumetric_divisor_cm3_per_kg is not null and v_volume > 0 then
      v_volumetric_weight := v_volume / v_rate.volumetric_divisor_cm3_per_kg;
    end if;
    v_chargeable_weight := greatest(p_actual_weight_kg, v_volumetric_weight);
    v_fee := round(greatest(v_rate.minimum_fee_mru, v_rate.base_fee_mru + v_rate.per_kg_mru * v_chargeable_weight), 2);
    v_status := 'awaiting_carrier';
  else
    v_status := 'awaiting_quote';
  end if;

  insert into public.shipment_requests (
    customer_id, carrier_company_id, rate_card_id, status, origin, destination, package_type, actual_weight_kg,
    length_cm, width_cm, height_cm, chargeable_weight_kg, estimated_fee_mru, service_level,
    sender_name, sender_phone, recipient_name, recipient_phone, origin_landmark, destination_landmark,
    contents_description, pickup_mode, delivery_mode
  ) values (
    auth.uid(), v_rate.carrier_company_id, v_rate.id, v_status, trim(p_origin), trim(p_destination), p_package_type, p_actual_weight_kg,
    p_length_cm, p_width_cm, p_height_cm, v_chargeable_weight, v_fee, p_service_level,
    trim(p_sender_name), trim(p_sender_phone), trim(p_recipient_name), trim(p_recipient_phone),
    trim(p_origin_landmark), trim(p_destination_landmark), trim(p_contents_description), p_pickup_mode, p_delivery_mode
  ) returning id into v_id;

  insert into public.shipment_events(shipment_id, actor_id, from_status, to_status, note)
  values (v_id, auth.uid(), null, v_status,
    case when v_status = 'awaiting_quote' then 'طلب تسعير؛ لا توجد تعرفة منشورة مطابقة' else 'تم إنشاء طلب الشحنة وفق التعرفة المنشورة' end);
  return v_id;
end;
$$;
revoke all on function public.create_shipment_request(text,text,text,numeric,numeric,numeric,numeric,text,text,text,text,text,text,text,text,text,text) from public, anon;
grant execute on function public.create_shipment_request(text,text,text,numeric,numeric,numeric,numeric,text,text,text,text,text,text,text,text,text,text) to authenticated;

create or replace function public.transition_shipment(p_shipment_id uuid, p_status text, p_note text default '')
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_shipment public.shipment_requests%rowtype;
  v_carrier_owner boolean := false;
  v_allowed boolean := false;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_status is null then raise exception 'Target status is required'; end if;
  select * into v_shipment from public.shipment_requests where id = p_shipment_id for update;
  if not found then raise exception 'Shipment not found'; end if;
  select exists (
    select 1 from public.transport_companies tc
    where tc.id = v_shipment.carrier_company_id and public.is_business_owner(tc.business_id)
  ) into v_carrier_owner;

  if v_shipment.status = p_status then
    if v_shipment.customer_id <> auth.uid() and not v_carrier_owner then raise exception 'Forbidden'; end if;
    return p_shipment_id;
  end if;

  if v_shipment.customer_id = auth.uid() then
    v_allowed := v_shipment.status in ('awaiting_quote','awaiting_carrier') and p_status = 'cancelled';
  elsif v_carrier_owner then
    v_allowed := case v_shipment.status
      when 'awaiting_carrier' then p_status = 'accepted'
      when 'accepted' then p_status = 'picked_up'
      when 'picked_up' then p_status in ('in_transit','damaged','lost','disputed')
      when 'in_transit' then p_status in ('at_destination','damaged','lost','disputed')
      when 'at_destination' then p_status in ('out_for_delivery','delivered','returned','disputed')
      when 'out_for_delivery' then p_status in ('delivered','delivery_failed','disputed')
      when 'delivery_failed' then p_status in ('out_for_delivery','returned','disputed')
      when 'damaged' then p_status in ('disputed','returned')
      when 'lost' then p_status = 'disputed'
      when 'disputed' then p_status in ('delivered','returned')
      else false
    end;
  end if;
  if not v_allowed then raise exception 'Forbidden shipment transition'; end if;

  update public.shipment_requests set status = p_status, updated_at = now() where id = p_shipment_id;
  insert into public.shipment_events(shipment_id, actor_id, from_status, to_status, note)
  values (p_shipment_id, auth.uid(), v_shipment.status, p_status, left(coalesce(p_note,''),1000));
  return p_shipment_id;
end;
$$;
revoke all on function public.transition_shipment(uuid,text,text) from public, anon;
grant execute on function public.transition_shipment(uuid,text,text) to authenticated;

create or replace function public.get_shipment_tracking(p_tracking_code text)
returns table (tracking_code text, status text, origin text, destination text, created_at timestamptz, updated_at timestamptz)
language sql stable security definer set search_path = public, pg_temp as $$
  select sr.tracking_code, sr.status, sr.origin, sr.destination, sr.created_at, sr.updated_at
  from public.shipment_requests sr where sr.tracking_code = upper(trim(p_tracking_code)) limit 1;
$$;
revoke all on function public.get_shipment_tracking(text) from public;
grant execute on function public.get_shipment_tracking(text) to anon, authenticated;

comment on table public.shipment_requests is 'Private parcel shipment requests; contact details are not exposed by public tracking.';
comment on table public.shipment_events is 'Shipment status history; writes are restricted to trusted RPCs.';

    or p_recipient_phone is null or regexp_replace(p_recipient_phone, '[[:space:]().-]', '', 'g') !~ '^\\+?[0-9]{7,20}
  if p_origin_landmark is null or char_length(trim(p_origin_landmark)) not between 2 and 240
    or p_destination_landmark is null or char_length(trim(p_destination_landmark)) not between 2 and 240
    or p_contents_description is null or char_length(trim(p_contents_description)) not between 2 and 500 then raise exception 'Invalid shipment details'; end if;
  if (p_length_cm is null or p_width_cm is null or p_height_cm is null)
    and not (p_length_cm is null and p_width_cm is null and p_height_cm is null) then raise exception 'All dimensions must be supplied together'; end if;
  if p_length_cm is not null and (p_length_cm <= 0 or p_length_cm > 2000 or p_width_cm <= 0 or p_width_cm > 2000 or p_height_cm <= 0 or p_height_cm > 2000) then raise exception 'Invalid shipment dimensions'; end if;

  select rc.* into v_rate
  from public.shipment_rate_cards rc
  join public.transport_companies tc on tc.id = rc.carrier_company_id and tc.is_active = true
  where rc.is_active and (rc.valid_until is null or rc.valid_until > now())
    and lower(trim(rc.origin)) = lower(trim(p_origin))
    and lower(trim(rc.destination)) = lower(trim(p_destination))
    and rc.package_type = p_package_type
    and rc.maximum_weight_kg >= p_actual_weight_kg
  order by rc.created_at desc
  limit 1;

  if found then
    v_volume := coalesce(p_length_cm,0) * coalesce(p_width_cm,0) * coalesce(p_height_cm,0);
    if v_rate.volumetric_divisor_cm3_per_kg is not null and v_volume > 0 then
      v_volumetric_weight := v_volume / v_rate.volumetric_divisor_cm3_per_kg;
    end if;
    v_chargeable_weight := greatest(p_actual_weight_kg, v_volumetric_weight);
    v_fee := round(greatest(v_rate.minimum_fee_mru, v_rate.base_fee_mru + v_rate.per_kg_mru * v_chargeable_weight), 2);
    v_status := 'awaiting_carrier';
  else
    v_status := 'awaiting_quote';
  end if;

  insert into public.shipment_requests (
    customer_id, carrier_company_id, rate_card_id, status, origin, destination, package_type, actual_weight_kg,
    length_cm, width_cm, height_cm, chargeable_weight_kg, estimated_fee_mru, service_level,
    sender_name, sender_phone, recipient_name, recipient_phone, origin_landmark, destination_landmark,
    contents_description, pickup_mode, delivery_mode
  ) values (
    auth.uid(), v_rate.carrier_company_id, v_rate.id, v_status, trim(p_origin), trim(p_destination), p_package_type, p_actual_weight_kg,
    p_length_cm, p_width_cm, p_height_cm, v_chargeable_weight, v_fee, p_service_level,
    trim(p_sender_name), trim(p_sender_phone), trim(p_recipient_name), trim(p_recipient_phone),
    trim(p_origin_landmark), trim(p_destination_landmark), trim(p_contents_description), p_pickup_mode, p_delivery_mode
  ) returning id into v_id;

  insert into public.shipment_events(shipment_id, actor_id, from_status, to_status, note)
  values (v_id, auth.uid(), null, v_status,
    case when v_status = 'awaiting_quote' then 'طلب تسعير؛ لا توجد تعرفة منشورة مطابقة' else 'تم إنشاء طلب الشحنة وفق التعرفة المنشورة' end);
  return v_id;
end;
$$;
revoke all on function public.create_shipment_request(text,text,text,numeric,numeric,numeric,numeric,text,text,text,text,text,text,text,text,text,text) from public, anon;
grant execute on function public.create_shipment_request(text,text,text,numeric,numeric,numeric,numeric,text,text,text,text,text,text,text,text,text,text) to authenticated;

create or replace function public.transition_shipment(p_shipment_id uuid, p_status text, p_note text default '')
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_shipment public.shipment_requests%rowtype;
  v_carrier_owner boolean := false;
  v_allowed boolean := false;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_status is null then raise exception 'Target status is required'; end if;
  select * into v_shipment from public.shipment_requests where id = p_shipment_id for update;
  if not found then raise exception 'Shipment not found'; end if;
  select exists (
    select 1 from public.transport_companies tc
    where tc.id = v_shipment.carrier_company_id and public.is_business_owner(tc.business_id)
  ) into v_carrier_owner;

  if v_shipment.status = p_status then
    if v_shipment.customer_id <> auth.uid() and not v_carrier_owner then raise exception 'Forbidden'; end if;
    return p_shipment_id;
  end if;

  if v_shipment.customer_id = auth.uid() then
    v_allowed := v_shipment.status in ('awaiting_quote','awaiting_carrier') and p_status = 'cancelled';
  elsif v_carrier_owner then
    v_allowed := case v_shipment.status
      when 'awaiting_carrier' then p_status = 'accepted'
      when 'accepted' then p_status = 'picked_up'
      when 'picked_up' then p_status in ('in_transit','damaged','lost','disputed')
      when 'in_transit' then p_status in ('at_destination','damaged','lost','disputed')
      when 'at_destination' then p_status in ('out_for_delivery','delivered','returned','disputed')
      when 'out_for_delivery' then p_status in ('delivered','delivery_failed','disputed')
      when 'delivery_failed' then p_status in ('out_for_delivery','returned','disputed')
      when 'damaged' then p_status in ('disputed','returned')
      when 'lost' then p_status = 'disputed'
      when 'disputed' then p_status in ('delivered','returned')
      else false
    end;
  end if;
  if not v_allowed then raise exception 'Forbidden shipment transition'; end if;

  update public.shipment_requests set status = p_status, updated_at = now() where id = p_shipment_id;
  insert into public.shipment_events(shipment_id, actor_id, from_status, to_status, note)
  values (p_shipment_id, auth.uid(), v_shipment.status, p_status, left(coalesce(p_note,''),1000));
  return p_shipment_id;
end;
$$;
revoke all on function public.transition_shipment(uuid,text,text) from public, anon;
grant execute on function public.transition_shipment(uuid,text,text) to authenticated;

create or replace function public.get_shipment_tracking(p_tracking_code text)
returns table (tracking_code text, status text, origin text, destination text, created_at timestamptz, updated_at timestamptz)
language sql stable security definer set search_path = public, pg_temp as $$
  select sr.tracking_code, sr.status, sr.origin, sr.destination, sr.created_at, sr.updated_at
  from public.shipment_requests sr where sr.tracking_code = upper(trim(p_tracking_code)) limit 1;
$$;
revoke all on function public.get_shipment_tracking(text) from public;
grant execute on function public.get_shipment_tracking(text) to anon, authenticated;

comment on table public.shipment_requests is 'Private parcel shipment requests; contact details are not exposed by public tracking.';
comment on table public.shipment_events is 'Shipment status history; writes are restricted to trusted RPCs.';
 then raise exception 'Invalid contact phone'; end if;
  if p_origin_landmark is null or char_length(trim(p_origin_landmark)) not between 2 and 240
    or p_destination_landmark is null or char_length(trim(p_destination_landmark)) not between 2 and 240
    or p_contents_description is null or char_length(trim(p_contents_description)) not between 2 and 500 then raise exception 'Invalid shipment details'; end if;
  if (p_length_cm is null or p_width_cm is null or p_height_cm is null)
    and not (p_length_cm is null and p_width_cm is null and p_height_cm is null) then raise exception 'All dimensions must be supplied together'; end if;
  if p_length_cm is not null and (p_length_cm <= 0 or p_length_cm > 2000 or p_width_cm <= 0 or p_width_cm > 2000 or p_height_cm <= 0 or p_height_cm > 2000) then raise exception 'Invalid shipment dimensions'; end if;

  select rc.* into v_rate
  from public.shipment_rate_cards rc
  join public.transport_companies tc on tc.id = rc.carrier_company_id and tc.is_active = true
  where rc.is_active and (rc.valid_until is null or rc.valid_until > now())
    and lower(trim(rc.origin)) = lower(trim(p_origin))
    and lower(trim(rc.destination)) = lower(trim(p_destination))
    and rc.package_type = p_package_type
    and rc.maximum_weight_kg >= p_actual_weight_kg
  order by rc.created_at desc
  limit 1;

  if found then
    v_volume := coalesce(p_length_cm,0) * coalesce(p_width_cm,0) * coalesce(p_height_cm,0);
    if v_rate.volumetric_divisor_cm3_per_kg is not null and v_volume > 0 then
      v_volumetric_weight := v_volume / v_rate.volumetric_divisor_cm3_per_kg;
    end if;
    v_chargeable_weight := greatest(p_actual_weight_kg, v_volumetric_weight);
    v_fee := round(greatest(v_rate.minimum_fee_mru, v_rate.base_fee_mru + v_rate.per_kg_mru * v_chargeable_weight), 2);
    v_status := 'awaiting_carrier';
  else
    v_status := 'awaiting_quote';
  end if;

  insert into public.shipment_requests (
    customer_id, carrier_company_id, rate_card_id, status, origin, destination, package_type, actual_weight_kg,
    length_cm, width_cm, height_cm, chargeable_weight_kg, estimated_fee_mru, service_level,
    sender_name, sender_phone, recipient_name, recipient_phone, origin_landmark, destination_landmark,
    contents_description, pickup_mode, delivery_mode
  ) values (
    auth.uid(), v_rate.carrier_company_id, v_rate.id, v_status, trim(p_origin), trim(p_destination), p_package_type, p_actual_weight_kg,
    p_length_cm, p_width_cm, p_height_cm, v_chargeable_weight, v_fee, p_service_level,
    trim(p_sender_name), trim(p_sender_phone), trim(p_recipient_name), trim(p_recipient_phone),
    trim(p_origin_landmark), trim(p_destination_landmark), trim(p_contents_description), p_pickup_mode, p_delivery_mode
  ) returning id into v_id;

  insert into public.shipment_events(shipment_id, actor_id, from_status, to_status, note)
  values (v_id, auth.uid(), null, v_status,
    case when v_status = 'awaiting_quote' then 'طلب تسعير؛ لا توجد تعرفة منشورة مطابقة' else 'تم إنشاء طلب الشحنة وفق التعرفة المنشورة' end);
  return v_id;
end;
$$;
revoke all on function public.create_shipment_request(text,text,text,numeric,numeric,numeric,numeric,text,text,text,text,text,text,text,text,text,text) from public, anon;
grant execute on function public.create_shipment_request(text,text,text,numeric,numeric,numeric,numeric,text,text,text,text,text,text,text,text,text,text) to authenticated;

create or replace function public.transition_shipment(p_shipment_id uuid, p_status text, p_note text default '')
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_shipment public.shipment_requests%rowtype;
  v_carrier_owner boolean := false;
  v_allowed boolean := false;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_status is null then raise exception 'Target status is required'; end if;
  select * into v_shipment from public.shipment_requests where id = p_shipment_id for update;
  if not found then raise exception 'Shipment not found'; end if;
  select exists (
    select 1 from public.transport_companies tc
    where tc.id = v_shipment.carrier_company_id and public.is_business_owner(tc.business_id)
  ) into v_carrier_owner;

  if v_shipment.status = p_status then
    if v_shipment.customer_id <> auth.uid() and not v_carrier_owner then raise exception 'Forbidden'; end if;
    return p_shipment_id;
  end if;

  if v_shipment.customer_id = auth.uid() then
    v_allowed := v_shipment.status in ('awaiting_quote','awaiting_carrier') and p_status = 'cancelled';
  elsif v_carrier_owner then
    v_allowed := case v_shipment.status
      when 'awaiting_carrier' then p_status = 'accepted'
      when 'accepted' then p_status = 'picked_up'
      when 'picked_up' then p_status in ('in_transit','damaged','lost','disputed')
      when 'in_transit' then p_status in ('at_destination','damaged','lost','disputed')
      when 'at_destination' then p_status in ('out_for_delivery','delivered','returned','disputed')
      when 'out_for_delivery' then p_status in ('delivered','delivery_failed','disputed')
      when 'delivery_failed' then p_status in ('out_for_delivery','returned','disputed')
      when 'damaged' then p_status in ('disputed','returned')
      when 'lost' then p_status = 'disputed'
      when 'disputed' then p_status in ('delivered','returned')
      else false
    end;
  end if;
  if not v_allowed then raise exception 'Forbidden shipment transition'; end if;

  update public.shipment_requests set status = p_status, updated_at = now() where id = p_shipment_id;
  insert into public.shipment_events(shipment_id, actor_id, from_status, to_status, note)
  values (p_shipment_id, auth.uid(), v_shipment.status, p_status, left(coalesce(p_note,''),1000));
  return p_shipment_id;
end;
$$;
revoke all on function public.transition_shipment(uuid,text,text) from public, anon;
grant execute on function public.transition_shipment(uuid,text,text) to authenticated;

create or replace function public.get_shipment_tracking(p_tracking_code text)
returns table (tracking_code text, status text, origin text, destination text, created_at timestamptz, updated_at timestamptz)
language sql stable security definer set search_path = public, pg_temp as $$
  select sr.tracking_code, sr.status, sr.origin, sr.destination, sr.created_at, sr.updated_at
  from public.shipment_requests sr where sr.tracking_code = upper(trim(p_tracking_code)) limit 1;
$$;
revoke all on function public.get_shipment_tracking(text) from public;
grant execute on function public.get_shipment_tracking(text) to anon, authenticated;

comment on table public.shipment_requests is 'Private parcel shipment requests; contact details are not exposed by public tracking.';
comment on table public.shipment_events is 'Shipment status history; writes are restricted to trusted RPCs.';

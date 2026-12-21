create extension if not exists btree_gist;
create type public.operation_type as enum ('order','appointment','rental','trip');
create type public.operation_status as enum ('created','pending','confirmed','paid','in_progress','completed','cancelled','refunded','disputed');

create table public.products (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  category_id uuid references public.categories(id) on delete set null,
  name text not null check (char_length(name) between 2 and 160),
  description text not null default '' check (char_length(description) <= 3000),
  price_mru numeric(14,2) not null check (price_mru >= 0),
  compare_at_price_mru numeric(14,2) check (compare_at_price_mru >= price_mru),
  stock integer not null default 0 check (stock >= 0),
  image_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, insert, update on public.products to anon, authenticated;
grant all on public.products to service_role;
alter table public.products enable row level security;
create index products_store_idx on public.products(store_id, created_at desc);
create index products_category_idx on public.products(category_id);
create index products_search_idx on public.products(name);
create policy "Public active products" on public.products for select to anon using (is_active = true);
create policy "Owners and public read products" on public.products for select to authenticated using (is_active = true or exists (select 1 from public.stores s where s.id = store_id and (select public.is_business_owner(s.business_id))));
create policy "Owners create products" on public.products for insert to authenticated with check (exists (select 1 from public.stores s where s.id = store_id and (select public.is_business_owner(s.business_id))));
create policy "Owners update products" on public.products for update to authenticated using (exists (select 1 from public.stores s where s.id = store_id and (select public.is_business_owner(s.business_id)))) with check (exists (select 1 from public.stores s where s.id = store_id and (select public.is_business_owner(s.business_id))));

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique default ('TM-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10))),
  store_id uuid not null references public.stores(id) on delete restrict,
  customer_id uuid not null references public.profiles(id) on delete restrict,
  status public.operation_status not null default 'pending',
  payment_method text not null default 'cash_on_delivery' check (payment_method in ('cash_on_delivery')),
  payment_status text not null default 'pending' check (payment_status in ('pending','collected','refunded')),
  total_mru numeric(14,2) not null default 0 check (total_mru >= 0),
  delivery_address text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select on public.orders to authenticated;
grant all on public.orders to service_role;
alter table public.orders enable row level security;
create index orders_customer_idx on public.orders(customer_id, created_at desc);
create index orders_store_idx on public.orders(store_id, created_at desc);
create policy "Customers and store owners read orders" on public.orders for select to authenticated using (customer_id = (select auth.uid()) or exists (select 1 from public.stores s where s.id = store_id and (select public.is_business_owner(s.business_id))));

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete restrict,
  product_name text not null,
  unit_price_mru numeric(14,2) not null check (unit_price_mru >= 0),
  quantity integer not null check (quantity > 0),
  unique(order_id, product_id)
);
grant select on public.order_items to authenticated;
grant all on public.order_items to service_role;
alter table public.order_items enable row level security;
create index order_items_order_idx on public.order_items(order_id);
create index order_items_product_idx on public.order_items(product_id);
create policy "Order participants read items" on public.order_items for select to authenticated using (exists (select 1 from public.orders o where o.id = order_id and (o.customer_id = (select auth.uid()) or exists (select 1 from public.stores s where s.id = o.store_id and (select public.is_business_owner(s.business_id))))));

create table public.services (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  category_id uuid references public.categories(id) on delete set null,
  name text not null check (char_length(name) between 2 and 160),
  description text not null default '' check (char_length(description) <= 3000),
  price_mru numeric(14,2) not null check (price_mru >= 0),
  duration_minutes integer not null default 60 check (duration_minutes between 15 and 1440),
  city text not null default '',
  image_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
grant select, insert, update on public.services to anon, authenticated;
grant all on public.services to service_role;
alter table public.services enable row level security;
create index services_business_idx on public.services(business_id);
create index services_category_idx on public.services(category_id);
create policy "Public active services" on public.services for select to anon using (is_active = true);
create policy "Owners and public read services" on public.services for select to authenticated using (is_active = true or (select public.is_business_owner(business_id)));
create policy "Owners create services" on public.services for insert to authenticated with check ((select public.is_business_owner(business_id)));
create policy "Owners update services" on public.services for update to authenticated using ((select public.is_business_owner(business_id))) with check ((select public.is_business_owner(business_id)));

create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  service_id uuid not null references public.services(id) on delete restrict,
  customer_id uuid not null references public.profiles(id) on delete restrict,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status public.operation_status not null default 'pending',
  price_mru numeric(14,2) not null check (price_mru >= 0),
  notes text not null default '',
  created_at timestamptz not null default now(),
  constraint valid_appointment_time check (ends_at > starts_at),
  constraint no_overlapping_appointments exclude using gist (service_id with =, tstzrange(starts_at, ends_at, '[)') with &&) where (status in ('pending','confirmed','paid','in_progress'))
);
grant select on public.appointments to authenticated;
grant all on public.appointments to service_role;
alter table public.appointments enable row level security;
create index appointments_customer_idx on public.appointments(customer_id, created_at desc);
create index appointments_service_idx on public.appointments(service_id, starts_at);
create policy "Appointment participants read" on public.appointments for select to authenticated using (customer_id = (select auth.uid()) or exists (select 1 from public.services s where s.id = service_id and (select public.is_business_owner(s.business_id))));

create table public.rental_items (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  category_id uuid references public.categories(id) on delete set null,
  name text not null check (char_length(name) between 2 and 160),
  description text not null default '',
  price_per_day_mru numeric(14,2) not null check (price_per_day_mru >= 0),
  deposit_mru numeric(14,2) not null default 0 check (deposit_mru >= 0),
  city text not null default '',
  image_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
grant select, insert, update on public.rental_items to anon, authenticated;
grant all on public.rental_items to service_role;
alter table public.rental_items enable row level security;
create index rental_items_business_idx on public.rental_items(business_id);
create index rental_items_category_idx on public.rental_items(category_id);
create policy "Public active rental items" on public.rental_items for select to anon using (is_active = true);
create policy "Owners and public read rental items" on public.rental_items for select to authenticated using (is_active = true or (select public.is_business_owner(business_id)));
create policy "Owners create rental items" on public.rental_items for insert to authenticated with check ((select public.is_business_owner(business_id)));
create policy "Owners update rental items" on public.rental_items for update to authenticated using ((select public.is_business_owner(business_id))) with check ((select public.is_business_owner(business_id)));

create table public.rental_bookings (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.rental_items(id) on delete restrict,
  customer_id uuid not null references public.profiles(id) on delete restrict,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status public.operation_status not null default 'pending',
  total_mru numeric(14,2) not null check (total_mru >= 0),
  deposit_mru numeric(14,2) not null default 0 check (deposit_mru >= 0),
  created_at timestamptz not null default now(),
  constraint valid_rental_time check (ends_at > starts_at),
  constraint no_overlapping_rentals exclude using gist (item_id with =, tstzrange(starts_at, ends_at, '[)') with &&) where (status in ('pending','confirmed','paid','in_progress'))
);
grant select on public.rental_bookings to authenticated;
grant all on public.rental_bookings to service_role;
alter table public.rental_bookings enable row level security;
create index rental_bookings_customer_idx on public.rental_bookings(customer_id, created_at desc);
create index rental_bookings_item_idx on public.rental_bookings(item_id, starts_at);
create policy "Rental participants read" on public.rental_bookings for select to authenticated using (customer_id = (select auth.uid()) or exists (select 1 from public.rental_items r where r.id = item_id and (select public.is_business_owner(r.business_id))));

create table public.transport_companies (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null unique references public.businesses(id) on delete cascade,
  license_number text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
grant select, insert, update on public.transport_companies to anon, authenticated;
grant all on public.transport_companies to service_role;
alter table public.transport_companies enable row level security;
create policy "Public active transport companies" on public.transport_companies for select to anon using (is_active = true);
create policy "Owners and public read transport companies" on public.transport_companies for select to authenticated using (is_active = true or (select public.is_business_owner(business_id)));
create policy "Owners create transport companies" on public.transport_companies for insert to authenticated with check ((select public.is_business_owner(business_id)));
create policy "Owners update transport companies" on public.transport_companies for update to authenticated using ((select public.is_business_owner(business_id))) with check ((select public.is_business_owner(business_id)));

create table public.vehicles (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.transport_companies(id) on delete cascade,
  registration_number text not null unique,
  vehicle_type text not null default 'bus',
  capacity integer not null check (capacity between 1 and 100),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
grant select, insert, update on public.vehicles to authenticated;
grant all on public.vehicles to service_role;
alter table public.vehicles enable row level security;
create index vehicles_company_idx on public.vehicles(company_id);
create policy "Company owners read vehicles" on public.vehicles for select to authenticated using (exists (select 1 from public.transport_companies t where t.id = company_id and (select public.is_business_owner(t.business_id))));
create policy "Company owners create vehicles" on public.vehicles for insert to authenticated with check (exists (select 1 from public.transport_companies t where t.id = company_id and (select public.is_business_owner(t.business_id))));
create policy "Company owners update vehicles" on public.vehicles for update to authenticated using (exists (select 1 from public.transport_companies t where t.id = company_id and (select public.is_business_owner(t.business_id)))) with check (exists (select 1 from public.transport_companies t where t.id = company_id and (select public.is_business_owner(t.business_id))));

create table public.drivers (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.transport_companies(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete set null,
  full_name text not null,
  license_number text not null unique,
  is_verified boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
grant select, insert, update on public.drivers to authenticated;
grant all on public.drivers to service_role;
alter table public.drivers enable row level security;
create index drivers_company_idx on public.drivers(company_id);
create index drivers_user_idx on public.drivers(user_id);
create policy "Company owners read drivers" on public.drivers for select to authenticated using (exists (select 1 from public.transport_companies t where t.id = company_id and (select public.is_business_owner(t.business_id))));
create policy "Company owners create drivers" on public.drivers for insert to authenticated with check (exists (select 1 from public.transport_companies t where t.id = company_id and (select public.is_business_owner(t.business_id))));
create policy "Company owners update drivers" on public.drivers for update to authenticated using (exists (select 1 from public.transport_companies t where t.id = company_id and (select public.is_business_owner(t.business_id)))) with check (exists (select 1 from public.transport_companies t where t.id = company_id and (select public.is_business_owner(t.business_id))));

create table public.routes (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.transport_companies(id) on delete cascade,
  origin text not null,
  destination text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique(company_id, origin, destination),
  constraint different_route_cities check (origin <> destination)
);
grant select, insert, update on public.routes to authenticated;
grant all on public.routes to service_role;
alter table public.routes enable row level security;
create index routes_company_idx on public.routes(company_id);
create policy "Company owners read routes" on public.routes for select to authenticated using (exists (select 1 from public.transport_companies t where t.id = company_id and (select public.is_business_owner(t.business_id))));
create policy "Company owners create routes" on public.routes for insert to authenticated with check (exists (select 1 from public.transport_companies t where t.id = company_id and (select public.is_business_owner(t.business_id))));
create policy "Company owners update routes" on public.routes for update to authenticated using (exists (select 1 from public.transport_companies t where t.id = company_id and (select public.is_business_owner(t.business_id)))) with check (exists (select 1 from public.transport_companies t where t.id = company_id and (select public.is_business_owner(t.business_id))));

create table public.trips (
  id uuid primary key default gen_random_uuid(),
  route_id uuid not null references public.routes(id) on delete restrict,
  vehicle_id uuid not null references public.vehicles(id) on delete restrict,
  driver_id uuid references public.drivers(id) on delete restrict,
  departure_at timestamptz not null,
  arrival_at timestamptz,
  price_mru numeric(14,2) not null check (price_mru >= 0),
  seats_available integer not null check (seats_available >= 0),
  status text not null default 'scheduled' check (status in ('scheduled','boarding','departed','completed','cancelled')),
  created_at timestamptz not null default now(),
  constraint valid_trip_time check (arrival_at is null or arrival_at > departure_at)
);
grant select, insert, update on public.trips to anon, authenticated;
grant all on public.trips to service_role;
alter table public.trips enable row level security;
create index trips_route_idx on public.trips(route_id, departure_at);
create index trips_vehicle_idx on public.trips(vehicle_id);
create index trips_driver_idx on public.trips(driver_id);
create policy "Public scheduled trips" on public.trips for select to anon using (status = 'scheduled');
create policy "Public and owners read trips" on public.trips for select to authenticated using (status = 'scheduled' or exists (select 1 from public.routes r join public.transport_companies t on t.id = r.company_id where r.id = route_id and (select public.is_business_owner(t.business_id))));
create policy "Company owners create trips" on public.trips for insert to authenticated with check (exists (select 1 from public.routes r join public.transport_companies t on t.id = r.company_id where r.id = route_id and (select public.is_business_owner(t.business_id))));
create policy "Company owners update trips" on public.trips for update to authenticated using (exists (select 1 from public.routes r join public.transport_companies t on t.id = r.company_id where r.id = route_id and (select public.is_business_owner(t.business_id)))) with check (exists (select 1 from public.routes r join public.transport_companies t on t.id = r.company_id where r.id = route_id and (select public.is_business_owner(t.business_id))));

create table public.trip_bookings (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete restrict,
  customer_id uuid not null references public.profiles(id) on delete restrict,
  seat_number integer not null check (seat_number > 0),
  passenger_name text not null,
  status public.operation_status not null default 'confirmed',
  price_mru numeric(14,2) not null check (price_mru >= 0),
  checked_in_at timestamptz,
  created_at timestamptz not null default now()
);
grant select on public.trip_bookings to authenticated;
grant all on public.trip_bookings to service_role;
alter table public.trip_bookings enable row level security;
create index trip_bookings_customer_idx on public.trip_bookings(customer_id, created_at desc);
create index trip_bookings_trip_idx on public.trip_bookings(trip_id);
create unique index one_active_passenger_per_seat on public.trip_bookings(trip_id, seat_number) where status not in ('cancelled','refunded');
create policy "Trip participants read bookings" on public.trip_bookings for select to authenticated using (customer_id = (select auth.uid()) or exists (select 1 from public.trips tr join public.routes r on r.id = tr.route_id join public.transport_companies t on t.id = r.company_id where tr.id = trip_id and (select public.is_business_owner(t.business_id))));

create table public.operations (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique default ('OP-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12))),
  operation_type public.operation_type not null,
  source_id uuid not null,
  customer_id uuid not null references public.profiles(id) on delete restrict,
  business_id uuid references public.businesses(id) on delete restrict,
  amount_mru numeric(14,2) not null check (amount_mru >= 0),
  currency text not null default 'MRU' check (currency = 'MRU'),
  status public.operation_status not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(operation_type, source_id)
);
grant select on public.operations to authenticated;
grant all on public.operations to service_role;
alter table public.operations enable row level security;
create index operations_customer_idx on public.operations(customer_id, created_at desc);
create index operations_business_idx on public.operations(business_id, created_at desc);
create policy "Operation participants read" on public.operations for select to authenticated using (customer_id = (select auth.uid()) or (select public.is_business_owner(business_id)));

create table public.operation_events (
  id uuid primary key default gen_random_uuid(),
  operation_id uuid not null references public.operations(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  from_status public.operation_status,
  to_status public.operation_status not null,
  note text not null default '',
  created_at timestamptz not null default now()
);
grant select on public.operation_events to authenticated;
grant all on public.operation_events to service_role;
alter table public.operation_events enable row level security;
create index operation_events_operation_idx on public.operation_events(operation_id, created_at desc);
create policy "Operation participants read events" on public.operation_events for select to authenticated using (exists (select 1 from public.operations o where o.id = operation_id and (o.customer_id = (select auth.uid()) or (select public.is_business_owner(o.business_id)))));

create table public.loyalty_accounts (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  available_points integer not null default 0 check (available_points >= 0),
  pending_points integer not null default 0 check (pending_points >= 0),
  redeemed_points integer not null default 0 check (redeemed_points >= 0),
  updated_at timestamptz not null default now()
);
grant select on public.loyalty_accounts to authenticated;
grant all on public.loyalty_accounts to service_role;
alter table public.loyalty_accounts enable row level security;
create policy "Users read own loyalty" on public.loyalty_accounts for select to authenticated using (user_id = (select auth.uid()));

create table public.loyalty_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete restrict,
  operation_id uuid references public.operations(id) on delete restrict,
  points integer not null,
  kind text not null check (kind in ('earned','reversed','redeemed','referral','campaign','adjustment')),
  description text not null default '',
  created_at timestamptz not null default now(),
  unique(operation_id, kind)
);
grant select on public.loyalty_transactions to authenticated;
grant all on public.loyalty_transactions to service_role;
alter table public.loyalty_transactions enable row level security;
create index loyalty_transactions_user_idx on public.loyalty_transactions(user_id, created_at desc);
create policy "Users read own loyalty transactions" on public.loyalty_transactions for select to authenticated using (user_id = (select auth.uid()));

create table public.reward_rules (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  operation_type public.operation_type,
  points integer not null check (points > 0),
  minimum_amount_mru numeric(14,2) not null default 0 check (minimum_amount_mru >= 0),
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
grant select on public.reward_rules to authenticated;
grant all on public.reward_rules to service_role;
alter table public.reward_rules enable row level security;
create policy "Authenticated users read active reward rules" on public.reward_rules for select to authenticated using (is_active = true);

create table public.referrals (
  id uuid primary key default gen_random_uuid(),
  referrer_id uuid not null references public.profiles(id) on delete cascade,
  referee_id uuid not null unique references public.profiles(id) on delete cascade,
  qualified_operation_id uuid unique references public.operations(id) on delete set null,
  status text not null default 'registered' check (status in ('registered','qualified','rejected','suspended')),
  created_at timestamptz not null default now(),
  qualified_at timestamptz,
  constraint no_self_referral check (referrer_id <> referee_id)
);
grant select on public.referrals to authenticated;
grant all on public.referrals to service_role;
alter table public.referrals enable row level security;
create index referrals_referrer_idx on public.referrals(referrer_id, created_at desc);
create policy "Referral participants read" on public.referrals for select to authenticated using (referrer_id = (select auth.uid()) or referee_id = (select auth.uid()));

create or replace function public.create_operation_event()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.operation_events(operation_id, actor_id, from_status, to_status) values (new.id, auth.uid(), null, new.status);
  insert into public.loyalty_accounts(user_id) values (new.customer_id) on conflict (user_id) do nothing;
  return new;
end;
$$;
create trigger operation_created after insert on public.operations for each row execute function public.create_operation_event();

create or replace function public.award_completed_operation()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_points integer;
begin
  if new.status = 'completed' and old.status is distinct from 'completed' then
    select r.points into v_points from public.reward_rules r where r.is_active and (r.operation_type = new.operation_type or r.operation_type is null) and new.amount_mru >= r.minimum_amount_mru and r.starts_at <= now() and (r.ends_at is null or r.ends_at > now()) order by r.points desc limit 1;
    if v_points is not null then
      insert into public.loyalty_accounts(user_id) values (new.customer_id) on conflict (user_id) do nothing;
      insert into public.loyalty_transactions(user_id, operation_id, points, kind, description) values (new.customer_id, new.id, v_points, 'earned', 'مكافأة عملية مكتملة');
      update public.loyalty_accounts set available_points = available_points + v_points, updated_at = now() where user_id = new.customer_id;
    end if;
  elsif old.status = 'completed' and new.status in ('cancelled','refunded','disputed') then
    select l.points into v_points from public.loyalty_transactions l where l.operation_id = new.id and l.kind = 'earned';
    if v_points is not null then
      update public.loyalty_accounts set available_points = greatest(0, available_points - v_points), updated_at = now() where user_id = new.customer_id;
      insert into public.loyalty_transactions(user_id, operation_id, points, kind, description) values (new.customer_id, new.id, -v_points, 'reversed', 'عكس نقاط عملية ملغاة أو مستردة') on conflict (operation_id, kind) do nothing;
    end if;
  end if;
  return new;
end;
$$;
create trigger operation_reward after update of status on public.operations for each row execute function public.award_completed_operation();

create or replace function public.place_order(p_store_id uuid, p_items jsonb, p_delivery_address text default '', p_notes text default '')
returns uuid language plpgsql security definer set search_path = public as $$
declare v_order_id uuid; v_item jsonb; v_product record; v_quantity integer; v_total numeric(14,2) := 0;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > 50 then raise exception 'Invalid order items'; end if;
  insert into public.orders(store_id, customer_id, delivery_address, notes) values (p_store_id, auth.uid(), left(p_delivery_address, 500), left(p_notes, 1000)) returning id into v_order_id;
  for v_item in select * from jsonb_array_elements(p_items) loop
    v_quantity := coalesce((v_item->>'quantity')::integer, 0);
    if v_quantity < 1 or v_quantity > 100 then raise exception 'Invalid quantity'; end if;
    select * into v_product from public.products where id = (v_item->>'product_id')::uuid and store_id = p_store_id and is_active = true for update;
    if not found then raise exception 'Product unavailable'; end if;
    if v_product.stock < v_quantity then raise exception 'Insufficient stock for %', v_product.name; end if;
    insert into public.order_items(order_id, product_id, product_name, unit_price_mru, quantity) values (v_order_id, v_product.id, v_product.name, v_product.price_mru, v_quantity);
    update public.products set stock = stock - v_quantity, updated_at = now() where id = v_product.id;
    v_total := v_total + v_product.price_mru * v_quantity;
  end loop;
  update public.orders set total_mru = v_total where id = v_order_id;
  insert into public.operations(operation_type, source_id, customer_id, business_id, amount_mru, status) select 'order', v_order_id, auth.uid(), s.business_id, v_total, 'pending' from public.stores s where s.id = p_store_id;
  return v_order_id;
end;
$$;
revoke execute on function public.place_order(uuid, jsonb, text, text) from public, anon;
grant execute on function public.place_order(uuid, jsonb, text, text) to authenticated;

create or replace function public.book_appointment(p_service_id uuid, p_starts_at timestamptz, p_notes text default '')
returns uuid language plpgsql security definer set search_path = public as $$
declare v_service record; v_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_starts_at <= now() then raise exception 'Appointment must be in the future'; end if;
  select * into v_service from public.services where id = p_service_id and is_active = true;
  if not found then raise exception 'Service unavailable'; end if;
  insert into public.appointments(service_id, customer_id, starts_at, ends_at, price_mru, notes) values (p_service_id, auth.uid(), p_starts_at, p_starts_at + make_interval(mins => v_service.duration_minutes), v_service.price_mru, left(p_notes, 1000)) returning id into v_id;
  insert into public.operations(operation_type, source_id, customer_id, business_id, amount_mru, status) values ('appointment', v_id, auth.uid(), v_service.business_id, v_service.price_mru, 'pending');
  return v_id;
end;
$$;
revoke execute on function public.book_appointment(uuid, timestamptz, text) from public, anon;
grant execute on function public.book_appointment(uuid, timestamptz, text) to authenticated;

create or replace function public.book_rental(p_item_id uuid, p_starts_at timestamptz, p_ends_at timestamptz)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_item record; v_id uuid; v_days integer; v_total numeric(14,2);
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_starts_at <= now() or p_ends_at <= p_starts_at then raise exception 'Invalid rental dates'; end if;
  select * into v_item from public.rental_items where id = p_item_id and is_active = true;
  if not found then raise exception 'Rental item unavailable'; end if;
  v_days := greatest(1, ceil(extract(epoch from (p_ends_at - p_starts_at)) / 86400.0)::integer);
  v_total := v_days * v_item.price_per_day_mru;
  insert into public.rental_bookings(item_id, customer_id, starts_at, ends_at, total_mru, deposit_mru) values (p_item_id, auth.uid(), p_starts_at, p_ends_at, v_total, v_item.deposit_mru) returning id into v_id;
  insert into public.operations(operation_type, source_id, customer_id, business_id, amount_mru, status) values ('rental', v_id, auth.uid(), v_item.business_id, v_total, 'pending');
  return v_id;
end;
$$;
revoke execute on function public.book_rental(uuid, timestamptz, timestamptz) from public, anon;
grant execute on function public.book_rental(uuid, timestamptz, timestamptz) to authenticated;

create or replace function public.book_trip(p_trip_id uuid, p_seat_number integer, p_passenger_name text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_trip record; v_business_id uuid; v_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if char_length(trim(p_passenger_name)) < 2 then raise exception 'Passenger name required'; end if;
  select * into v_trip from public.trips where id = p_trip_id for update;
  if not found or v_trip.status <> 'scheduled' or v_trip.departure_at <= now() then raise exception 'Trip unavailable'; end if;
  select t.business_id into v_business_id from public.routes r join public.transport_companies t on t.id = r.company_id where r.id = v_trip.route_id;
  select capacity into v_trip.seats_available from public.vehicles where id = v_trip.vehicle_id;
  if p_seat_number < 1 or p_seat_number > v_trip.seats_available then raise exception 'Invalid seat'; end if;
  select seats_available into v_trip.seats_available from public.trips where id = p_trip_id;
  if v_trip.seats_available < 1 then raise exception 'No seats available'; end if;
  insert into public.trip_bookings(trip_id, customer_id, seat_number, passenger_name, price_mru) values (p_trip_id, auth.uid(), p_seat_number, left(trim(p_passenger_name), 120), v_trip.price_mru) returning id into v_id;
  update public.trips set seats_available = seats_available - 1 where id = p_trip_id;
  insert into public.operations(operation_type, source_id, customer_id, business_id, amount_mru, status) values ('trip', v_id, auth.uid(), v_business_id, v_trip.price_mru, 'confirmed');
  return v_id;
end;
$$;
revoke execute on function public.book_trip(uuid, integer, text) from public, anon;
grant execute on function public.book_trip(uuid, integer, text) to authenticated;

create index profiles_referred_by_idx on public.profiles(referred_by);
create index stores_category_idx on public.stores(category_id);

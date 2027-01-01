-- Additive, query-driven indexes for the public catalogue and operational inboxes.
-- No rows are changed. Partial indexes keep write/storage overhead bounded.
create extension if not exists pg_trgm with schema extensions;

-- The qualified-operation FK is already covered by its existing unique partial index.
-- Index the financial review queue instead.
create index if not exists point_redemptions_status_created_idx
  on public.point_redemptions (status, created_at desc, id desc);

-- Contains-search used by the public catalogue (ILIKE '%term%').
create index if not exists products_name_trgm_idx
  on public.products using gin (name extensions.gin_trgm_ops);
create index if not exists services_name_trgm_idx
  on public.services using gin (name extensions.gin_trgm_ops);
create index if not exists rental_items_name_trgm_idx
  on public.rental_items using gin (name extensions.gin_trgm_ops);

-- Active catalogue ordering and category/store/business filters.
create index if not exists products_active_created_idx
  on public.products (created_at desc, id desc) where is_active = true;
create index if not exists products_active_category_created_idx
  on public.products (category_id, created_at desc, id desc) where is_active = true;
create index if not exists products_active_store_created_idx
  on public.products (store_id, created_at desc, id desc) where is_active = true;

create index if not exists services_active_created_idx
  on public.services (created_at desc, id desc) where is_active = true;
create index if not exists services_active_category_created_idx
  on public.services (category_id, created_at desc, id desc) where is_active = true;
create index if not exists services_active_city_created_idx
  on public.services (city, created_at desc, id desc) where is_active = true;

create index if not exists rental_items_active_created_idx
  on public.rental_items (created_at desc, id desc) where is_active = true;
create index if not exists rental_items_active_category_created_idx
  on public.rental_items (category_id, created_at desc, id desc) where is_active = true;
create index if not exists rental_items_active_city_created_idx
  on public.rental_items (city, created_at desc, id desc) where is_active = true;

-- Upcoming transport departures.
create index if not exists trips_scheduled_departure_idx
  on public.trips (departure_at, id) where status = 'scheduled';
create index if not exists trips_scheduled_route_departure_idx
  on public.trips (route_id, departure_at, id) where status = 'scheduled';

-- Customer and merchant operation histories, ordered newest first.
create index if not exists orders_customer_status_created_idx
  on public.orders (customer_id, status, created_at desc, id desc);
create index if not exists orders_store_status_created_idx
  on public.orders (store_id, status, created_at desc, id desc);
create index if not exists operations_customer_status_created_idx
  on public.operations (customer_id, status, created_at desc, id desc);
create index if not exists operations_business_status_created_idx
  on public.operations (business_id, status, created_at desc, id desc)
  where business_id is not null;

-- Support team's operational queue.
create index if not exists support_tickets_status_created_idx
  on public.support_tickets (status, created_at desc, id desc);

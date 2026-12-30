create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  operation_id uuid references public.operations(id) on delete cascade,
  title text not null,
  body text not null default '',
  kind text not null default 'operation' check (kind in ('account','operation','loyalty','referral','verification')),
  read_at timestamptz,
  created_at timestamptz not null default now()
);
grant select on public.notifications to authenticated;
grant all on public.notifications to service_role;
alter table public.notifications enable row level security;
create index notifications_user_idx on public.notifications(user_id, created_at desc);
create index notifications_operation_idx on public.notifications(operation_id);
create policy "Users read own notifications" on public.notifications for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.mark_notification_read(p_notification_id uuid)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  update public.notifications set read_at = now() where id = p_notification_id and user_id = auth.uid() and read_at is null;
  return found;
end;
$$;
revoke execute on function public.mark_notification_read(uuid) from public, anon;
grant execute on function public.mark_notification_read(uuid) to authenticated;

create or replace function public.create_operation_event()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.operation_events(operation_id, actor_id, from_status, to_status) values (new.id, auth.uid(), null, new.status);
  insert into public.loyalty_accounts(user_id) values (new.customer_id) on conflict (user_id) do nothing;
  insert into public.notifications(user_id, operation_id, title, body) values (new.customer_id, new.id, 'تم تسجيل عمليتك', 'المرجع: ' || new.reference);
  return new;
end;
$$;

create or replace function public.transition_operation(p_operation_id uuid, p_status public.operation_status, p_note text default '')
returns uuid language plpgsql security definer set search_path = public as $$
declare v_operation record; v_is_owner boolean;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select * into v_operation from public.operations where id = p_operation_id for update;
  if not found then raise exception 'Operation not found'; end if;
  v_is_owner := v_operation.business_id is not null and public.is_business_owner(v_operation.business_id);
  if not v_is_owner then
    if v_operation.customer_id <> auth.uid() or p_status <> 'cancelled' or v_operation.status not in ('pending','confirmed') then raise exception 'Forbidden transition'; end if;
  else
    if v_operation.status in ('cancelled','refunded') then raise exception 'Operation is closed'; end if;
    if v_operation.status = 'completed' and p_status not in ('refunded','disputed') then raise exception 'Completed operation cannot move backwards'; end if;
    if p_status = 'completed' and v_operation.status not in ('confirmed','paid','in_progress') then raise exception 'Operation must be confirmed or in progress before completion'; end if;
  end if;
  if v_operation.status = p_status then return p_operation_id; end if;
  update public.operations set status = p_status, updated_at = now() where id = p_operation_id;
  insert into public.operation_events(operation_id, actor_id, from_status, to_status, note) values (p_operation_id, auth.uid(), v_operation.status, p_status, left(p_note, 1000));
  insert into public.notifications(user_id, operation_id, title, body) values (v_operation.customer_id, p_operation_id, 'تم تحديث حالة عمليتك', 'الحالة الجديدة: ' || p_status::text || ' — ' || v_operation.reference);
  if v_operation.operation_type = 'order' then
    update public.orders set status = p_status, updated_at = now() where id = v_operation.source_id;
    if p_status in ('cancelled','refunded') then update public.products p set stock = p.stock + oi.quantity, updated_at = now() from public.order_items oi where oi.order_id = v_operation.source_id and oi.product_id = p.id; end if;
  elsif v_operation.operation_type = 'appointment' then update public.appointments set status = p_status where id = v_operation.source_id;
  elsif v_operation.operation_type = 'rental' then update public.rental_bookings set status = p_status where id = v_operation.source_id;
  elsif v_operation.operation_type = 'trip' then
    update public.trip_bookings set status = p_status where id = v_operation.source_id;
    if p_status in ('cancelled','refunded') then update public.trips set seats_available = seats_available + 1 where id = (select trip_id from public.trip_bookings where id = v_operation.source_id); end if;
  end if;
  return p_operation_id;
end;
$$;

create or replace function public.validate_trip_assets()
returns trigger language plpgsql set search_path = public as $$
declare v_route_company uuid; v_vehicle record; v_driver_company uuid;
begin
  select company_id into v_route_company from public.routes where id = new.route_id;
  select * into v_vehicle from public.vehicles where id = new.vehicle_id;
  if not found or v_vehicle.company_id <> v_route_company then raise exception 'Vehicle and route must belong to the same company'; end if;
  if new.driver_id is not null then select company_id into v_driver_company from public.drivers where id = new.driver_id; if v_driver_company <> v_route_company then raise exception 'Driver and route must belong to the same company'; end if; end if;
  if new.seats_available > v_vehicle.capacity then raise exception 'Available seats exceed vehicle capacity'; end if;
  return new;
end;
$$;
create trigger validate_trip_assets_before_write before insert or update on public.trips for each row execute function public.validate_trip_assets();

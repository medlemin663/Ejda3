create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_referrer uuid;
begin
  if coalesce(new.raw_user_meta_data->>'referral_code', '') <> '' then
    select id into v_referrer from public.profiles where referral_code = upper(new.raw_user_meta_data->>'referral_code') and id <> new.id;
  end if;
  insert into public.profiles (id, full_name, phone, city, referred_by, terms_accepted_at)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', ''), coalesce(new.phone, new.raw_user_meta_data->>'phone'), coalesce(new.raw_user_meta_data->>'city', ''), v_referrer, case when coalesce((new.raw_user_meta_data->>'terms_accepted')::boolean, false) then now() else null end);
  insert into public.user_roles (user_id, role) values (new.id, 'customer');
  insert into public.loyalty_accounts (user_id) values (new.id);
  if v_referrer is not null then insert into public.referrals(referrer_id, referee_id) values (v_referrer, new.id); end if;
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
  if v_operation.operation_type = 'order' then update public.orders set status = p_status, updated_at = now() where id = v_operation.source_id;
  elsif v_operation.operation_type = 'appointment' then update public.appointments set status = p_status where id = v_operation.source_id;
  elsif v_operation.operation_type = 'rental' then update public.rental_bookings set status = p_status where id = v_operation.source_id;
  elsif v_operation.operation_type = 'trip' then update public.trip_bookings set status = p_status where id = v_operation.source_id;
  end if;
  return p_operation_id;
end;
$$;
revoke execute on function public.transition_operation(uuid, public.operation_status, text) from public, anon;
grant execute on function public.transition_operation(uuid, public.operation_status, text) to authenticated;
create index operation_events_actor_idx on public.operation_events(actor_id);

create policy "Listing media signed read" on storage.objects for select to anon,authenticated using (bucket_id = 'listing-media');
create policy "Users upload own listing media" on storage.objects for insert to authenticated with check (bucket_id = 'listing-media' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Users update own listing media" on storage.objects for update to authenticated using (bucket_id = 'listing-media' and (storage.foldername(name))[1] = (select auth.uid())::text) with check (bucket_id = 'listing-media' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Users delete own listing media" on storage.objects for delete to authenticated using (bucket_id = 'listing-media' and (storage.foldername(name))[1] = (select auth.uid())::text);

create table public.service_queues (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  service_id uuid references public.services(id) on delete set null,
  name text not null check (char_length(name) between 2 and 120),
  status text not null default 'open' check (status in ('open','paused','closed')),
  current_number integer not null default 0 check (current_number >= 0),
  next_number integer not null default 1 check (next_number > 0),
  average_service_minutes integer not null default 15 check (average_service_minutes between 1 and 240),
  created_at timestamptz not null default now()
);
grant select,insert,update on public.service_queues to anon,authenticated;
grant all on public.service_queues to service_role;
alter table public.service_queues enable row level security;
create index service_queues_business_idx on public.service_queues(business_id);
create index service_queues_service_idx on public.service_queues(service_id);
create policy "Public available queues" on public.service_queues for select to anon using (status <> 'closed');
create policy "Public and owners read queues" on public.service_queues for select to authenticated using (status <> 'closed' or (select public.is_business_owner(business_id)));
create policy "Owners create queues" on public.service_queues for insert to authenticated with check ((select public.is_business_owner(business_id)));
create policy "Owners update queues" on public.service_queues for update to authenticated using ((select public.is_business_owner(business_id))) with check ((select public.is_business_owner(business_id)));

create table public.queue_tickets (
  id uuid primary key default gen_random_uuid(),
  queue_id uuid not null references public.service_queues(id) on delete cascade,
  customer_id uuid not null references public.profiles(id) on delete cascade,
  ticket_number integer not null check (ticket_number > 0),
  status text not null default 'waiting' check (status in ('waiting','serving','completed','skipped','cancelled')),
  estimated_minutes integer not null default 0 check (estimated_minutes >= 0),
  skip_reason text,
  created_at timestamptz not null default now(),
  served_at timestamptz,
  completed_at timestamptz,
  unique(queue_id,ticket_number)
);
grant select on public.queue_tickets to authenticated;
grant all on public.queue_tickets to service_role;
alter table public.queue_tickets enable row level security;
create index queue_tickets_customer_idx on public.queue_tickets(customer_id,created_at desc);
create index queue_tickets_queue_status_idx on public.queue_tickets(queue_id,status,ticket_number);
create policy "Customers and owners read tickets" on public.queue_tickets for select to authenticated using (customer_id = (select auth.uid()) or exists (select 1 from public.service_queues q where q.id = queue_id and (select public.is_business_owner(q.business_id))));

create or replace function public.join_queue(p_queue_id uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_queue record; v_id uuid; v_number integer; v_waiting integer;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select * into v_queue from public.service_queues where id = p_queue_id for update;
  if not found or v_queue.status <> 'open' then raise exception 'Queue is not open'; end if;
  if exists(select 1 from public.queue_tickets where queue_id = p_queue_id and customer_id = auth.uid() and status in ('waiting','serving')) then raise exception 'Active ticket already exists'; end if;
  v_number := v_queue.next_number;
  select count(*) into v_waiting from public.queue_tickets where queue_id = p_queue_id and status = 'waiting';
  insert into public.queue_tickets(queue_id,customer_id,ticket_number,estimated_minutes) values (p_queue_id,auth.uid(),v_number,v_waiting * v_queue.average_service_minutes) returning id into v_id;
  update public.service_queues set next_number = next_number + 1 where id = p_queue_id;
  insert into public.notifications(user_id,title,body,kind) values (auth.uid(),'تم إصدار رقم انتظارك','رقمك: ' || v_number::text || ' — ' || v_queue.name,'operation');
  return v_id;
end;
$$;
revoke execute on function public.join_queue(uuid) from public,anon;
grant execute on function public.join_queue(uuid) to authenticated;

create or replace function public.cancel_queue_ticket(p_ticket_id uuid)
returns uuid language plpgsql security definer set search_path = public as $$
begin
  update public.queue_tickets set status = 'cancelled' where id = p_ticket_id and customer_id = auth.uid() and status = 'waiting';
  if not found then raise exception 'Ticket cannot be cancelled'; end if;
  return p_ticket_id;
end;
$$;
revoke execute on function public.cancel_queue_ticket(uuid) from public,anon;
grant execute on function public.cancel_queue_ticket(uuid) to authenticated;

create or replace function public.advance_queue(p_queue_id uuid,p_action text,p_reason text default '')
returns uuid language plpgsql security definer set search_path = public as $$
declare v_queue record; v_ticket record; v_next record; v_result uuid;
begin
  if p_action not in ('next','skip','pause','resume','complete') then raise exception 'Invalid queue action'; end if;
  select * into v_queue from public.service_queues where id = p_queue_id for update;
  if not found or not public.is_business_owner(v_queue.business_id) then raise exception 'Forbidden'; end if;
  if p_action in ('pause','resume') then
    update public.service_queues set status = case when p_action = 'pause' then 'paused' else 'open' end where id = p_queue_id;
    return p_queue_id;
  end if;
  select * into v_ticket from public.queue_tickets where queue_id = p_queue_id and status = 'serving' order by ticket_number limit 1 for update;
  if found then
    if p_action = 'skip' then update public.queue_tickets set status = 'skipped',skip_reason = left(p_reason,500),completed_at = now() where id = v_ticket.id;
    else update public.queue_tickets set status = 'completed',completed_at = now() where id = v_ticket.id; end if;
  end if;
  if p_action = 'complete' then update public.service_queues set current_number = 0 where id = p_queue_id; return v_ticket.id; end if;
  select * into v_next from public.queue_tickets where queue_id = p_queue_id and status = 'waiting' order by ticket_number limit 1 for update;
  if found then
    update public.queue_tickets set status = 'serving',served_at = now() where id = v_next.id;
    update public.service_queues set current_number = v_next.ticket_number,status = 'open' where id = p_queue_id;
    insert into public.notifications(user_id,title,body,kind) values (v_next.customer_id,'حلّ دورك الآن','توجه إلى مقدم الخدمة — رقمك ' || v_next.ticket_number::text,'operation');
    v_result := v_next.id;
  else update public.service_queues set current_number = 0 where id = p_queue_id; end if;
  for v_ticket in select * from public.queue_tickets where queue_id = p_queue_id and status = 'waiting' order by ticket_number limit 2 loop
    insert into public.notifications(user_id,title,body,kind) values (v_ticket.customer_id,'اقترب دورك','رقمك ' || v_ticket.ticket_number::text || ' — تبقى عميلان أو أقل قبلك','operation');
  end loop;
  return v_result;
end;
$$;
revoke execute on function public.advance_queue(uuid,text,text) from public,anon;
grant execute on function public.advance_queue(uuid,text,text) to authenticated;

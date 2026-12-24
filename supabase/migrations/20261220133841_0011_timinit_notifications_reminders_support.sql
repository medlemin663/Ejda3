alter table public.ledger_accounts drop constraint ledger_accounts_account_type_check;
alter table public.ledger_accounts add constraint ledger_accounts_account_type_check check (account_type in ('asset','liability','revenue','equity','expense'));
create index point_transfer_approvals_recipient_idx on public.point_transfer_approvals(recipient_id);

create or replace function public.award_completed_operation()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_points integer;
begin
  if new.operation_type = 'points_redemption' then return new; end if;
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

alter table public.notifications add column category text not null default 'operations';
alter table public.notifications add column priority text not null default 'normal' check (priority in ('critical','important','normal','marketing'));
alter table public.notifications add column action_url text;
alter table public.notifications add column hidden_at timestamptz;
create index notifications_user_unread_idx on public.notifications(user_id,read_at,created_at desc) where hidden_at is null;

create or replace function public.mark_all_notifications_read()
returns integer language plpgsql security definer set search_path = public as $$
declare v_count integer;
begin
  update public.notifications set read_at = now() where user_id = auth.uid() and read_at is null and hidden_at is null;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;
revoke execute on function public.mark_all_notifications_read() from public,anon;
grant execute on function public.mark_all_notifications_read() to authenticated;
create or replace function public.hide_notification(p_notification_id uuid)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  update public.notifications set hidden_at = now() where id = p_notification_id and user_id = auth.uid() and hidden_at is null;
  return found;
end;
$$;
revoke execute on function public.hide_notification(uuid) from public,anon;
grant execute on function public.hide_notification(uuid) to authenticated;

create table public.notification_preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  operations_enabled boolean not null default true,
  financial_enabled boolean not null default true,
  appointments_enabled boolean not null default true,
  marketing_enabled boolean not null default false,
  browser_enabled boolean not null default false,
  email_enabled boolean not null default false,
  whatsapp_enabled boolean not null default false,
  quiet_start time,
  quiet_end time,
  timezone text not null default 'GMT',
  reminder_offsets_minutes integer[] not null default '{1440,60}'::integer[],
  updated_at timestamptz not null default now()
);
grant select,insert,update on public.notification_preferences to authenticated;
grant all on public.notification_preferences to service_role;
alter table public.notification_preferences enable row level security;
create policy "Users read own notification preferences" on public.notification_preferences for select to authenticated using (user_id = (select auth.uid()));
create policy "Users create own notification preferences" on public.notification_preferences for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Users update own notification preferences" on public.notification_preferences for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create table public.reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  operation_id uuid references public.operations(id) on delete set null,
  title text not null check (char_length(title) between 2 and 160),
  description text not null default '' check (char_length(description) <= 2000),
  remind_at timestamptz not null,
  recurrence text not null default 'none' check (recurrence in ('none','daily','weekly','monthly')),
  status text not null default 'active' check (status in ('active','completed','cancelled')),
  location_enabled boolean not null default false,
  latitude numeric(9,6) check (latitude between -90 and 90),
  longitude numeric(9,6) check (longitude between -180 and 180),
  radius_meters integer not null default 250 check (radius_meters between 50 and 5000),
  last_triggered_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select,insert,update,delete on public.reminders to authenticated;
grant all on public.reminders to service_role;
alter table public.reminders enable row level security;
create index reminders_user_due_idx on public.reminders(user_id,status,remind_at);
create index reminders_operation_idx on public.reminders(operation_id);
create policy "Users manage own reminders" on public.reminders for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and (location_enabled = false or (latitude is not null and longitude is not null)));

create table public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique default ('SUP-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,10))),
  user_id uuid not null references public.profiles(id) on delete cascade,
  category text not null check (category in ('support','complaint','report','dispute')),
  subject text not null check (char_length(subject) between 3 and 180),
  message text not null check (char_length(message) between 10 and 5000),
  status text not null default 'open' check (status in ('open','in_review','waiting_user','resolved','closed')),
  admin_response text,
  responded_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select,insert on public.support_tickets to authenticated;
grant all on public.support_tickets to service_role;
alter table public.support_tickets enable row level security;
create index support_tickets_user_idx on public.support_tickets(user_id,created_at desc);
create index support_tickets_responder_idx on public.support_tickets(responded_by);
create policy "Users read own support tickets" on public.support_tickets for select to authenticated using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()),'super_admin')) or (select public.has_role((select auth.uid()),'moderator_support')));
create policy "Users create support tickets" on public.support_tickets for insert to authenticated with check (user_id = (select auth.uid()) and status = 'open');

create or replace function public.respond_support_ticket(p_ticket_id uuid,p_status text,p_response text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_ticket record;
begin
  if not (public.has_role(auth.uid(),'super_admin') or public.has_role(auth.uid(),'moderator_support')) then raise exception 'Forbidden'; end if;
  if p_status not in ('in_review','waiting_user','resolved','closed') or char_length(trim(p_response)) < 3 then raise exception 'Invalid response'; end if;
  select * into v_ticket from public.support_tickets where id = p_ticket_id for update;
  if not found then raise exception 'Ticket not found'; end if;
  update public.support_tickets set status = p_status,admin_response = left(p_response,5000),responded_by = auth.uid(),updated_at = now() where id = p_ticket_id;
  insert into public.notifications(user_id,title,body,category,priority,action_url) values (v_ticket.user_id,'رد فريق الدعم',left(p_response,300),'support','important','/support');
  return p_ticket_id;
end;
$$;
revoke execute on function public.respond_support_ticket(uuid,text,text) from public,anon;
grant execute on function public.respond_support_ticket(uuid,text,text) to authenticated;

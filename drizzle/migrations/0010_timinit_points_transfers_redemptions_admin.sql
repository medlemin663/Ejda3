create table public.point_policies (
  id boolean primary key default true check (id = true),
  transfer_enabled boolean not null default true,
  redemption_enabled boolean not null default true,
  daily_transfer_limit integer not null default 5000 check (daily_transfer_limit > 0),
  monthly_transfer_limit integer not null default 20000 check (monthly_transfer_limit > 0),
  minimum_transfer integer not null default 1 check (minimum_transfer > 0),
  redemption_mru_per_point numeric(10,2) not null default 1.00 check (redemption_mru_per_point > 0),
  updated_at timestamptz not null default now()
);
grant select on public.point_policies to authenticated;
grant all on public.point_policies to service_role;
alter table public.point_policies enable row level security;
create policy "Users read points policy" on public.point_policies for select to authenticated using (id = true);
insert into public.point_policies(id) values (true);

create table public.point_transfer_approvals (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  points integer not null check (points > 0),
  purpose text not null check (purpose in ('transfer','redemption')),
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);
grant select on public.point_transfer_approvals to authenticated;
grant all on public.point_transfer_approvals to service_role;
alter table public.point_transfer_approvals enable row level security;
create index point_transfer_approvals_sender_idx on public.point_transfer_approvals(sender_id,created_at desc);
create policy "Users read own point approvals" on public.point_transfer_approvals for select to authenticated using (sender_id = (select auth.uid()));

create table public.point_transfers (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique default ('PT-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,12))),
  sender_id uuid not null references public.profiles(id) on delete restrict,
  recipient_id uuid not null references public.profiles(id) on delete restrict,
  points integer not null check (points > 0),
  idempotency_key text not null,
  status text not null default 'completed' check (status = 'completed'),
  created_at timestamptz not null default now(),
  unique(sender_id,idempotency_key),
  constraint no_self_point_transfer check (sender_id <> recipient_id)
);
grant select on public.point_transfers to authenticated;
grant all on public.point_transfers to service_role;
alter table public.point_transfers enable row level security;
create index point_transfers_sender_idx on public.point_transfers(sender_id,created_at desc);
create index point_transfers_recipient_idx on public.point_transfers(recipient_id,created_at desc);
create policy "Transfer participants read" on public.point_transfers for select to authenticated using (sender_id = (select auth.uid()) or recipient_id = (select auth.uid()));

create table public.point_redemptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete restrict,
  operation_id uuid unique references public.operations(id) on delete restrict,
  points integer not null check (points > 0),
  amount_mru numeric(14,2) not null check (amount_mru > 0),
  bankily_phone text not null,
  provider text not null default 'manual' check (provider in ('manual','bankily')),
  status text not null default 'pending' check (status in ('pending','processing','completed','rejected','failed')),
  idempotency_key text not null,
  provider_reference text,
  failure_reason text,
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  unique(user_id,idempotency_key)
);
grant select on public.point_redemptions to authenticated;
grant all on public.point_redemptions to service_role;
alter table public.point_redemptions enable row level security;
create index point_redemptions_user_idx on public.point_redemptions(user_id,created_at desc);
create index point_redemptions_reviewer_idx on public.point_redemptions(reviewed_by);
create policy "Users read own redemptions" on public.point_redemptions for select to authenticated using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()),'super_admin')));

alter table public.loyalty_transactions drop constraint loyalty_transactions_kind_check;
alter table public.loyalty_transactions add constraint loyalty_transactions_kind_check check (kind in ('earned','reversed','redeemed','referral','campaign','adjustment','transfer_out','transfer_in','redemption_hold','redemption_release','redemption_completed'));

create or replace function public.resolve_point_recipient(p_identifier text)
returns table(id uuid,full_name text,referral_code text) language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  return query select p.id,p.full_name,p.referral_code from public.profiles p where p.id <> auth.uid() and (p.id::text = trim(p_identifier) or p.phone = trim(p_identifier) or p.referral_code = upper(trim(p_identifier))) limit 1;
end;
$$;
revoke execute on function public.resolve_point_recipient(text) from public,anon;
grant execute on function public.resolve_point_recipient(text) to authenticated;

create or replace function public.execute_point_transfer(p_approval_id uuid,p_idempotency_key text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_approval record; v_policy record; v_transfer_id uuid; v_lock uuid; v_daily integer; v_monthly integer;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select id into v_transfer_id from public.point_transfers where sender_id = auth.uid() and idempotency_key = p_idempotency_key;
  if found then return v_transfer_id; end if;
  select * into v_approval from public.point_transfer_approvals where id = p_approval_id and sender_id = auth.uid() and purpose = 'transfer' and used_at is null and expires_at > now() for update;
  if not found then raise exception 'Confirmation expired or invalid'; end if;
  select * into v_policy from public.point_policies where id = true;
  if not v_policy.transfer_enabled or v_approval.points < v_policy.minimum_transfer then raise exception 'Point transfers are unavailable'; end if;
  select coalesce(sum(points),0) into v_daily from public.point_transfers where sender_id = auth.uid() and created_at >= date_trunc('day',now());
  select coalesce(sum(points),0) into v_monthly from public.point_transfers where sender_id = auth.uid() and created_at >= date_trunc('month',now());
  if v_daily + v_approval.points > v_policy.daily_transfer_limit or v_monthly + v_approval.points > v_policy.monthly_transfer_limit then raise exception 'Transfer limit exceeded'; end if;
  for v_lock in select user_id from public.loyalty_accounts where user_id in (v_approval.sender_id,v_approval.recipient_id) order by user_id for update loop end loop;
  if (select available_points from public.loyalty_accounts where user_id = v_approval.sender_id) < v_approval.points then raise exception 'Insufficient points'; end if;
  insert into public.point_transfers(sender_id,recipient_id,points,idempotency_key) values (v_approval.sender_id,v_approval.recipient_id,v_approval.points,p_idempotency_key) returning id into v_transfer_id;
  update public.loyalty_accounts set available_points = available_points - v_approval.points,updated_at = now() where user_id = v_approval.sender_id;
  update public.loyalty_accounts set available_points = available_points + v_approval.points,updated_at = now() where user_id = v_approval.recipient_id;
  insert into public.loyalty_transactions(user_id,points,kind,description) values (v_approval.sender_id,-v_approval.points,'transfer_out','تحويل نقاط إلى مستخدم'),(v_approval.recipient_id,v_approval.points,'transfer_in','نقاط مستلمة من مستخدم');
  update public.point_transfer_approvals set used_at = now() where id = p_approval_id;
  insert into public.notifications(user_id,title,body,kind) values (v_approval.sender_id,'تم تحويل النقاط','أرسلت ' || v_approval.points::text || ' نقطة بنجاح','loyalty'),(v_approval.recipient_id,'استلمت نقاطاً','وصلك ' || v_approval.points::text || ' نقطة','loyalty');
  return v_transfer_id;
end;
$$;
revoke execute on function public.execute_point_transfer(uuid,text) from public,anon;
grant execute on function public.execute_point_transfer(uuid,text) to authenticated;

create or replace function public.request_point_redemption(p_approval_id uuid,p_idempotency_key text,p_bankily_phone text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_approval record; v_policy record; v_id uuid; v_operation_id uuid; v_amount numeric(14,2);
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_bankily_phone !~ '^\+222[2-4][0-9]{7}$' then raise exception 'Invalid Bankily phone'; end if;
  select * into v_approval from public.point_transfer_approvals where id = p_approval_id and sender_id = auth.uid() and purpose = 'redemption' and used_at is null and expires_at > now() for update;
  if not found then raise exception 'Confirmation expired or invalid'; end if;
  select * into v_policy from public.point_policies where id = true;
  if not v_policy.redemption_enabled then raise exception 'Redemption is disabled'; end if;
  select available_points into v_amount from public.loyalty_accounts where user_id = auth.uid() for update;
  if v_amount < v_approval.points then raise exception 'Insufficient points'; end if;
  v_amount := v_approval.points * v_policy.redemption_mru_per_point;
  v_id := gen_random_uuid();
  insert into public.point_redemptions(id,user_id,points,amount_mru,bankily_phone,idempotency_key) values (v_id,auth.uid(),v_approval.points,v_amount,p_bankily_phone,p_idempotency_key);
  insert into public.operations(operation_type,source_id,customer_id,amount_mru,status,financial_status) values ('points_redemption',v_id,auth.uid(),v_amount,'pending','uncollected') returning id into v_operation_id;
  update public.point_redemptions set operation_id = v_operation_id where id = v_id;
  update public.loyalty_accounts set available_points = available_points - v_approval.points,pending_points = pending_points + v_approval.points,updated_at = now() where user_id = auth.uid();
  insert into public.loyalty_transactions(user_id,operation_id,points,kind,description) values (auth.uid(),v_operation_id,-v_approval.points,'redemption_hold','حجز نقاط لطلب استبدال يدوي');
  update public.point_transfer_approvals set used_at = now() where id = p_approval_id;
  return v_id;
end;
$$;
revoke execute on function public.request_point_redemption(uuid,text,text) from public,anon;
grant execute on function public.request_point_redemption(uuid,text,text) to authenticated;

create table public.admin_audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  target_id uuid,
  action text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
grant select on public.admin_audit_logs to authenticated;
grant all on public.admin_audit_logs to service_role;
alter table public.admin_audit_logs enable row level security;
create index admin_audit_logs_actor_idx on public.admin_audit_logs(actor_id,created_at desc);
create policy "Super admins read audit logs" on public.admin_audit_logs for select to authenticated using ((select public.has_role((select auth.uid()),'super_admin')));

create or replace function public.bootstrap_super_admin()
returns boolean language plpgsql security definer set search_path = public as $$
declare v_email text;
begin
  if auth.uid() is null or coalesce(auth.jwt()->>'aal','') <> 'aal2' then raise exception 'Multi-factor authentication required'; end if;
  if exists(select 1 from public.user_roles where role = 'super_admin') then raise exception 'Super admin already assigned'; end if;
  select lower(email) into v_email from auth.users where id = auth.uid();
  if v_email <> 'medlemin065@gmail.com' then raise exception 'Account is not eligible'; end if;
  insert into public.user_roles(user_id,role) values (auth.uid(),'super_admin');
  insert into public.admin_audit_logs(actor_id,target_id,action,details) values (auth.uid(),auth.uid(),'bootstrap_super_admin',jsonb_build_object('method','verified_email_and_mfa'));
  return true;
end;
$$;
revoke execute on function public.bootstrap_super_admin() from public,anon;
grant execute on function public.bootstrap_super_admin() to authenticated;

create or replace function public.grant_staff_role(p_user_id uuid,p_role public.app_role)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if not public.has_role(auth.uid(),'super_admin') then raise exception 'Forbidden'; end if;
  if p_role not in ('moderator_ads','moderator_merchants','moderator_services','moderator_transport','moderator_disputes','moderator_support','moderator_finance') then raise exception 'Invalid staff role'; end if;
  insert into public.user_roles(user_id,role) values (p_user_id,p_role) on conflict do nothing;
  insert into public.admin_audit_logs(actor_id,target_id,action,details) values (auth.uid(),p_user_id,'grant_staff_role',jsonb_build_object('role',p_role));
  return true;
end;
$$;
revoke execute on function public.grant_staff_role(uuid,public.app_role) from public,anon;
grant execute on function public.grant_staff_role(uuid,public.app_role) to authenticated;

create or replace function public.review_point_redemption(p_redemption_id uuid,p_status text,p_reference text,p_reason text default '')
returns uuid language plpgsql security definer set search_path = public as $$
declare v_redemption record; v_operation_id uuid; v_ledger_id uuid; v_expense uuid; v_clearing uuid;
begin
  if not public.has_role(auth.uid(),'super_admin') then raise exception 'Forbidden'; end if;
  if p_status not in ('processing','completed','rejected','failed') then raise exception 'Invalid status'; end if;
  select * into v_redemption from public.point_redemptions where id = p_redemption_id for update;
  if not found or v_redemption.status in ('completed','rejected','failed') then raise exception 'Redemption already closed'; end if;
  if p_status = 'completed' and char_length(trim(p_reference)) < 3 then raise exception 'Manual settlement reference required'; end if;
  update public.point_redemptions set status = p_status,provider_reference = nullif(trim(p_reference),''),failure_reason = nullif(trim(p_reason),''),reviewed_by = auth.uid(),reviewed_at = now() where id = p_redemption_id;
  if p_status = 'completed' then
    update public.loyalty_accounts set pending_points = pending_points - v_redemption.points,redeemed_points = redeemed_points + v_redemption.points,updated_at = now() where user_id = v_redemption.user_id;
    insert into public.loyalty_transactions(user_id,operation_id,points,kind,description) values (v_redemption.user_id,v_redemption.operation_id,0,'redemption_completed','اكتملت التسوية اليدوية للاستبدال');
    update public.operations set status = 'completed',financial_status = 'closed',updated_at = now() where id = v_redemption.operation_id;
    insert into public.ledger_accounts(code,name,account_type) values ('POINT_REDEMPTION_EXPENSE','تكلفة استبدال النقاط','expense'),('MANUAL_PAYOUT_CLEARING','مقاصة الصرف اليدوي','asset') on conflict(code) do nothing;
  elsif p_status in ('rejected','failed') then
    update public.loyalty_accounts set pending_points = pending_points - v_redemption.points,available_points = available_points + v_redemption.points,updated_at = now() where user_id = v_redemption.user_id;
    insert into public.loyalty_transactions(user_id,operation_id,points,kind,description) values (v_redemption.user_id,v_redemption.operation_id,v_redemption.points,'redemption_release','استعادة نقاط طلب استبدال لم يكتمل');
    update public.operations set status = 'cancelled',updated_at = now() where id = v_redemption.operation_id;
  end if;
  insert into public.notifications(user_id,operation_id,title,body,kind) values (v_redemption.user_id,v_redemption.operation_id,'تحديث استبدال النقاط','حالة الطلب: ' || p_status,'loyalty');
  insert into public.admin_audit_logs(actor_id,target_id,action,details) values (auth.uid(),v_redemption.user_id,'review_point_redemption',jsonb_build_object('redemption',p_redemption_id,'status',p_status,'reference',p_reference));
  return p_redemption_id;
end;
$$;
revoke execute on function public.review_point_redemption(uuid,text,text,text) from public,anon;
grant execute on function public.review_point_redemption(uuid,text,text,text) to authenticated;

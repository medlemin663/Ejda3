alter table public.businesses add column referred_by uuid references public.profiles(id) on delete restrict;
alter table public.operations add column financial_status text not null default 'uncollected' check (financial_status in ('uncollected','partially_collected','collected','partially_closed','closed'));
create index businesses_referred_by_idx on public.businesses(referred_by);

create or replace function public.protect_profile_referral_fields()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.referral_code is distinct from old.referral_code or new.referred_by is distinct from old.referred_by or new.terms_accepted_at is distinct from old.terms_accepted_at or new.created_at is distinct from old.created_at then raise exception 'Referral and acceptance fields are immutable'; end if;
  new.updated_at := now();
  return new;
end;
$$;
create trigger protect_profile_referral_fields_before_update before update on public.profiles for each row execute function public.protect_profile_referral_fields();
create or replace function public.protect_business_referral()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.referred_by is distinct from old.referred_by then raise exception 'Business referral is immutable'; end if;
  new.updated_at := now();
  return new;
end;
$$;
create trigger protect_business_referral_before_update before update on public.businesses for each row execute function public.protect_business_referral();

create table public.payment_collections (
  id uuid primary key default gen_random_uuid(),
  operation_id uuid not null references public.operations(id) on delete restrict,
  amount_mru numeric(14,2) not null check (amount_mru > 0),
  method text not null default 'cash' check (method in ('cash')),
  reference text not null,
  collected_by uuid not null references public.profiles(id) on delete restrict,
  status text not null default 'confirmed' check (status in ('confirmed','reversed')),
  created_at timestamptz not null default now(),
  unique(operation_id, reference)
);
grant select on public.payment_collections to authenticated;
grant all on public.payment_collections to service_role;
alter table public.payment_collections enable row level security;
create index payment_collections_operation_idx on public.payment_collections(operation_id, created_at);
create policy "Operation participants read collections" on public.payment_collections for select to authenticated using (exists (select 1 from public.operations o where o.id = operation_id and (o.customer_id = (select auth.uid()) or (select public.is_business_owner(o.business_id)))));

create table public.ledger_accounts (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  account_type text not null check (account_type in ('asset','liability','revenue','equity')),
  currency text not null default 'MRU' check (currency = 'MRU'),
  created_at timestamptz not null default now()
);
grant select on public.ledger_accounts to authenticated;
grant all on public.ledger_accounts to service_role;
alter table public.ledger_accounts enable row level security;
create policy "Authenticated read ledger account names" on public.ledger_accounts for select to authenticated using (true);
insert into public.ledger_accounts(code,name,account_type) values
('COMMISSION_RECEIVABLE','ذمم عمولات الصفقات','asset'),
('PLATFORM_COMMISSION_REVENUE','إيراد عمولة المنصة','revenue'),
('CUSTOMER_REFERRAL_PAYABLE','مستحقات إحالات العملاء','liability'),
('MERCHANT_REFERRAL_PAYABLE','مستحقات إحالات التجار','liability');

create table public.ledger_transactions (
  id uuid primary key default gen_random_uuid(),
  operation_id uuid not null references public.operations(id) on delete restrict,
  reference text not null unique,
  kind text not null check (kind in ('commission_accrual','commission_reversal')),
  created_at timestamptz not null default now()
);
grant select on public.ledger_transactions to authenticated;
grant all on public.ledger_transactions to service_role;
alter table public.ledger_transactions enable row level security;
create index ledger_transactions_operation_idx on public.ledger_transactions(operation_id, created_at);
create policy "Operation participants read ledger transactions" on public.ledger_transactions for select to authenticated using (exists (select 1 from public.operations o where o.id = operation_id and (o.customer_id = (select auth.uid()) or (select public.is_business_owner(o.business_id)))));

create table public.ledger_entries (
  id uuid primary key default gen_random_uuid(),
  transaction_id uuid not null references public.ledger_transactions(id) on delete restrict,
  account_id uuid not null references public.ledger_accounts(id) on delete restrict,
  debit_mru numeric(14,2) not null default 0 check (debit_mru >= 0),
  credit_mru numeric(14,2) not null default 0 check (credit_mru >= 0),
  created_at timestamptz not null default now(),
  check ((debit_mru > 0 and credit_mru = 0) or (credit_mru > 0 and debit_mru = 0))
);
grant select on public.ledger_entries to authenticated;
grant all on public.ledger_entries to service_role;
alter table public.ledger_entries enable row level security;
create index ledger_entries_transaction_idx on public.ledger_entries(transaction_id);
create index ledger_entries_account_idx on public.ledger_entries(account_id, created_at);
create policy "Operation participants read ledger entries" on public.ledger_entries for select to authenticated using (exists (select 1 from public.ledger_transactions t join public.operations o on o.id = t.operation_id where t.id = transaction_id and (o.customer_id = (select auth.uid()) or (select public.is_business_owner(o.business_id)))));

create table public.deal_commissions (
  id uuid primary key default gen_random_uuid(),
  operation_id uuid not null references public.operations(id) on delete restrict,
  ledger_transaction_id uuid not null unique references public.ledger_transactions(id) on delete restrict,
  eligible_amount_mru numeric(14,2) not null check (eligible_amount_mru > 0),
  platform_amount_mru numeric(14,2) not null check (platform_amount_mru >= 0),
  customer_referral_amount_mru numeric(14,2) not null default 0 check (customer_referral_amount_mru >= 0),
  merchant_referral_amount_mru numeric(14,2) not null default 0 check (merchant_referral_amount_mru >= 0),
  status text not null default 'recorded' check (status in ('recorded','reversed')),
  created_at timestamptz not null default now(),
  unique(operation_id, ledger_transaction_id)
);
grant select on public.deal_commissions to authenticated;
grant all on public.deal_commissions to service_role;
alter table public.deal_commissions enable row level security;
create index deal_commissions_operation_idx on public.deal_commissions(operation_id, created_at);
create policy "Operation participants read commissions" on public.deal_commissions for select to authenticated using (exists (select 1 from public.operations o where o.id = operation_id and (o.customer_id = (select auth.uid()) or (select public.is_business_owner(o.business_id)))));

create or replace function public.record_cash_collection(p_operation_id uuid, p_amount_mru numeric, p_reference text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_operation record; v_collected numeric(14,2); v_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_amount_mru <= 0 or p_amount_mru > 1000000000 or char_length(trim(p_reference)) < 3 then raise exception 'Invalid collection'; end if;
  select * into v_operation from public.operations where id = p_operation_id for update;
  if not found or not public.is_business_owner(v_operation.business_id) then raise exception 'Forbidden'; end if;
  if v_operation.status in ('cancelled','refunded','disputed') then raise exception 'Closed operation'; end if;
  select coalesce(sum(amount_mru),0) into v_collected from public.payment_collections where operation_id = p_operation_id and status = 'confirmed';
  if v_collected + p_amount_mru > v_operation.amount_mru then raise exception 'Collection exceeds operation amount'; end if;
  insert into public.payment_collections(operation_id,amount_mru,reference,collected_by) values (p_operation_id,p_amount_mru,left(trim(p_reference),120),auth.uid()) returning id into v_id;
  update public.operations set financial_status = case when v_collected + p_amount_mru >= amount_mru then 'collected' else 'partially_collected' end, updated_at = now() where id = p_operation_id;
  insert into public.notifications(user_id,operation_id,title,body) values (v_operation.customer_id,p_operation_id,'تم توثيق تحصيل مالي','المبلغ المحصل: ' || p_amount_mru::text || ' MRU — ' || v_operation.reference);
  return v_id;
end;
$$;
revoke execute on function public.record_cash_collection(uuid,numeric,text) from public,anon;
grant execute on function public.record_cash_collection(uuid,numeric,text) to authenticated;

create or replace function public.close_deal_commission(p_operation_id uuid, p_reference text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_operation record; v_collected numeric(14,2); v_already numeric(14,2); v_eligible numeric(14,2); v_customer_referrer uuid; v_merchant_referrer uuid; v_customer_reward numeric(14,2) := 0; v_merchant_reward numeric(14,2) := 0; v_platform numeric(14,2); v_total numeric(14,2); v_transaction_id uuid; v_commission_id uuid; v_receivable uuid; v_platform_account uuid; v_customer_account uuid; v_merchant_account uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if char_length(trim(p_reference)) < 3 then raise exception 'Reference required'; end if;
  select * into v_operation from public.operations where id = p_operation_id for update;
  if not found or not public.is_business_owner(v_operation.business_id) then raise exception 'Forbidden'; end if;
  if v_operation.status <> 'completed' then raise exception 'Deal must be completed before financial close'; end if;
  select coalesce(sum(amount_mru),0) into v_collected from public.payment_collections where operation_id = p_operation_id and status = 'confirmed';
  select coalesce(sum(eligible_amount_mru),0) into v_already from public.deal_commissions where operation_id = p_operation_id and status = 'recorded';
  v_eligible := least(v_collected,v_operation.amount_mru) - v_already;
  if v_eligible <= 0 then raise exception 'No newly collected eligible amount'; end if;
  select p.referred_by,b.referred_by into v_customer_referrer,v_merchant_referrer from public.operations o join public.profiles p on p.id = o.customer_id left join public.businesses b on b.id = o.business_id where o.id = p_operation_id;
  if v_customer_referrer is not null and v_customer_referrer <> v_operation.customer_id then v_customer_reward := round(v_eligible * 0.01,2); end if;
  if v_merchant_referrer is not null and v_merchant_referrer <> v_operation.customer_id then v_merchant_reward := round(v_eligible * 0.01,2); end if;
  v_total := round(v_eligible * 0.07,2);
  v_platform := v_total - v_customer_reward - v_merchant_reward;
  select id into v_receivable from public.ledger_accounts where code = 'COMMISSION_RECEIVABLE';
  select id into v_platform_account from public.ledger_accounts where code = 'PLATFORM_COMMISSION_REVENUE';
  select id into v_customer_account from public.ledger_accounts where code = 'CUSTOMER_REFERRAL_PAYABLE';
  select id into v_merchant_account from public.ledger_accounts where code = 'MERCHANT_REFERRAL_PAYABLE';
  insert into public.ledger_transactions(operation_id,reference,kind) values (p_operation_id,'COMM-' || left(trim(p_reference),100),'commission_accrual') returning id into v_transaction_id;
  insert into public.ledger_entries(transaction_id,account_id,debit_mru) values (v_transaction_id,v_receivable,v_total);
  insert into public.ledger_entries(transaction_id,account_id,credit_mru) values (v_transaction_id,v_platform_account,v_platform);
  if v_customer_reward > 0 then insert into public.ledger_entries(transaction_id,account_id,credit_mru) values (v_transaction_id,v_customer_account,v_customer_reward); end if;
  if v_merchant_reward > 0 then insert into public.ledger_entries(transaction_id,account_id,credit_mru) values (v_transaction_id,v_merchant_account,v_merchant_reward); end if;
  insert into public.deal_commissions(operation_id,ledger_transaction_id,eligible_amount_mru,platform_amount_mru,customer_referral_amount_mru,merchant_referral_amount_mru) values (p_operation_id,v_transaction_id,v_eligible,v_platform,v_customer_reward,v_merchant_reward) returning id into v_commission_id;
  update public.operations set financial_status = case when v_already + v_eligible >= amount_mru then 'closed' else 'partially_closed' end, updated_at = now() where id = p_operation_id;
  return v_commission_id;
end;
$$;
revoke execute on function public.close_deal_commission(uuid,text) from public,anon;
grant execute on function public.close_deal_commission(uuid,text) to authenticated;

create or replace function public.reverse_deal_commissions()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_commission record; v_transaction_id uuid; v_entry record;
begin
  if new.status = 'refunded' and old.status is distinct from 'refunded' then
    for v_commission in select * from public.deal_commissions where operation_id = new.id and status = 'recorded' loop
      insert into public.ledger_transactions(operation_id,reference,kind) values (new.id,'REV-' || v_commission.id::text,'commission_reversal') returning id into v_transaction_id;
      for v_entry in select * from public.ledger_entries where transaction_id = v_commission.ledger_transaction_id loop
        insert into public.ledger_entries(transaction_id,account_id,debit_mru,credit_mru) values (v_transaction_id,v_entry.account_id,v_entry.credit_mru,v_entry.debit_mru);
      end loop;
      update public.deal_commissions set status = 'reversed' where id = v_commission.id;
    end loop;
    update public.payment_collections set status = 'reversed' where operation_id = new.id and status = 'confirmed';
  end if;
  return new;
end;
$$;
create trigger reverse_commissions_on_refund after update of status on public.operations for each row execute function public.reverse_deal_commissions();

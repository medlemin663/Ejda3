-- TIMINIT phase 2: trust, catalog taxonomy, wallet journal and escrow state machine.
-- Additive schema. No real funds are moved until a verified payment-provider callback calls the service-role RPC.

-- Expand categories without replacing the existing category model.
alter table public.categories
  add column if not exists parent_id uuid references public.categories(id) on delete restrict,
  add column if not exists transaction_modes text[] not null default array['sale']::text[],
  add column if not exists attributes_schema jsonb not null default '{}'::jsonb,
  add column if not exists sort_order integer not null default 0,
  add column if not exists keywords text[] not null default '{}'::text[];
create index if not exists categories_parent_active_idx on public.categories(parent_id, is_active, sort_order);
create index if not exists categories_keywords_gin_idx on public.categories using gin(keywords);

-- Location and fulfillment facets are explicit; no inferred delivery or location claims.
alter table public.businesses
  add column if not exists neighborhood text not null default '',
  add column if not exists market_name text not null default '',
  add column if not exists latitude double precision,
  add column if not exists longitude double precision,
  add column if not exists offers_delivery boolean not null default false,
  add column if not exists delivery_fee_mru numeric(14,2) not null default 0 check (delivery_fee_mru >= 0),
  add column if not exists delivery_notes text not null default '';
alter table public.stores
  add column if not exists neighborhood text not null default '',
  add column if not exists market_name text not null default '',
  add column if not exists latitude double precision,
  add column if not exists longitude double precision,
  add column if not exists offers_delivery boolean not null default false,
  add column if not exists delivery_fee_mru numeric(14,2) not null default 0 check (delivery_fee_mru >= 0);
alter table public.products
  add column if not exists neighborhood text not null default '',
  add column if not exists market_name text not null default '',
  add column if not exists purpose text not null default '',
  add column if not exists age_description text not null default '',
  add column if not exists fat_level text not null default '',
  add column if not exists delivery_available boolean not null default false;
create index if not exists stores_location_search_idx on public.stores(city, neighborhood, market_name) where is_active;
create index if not exists products_catalog_facets_idx on public.products(category_id, sale_type, condition, price_mru) where is_active;

-- Verified reviews: one review per completed operation and target; no self-review.
create table if not exists public.trust_reviews (
  id uuid primary key default gen_random_uuid(),
  operation_id uuid not null references public.operations(id) on delete restrict,
  reviewer_id uuid not null references public.profiles(id) on delete restrict,
  business_id uuid references public.businesses(id) on delete restrict,
  product_id uuid references public.products(id) on delete restrict,
  rating smallint not null check (rating between 1 and 5),
  title text not null default '' check (char_length(title) <= 120),
  body text not null default '' check (char_length(body) <= 2000),
  verified_transaction boolean not null default false,
  moderation_status text not null default 'published' check (moderation_status in ('pending','published','hidden','rejected')),
  created_at timestamptz not null default now(),
  check ((business_id is not null)::integer + (product_id is not null)::integer = 1),
  unique(operation_id, reviewer_id, business_id),
  unique(operation_id, reviewer_id, product_id)
);
alter table public.trust_reviews enable row level security;
revoke all on public.trust_reviews from anon;
grant select, insert on public.trust_reviews to authenticated;
grant all on public.trust_reviews to service_role;
create policy trust_reviews_public_read on public.trust_reviews for select to anon, authenticated using (moderation_status = 'published');
create policy trust_reviews_insert_own on public.trust_reviews for insert to authenticated with check (
  reviewer_id = (select auth.uid())
  and moderation_status = 'published'
  and verified_transaction = true
  and exists (
    select 1 from public.operations o
    where o.id = operation_id and o.customer_id = (select auth.uid()) and o.status = 'completed'
      and ((business_id is not null and o.business_id = business_id)
        or (product_id is not null and exists (
          select 1 from public.orders ord join public.order_items oi on oi.order_id = ord.id
          where ord.customer_id = (select auth.uid()) and ord.status = 'completed'
            and oi.product_id = product_id
        )))
  )
);
create index if not exists trust_reviews_business_idx on public.trust_reviews(business_id, created_at desc) where moderation_status = 'published';
create index if not exists trust_reviews_product_idx on public.trust_reviews(product_id, created_at desc) where moderation_status = 'published';

-- Customer wallet journal is append-only and double-entry. Available, held and clearing are distinct.
create table if not exists public.wallet_accounts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references public.profiles(id) on delete restrict,
  code text not null unique,
  name text not null,
  bucket text not null check (bucket in ('available','held','clearing','platform')),
  currency text not null default 'MRU' check (currency = 'MRU'),
  created_at timestamptz not null default now()
);
create unique index if not exists wallet_accounts_owner_bucket_uidx
  on public.wallet_accounts(owner_id, bucket) where owner_id is not null;
create table if not exists public.wallet_journal_transactions (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  operation_id uuid references public.operations(id) on delete restrict,
  kind text not null check (kind in ('top_up','escrow_fund','escrow_release','escrow_refund','withdrawal','adjustment','reversal')),
  description text not null default '',
  external_reference text,
  created_at timestamptz not null default now()
);
create table if not exists public.wallet_journal_entries (
  id uuid primary key default gen_random_uuid(),
  transaction_id uuid not null references public.wallet_journal_transactions(id) on delete restrict,
  account_id uuid not null references public.wallet_accounts(id) on delete restrict,
  debit_mru numeric(14,2) not null default 0 check (debit_mru >= 0),
  credit_mru numeric(14,2) not null default 0 check (credit_mru >= 0),
  created_at timestamptz not null default now(),
  check ((debit_mru > 0 and credit_mru = 0) or (credit_mru > 0 and debit_mru = 0))
);
create index if not exists wallet_journal_entries_account_idx on public.wallet_journal_entries(account_id, created_at desc);
create index if not exists wallet_journal_entries_transaction_idx on public.wallet_journal_entries(transaction_id);
alter table public.wallet_accounts enable row level security;
alter table public.wallet_journal_transactions enable row level security;
alter table public.wallet_journal_entries enable row level security;
revoke all on public.wallet_accounts, public.wallet_journal_transactions, public.wallet_journal_entries from anon;
grant select on public.wallet_accounts, public.wallet_journal_transactions, public.wallet_journal_entries to authenticated;
grant all on public.wallet_accounts, public.wallet_journal_transactions, public.wallet_journal_entries to service_role;
create policy wallet_accounts_owner_read on public.wallet_accounts for select to authenticated using (owner_id = (select auth.uid()));
create policy wallet_transactions_owner_read on public.wallet_journal_transactions for select to authenticated using (
  exists (select 1 from public.wallet_journal_entries e join public.wallet_accounts a on a.id = e.account_id where e.transaction_id = id and a.owner_id = (select auth.uid()))
);
create policy wallet_entries_owner_read on public.wallet_journal_entries for select to authenticated using (
  exists (select 1 from public.wallet_accounts a where a.id = account_id and a.owner_id = (select auth.uid()))
);
create or replace function public.reject_wallet_journal_mutation()
returns trigger language plpgsql set search_path = public as $$
begin
  raise exception 'Wallet journal is append-only; create a reversing transaction instead';
end;
$$;
drop trigger if exists wallet_journal_transactions_immutable on public.wallet_journal_transactions;
create trigger wallet_journal_transactions_immutable before update or delete on public.wallet_journal_transactions
for each row execute function public.reject_wallet_journal_mutation();
drop trigger if exists wallet_journal_entries_immutable on public.wallet_journal_entries;
create trigger wallet_journal_entries_immutable before update or delete on public.wallet_journal_entries
for each row execute function public.reject_wallet_journal_mutation();

-- Seed user wallet buckets for existing accounts; never invent a balance.
insert into public.wallet_accounts(owner_id, code, name, bucket)
select p.id, 'WALLET-' || replace(p.id::text,'-','') || '-AVAILABLE', 'الرصيد المتاح — ' || coalesce(nullif(p.full_name,''),'مستخدم'), 'available'
from public.profiles p on conflict (code) do nothing;
insert into public.wallet_accounts(owner_id, code, name, bucket)
select p.id, 'WALLET-' || replace(p.id::text,'-','') || '-HELD', 'الرصيد المعلق — ' || coalesce(nullif(p.full_name,''),'مستخدم'), 'held'
from public.profiles p on conflict (code) do nothing;
insert into public.wallet_accounts(code, name, bucket) values
('WALLET-PLATFORM-CLEARING','حساب تسوية مزود الدفع','clearing'),
('WALLET-PLATFORM-ESCROW-LIABILITY','التزام أموال العملاء المعلقة','platform')
on conflict (code) do nothing;

-- Only the trusted payment backend may post a confirmed external collection.
create or replace function public.post_verified_escrow_funding(
  p_operation_id uuid, p_amount_mru numeric, p_external_reference text, p_idempotency_key text
) returns uuid language plpgsql security definer set search_path = public as $$
declare v_operation public.operations%rowtype; v_buyer_account uuid; v_clearing uuid; v_tx uuid; v_ref text;
begin
  if coalesce(auth.role(),'') <> 'service_role' then raise exception 'Service role required'; end if;
  if p_amount_mru <= 0 or p_amount_mru > 1000000000 or length(trim(coalesce(p_external_reference,''))) < 4 or length(trim(coalesce(p_idempotency_key,''))) < 8 then
    raise exception 'Invalid verified funding details';
  end if;
  select * into v_operation from public.operations where id = p_operation_id for update;
  if not found or v_operation.status in ('cancelled','refunded') then raise exception 'Operation is not fundable'; end if;
  if exists (select 1 from public.wallet_journal_transactions where reference = 'ESC-FUND-' || p_idempotency_key) then
    select id into v_tx from public.wallet_journal_transactions where reference = 'ESC-FUND-' || p_idempotency_key;
    return v_tx;
  end if;
  if p_amount_mru <> v_operation.amount_mru then raise exception 'Funding must match the full operation amount'; end if;
  select id into v_buyer_account from public.wallet_accounts where owner_id = v_operation.customer_id and bucket = 'held';
  select id into v_clearing from public.wallet_accounts where code = 'WALLET-PLATFORM-CLEARING';
  if v_buyer_account is null or v_clearing is null then raise exception 'Wallet accounts not initialized'; end if;
  v_ref := 'ESC-FUND-' || p_idempotency_key;
  insert into public.wallet_journal_transactions(reference,operation_id,kind,description,external_reference)
  values (v_ref,p_operation_id,'escrow_fund','حجز مبلغ العملية بعد تأكيد مزود الدفع',left(p_external_reference,160)) returning id into v_tx;
  -- Debit payment clearing asset; credit customer's held-funds liability.
  insert into public.wallet_journal_entries(transaction_id,account_id,debit_mru) values (v_tx,v_clearing,p_amount_mru);
  insert into public.wallet_journal_entries(transaction_id,account_id,credit_mru) values (v_tx,v_buyer_account,p_amount_mru);
  update public.operations set financial_status = 'collected', updated_at = now() where id = p_operation_id;
  insert into public.notifications(user_id,operation_id,title,body,kind,category,priority)
  values (v_operation.customer_id,p_operation_id,'تم تأكيد حجز المبلغ','تم استلام تأكيد الدفع من مزود الخدمة وبقي المبلغ معلقاً حتى إتمام العملية.','escrow','financial','important'),
         ((select owner_id from public.businesses where id=v_operation.business_id),p_operation_id,'مبلغ العملية معلق','لن يصبح المبلغ مستحقاً قبل إتمام العملية وتسويتها.','escrow','financial','important');
  return v_tx;
end;
$$;
revoke all on function public.post_verified_escrow_funding(uuid,numeric,text,text) from public, anon, authenticated;
grant execute on function public.post_verified_escrow_funding(uuid,numeric,text,text) to service_role;

create table if not exists public.escrow_cases (
  id uuid primary key default gen_random_uuid(),
  operation_id uuid not null unique references public.operations(id) on delete restrict,
  amount_mru numeric(14,2) not null check (amount_mru > 0),
  buyer_id uuid not null references public.profiles(id) on delete restrict,
  seller_business_id uuid not null references public.businesses(id) on delete restrict,
  status text not null default 'awaiting_payment' check (status in ('awaiting_payment','held','awaiting_confirmations','both_confirmed','disputed','release_pending','released','refund_pending','refunded','cancelled')),
  buyer_confirmed_at timestamptz,
  seller_confirmed_at timestamptz,
  dispute_reason text,
  resolution_note text,
  resolved_by uuid references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.escrow_events (
  id uuid primary key default gen_random_uuid(),
  escrow_id uuid not null references public.escrow_cases(id) on delete restrict,
  actor_id uuid references public.profiles(id) on delete restrict,
  event_type text not null check (event_type in ('funded','buyer_confirmed','seller_confirmed','disputed','release_approved','released','refund_approved','refunded','cancelled')),
  note text not null default '' check (char_length(note) <= 2000),
  created_at timestamptz not null default now()
);
alter table public.escrow_cases enable row level security;
alter table public.escrow_events enable row level security;
revoke all on public.escrow_cases, public.escrow_events from anon;
grant select on public.escrow_cases, public.escrow_events to authenticated;
grant all on public.escrow_cases, public.escrow_events to service_role;
create policy escrow_participants_read on public.escrow_cases for select to authenticated using (
  buyer_id = (select auth.uid()) or (select public.is_business_owner(seller_business_id))
);
create policy escrow_participants_events_read on public.escrow_events for select to authenticated using (
  exists (select 1 from public.escrow_cases e where e.id = escrow_id and (e.buyer_id = (select auth.uid()) or (select public.is_business_owner(e.seller_business_id))))
);
create or replace function public.confirm_escrow_completion(p_escrow_id uuid, p_note text default '')
returns text language plpgsql security definer set search_path = public as $$
declare v_escrow public.escrow_cases%rowtype; v_next text; v_actor uuid := auth.uid();
begin
  if v_actor is null then raise exception 'Authentication required'; end if;
  select * into v_escrow from public.escrow_cases where id=p_escrow_id for update;
  if not found or v_escrow.status not in ('held','awaiting_confirmations') then raise exception 'Escrow is not awaiting confirmation'; end if;
  if v_escrow.buyer_id <> v_actor and not public.is_business_owner(v_escrow.seller_business_id) then raise exception 'Forbidden'; end if;
  if v_escrow.buyer_id = v_actor then
    update public.escrow_cases set buyer_confirmed_at=coalesce(buyer_confirmed_at,now()),updated_at=now() where id=p_escrow_id returning * into v_escrow;
  else
    update public.escrow_cases set seller_confirmed_at=coalesce(seller_confirmed_at,now()),updated_at=now() where id=p_escrow_id returning * into v_escrow;
  end if;
  v_next := case when v_escrow.buyer_confirmed_at is not null and v_escrow.seller_confirmed_at is not null then 'both_confirmed' else 'awaiting_confirmations' end;
  update public.escrow_cases set status=v_next,updated_at=now() where id=p_escrow_id;
  insert into public.escrow_events(escrow_id,actor_id,event_type,note) values (p_escrow_id,v_actor,case when v_next='both_confirmed' then 'release_approved' else case when v_escrow.buyer_id=v_actor then 'buyer_confirmed' else 'seller_confirmed' end end,left(coalesce(p_note,''),2000));
  return v_next;
end;
$$;
revoke all on function public.confirm_escrow_completion(uuid,text) from public,anon;
grant execute on function public.confirm_escrow_completion(uuid,text) to authenticated;

create or replace function public.open_escrow_dispute(p_escrow_id uuid, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
declare v_escrow public.escrow_cases%rowtype; v_actor uuid := auth.uid();
begin
  if v_actor is null or length(trim(coalesce(p_reason,''))) < 10 then raise exception 'Authentication and a detailed reason are required'; end if;
  select * into v_escrow from public.escrow_cases where id=p_escrow_id for update;
  if not found or (v_escrow.buyer_id <> v_actor and not public.is_business_owner(v_escrow.seller_business_id)) then raise exception 'Forbidden'; end if;
  if v_escrow.status not in ('held','awaiting_confirmations','both_confirmed') then raise exception 'Escrow cannot be disputed in this state'; end if;
  update public.escrow_cases set status='disputed',dispute_reason=left(trim(p_reason),2000),updated_at=now() where id=p_escrow_id;
  insert into public.escrow_events(escrow_id,actor_id,event_type,note) values (p_escrow_id,v_actor,'disputed',left(trim(p_reason),2000));
  insert into public.operations(id,reference,operation_type,source_id,customer_id,business_id,amount_mru,currency,status,financial_status)
  select o.id,o.reference,o.operation_type,o.source_id,o.customer_id,o.business_id,o.amount_mru,o.currency,'disputed',o.financial_status
  from public.operations o where o.id=v_escrow.operation_id and o.status <> 'disputed'
  on conflict (id) do update set status='disputed',updated_at=now();
end;
$$;
revoke all on function public.open_escrow_dispute(uuid,text) from public,anon;
grant execute on function public.open_escrow_dispute(uuid,text) to authenticated;

-- Detailed statement: signed amount per line, with running balance computed in chronological order.
create or replace function public.get_my_wallet_statement(p_limit integer default 100, p_offset integer default 0)
returns table(reference text, operation_reference text, kind text, description text, amount_in_mru numeric, amount_out_mru numeric, balance_after_mru numeric, bucket text, created_at timestamptz, external_reference text)
language sql stable security definer set search_path = public as $$
  with own_accounts as (
    select id,bucket from public.wallet_accounts where owner_id=(select auth.uid())
  ), lines as (
    select t.reference, o.reference as operation_reference, t.kind, t.description,
      e.credit_mru as amount_in_mru, e.debit_mru as amount_out_mru, a.bucket, t.created_at, t.external_reference,
      sum(e.credit_mru-e.debit_mru) over (partition by e.account_id order by t.created_at,e.id rows unbounded preceding) as balance_after_mru
    from public.wallet_journal_entries e join own_accounts a on a.id=e.account_id
    join public.wallet_journal_transactions t on t.id=e.transaction_id
    left join public.operations o on o.id=t.operation_id
  )
  select reference,operation_reference,kind,description,amount_in_mru,amount_out_mru,balance_after_mru,bucket,created_at,external_reference
  from lines order by created_at desc limit greatest(1,least(p_limit,500)) offset greatest(0,p_offset);
$$;
revoke all on function public.get_my_wallet_statement(integer,integer) from public,anon;
grant execute on function public.get_my_wallet_statement(integer,integer) to authenticated;

-- Catalog taxonomy: parent categories remain within existing sector constraints.
insert into public.categories(slug,sector,name_ar,name_fr,name_en,transaction_modes,keywords,sort_order) values
('real-estate','market','العقارات','Immobilier','Real estate',array['sale','rent'],array['منزل','دار','محل','قطعة أرض','أرض','house','land','shop'],10),
('homes','market','المنازل','Maisons','Homes',array['sale','rent'],array['منزل','دار','سكن'],11),
('shops-property','market','المحلات التجارية','Locaux commerciaux','Commercial premises',array['sale','rent'],array['محل','متجر','دكان'],12),
('land','market','القطع الأرضية','Terrains','Land plots',array['sale','rent'],array['أرض','قطعة أرض'],13),
('vehicles-machinery','market','الآليات والمركبات','Véhicules et machines','Vehicles and machinery',array['sale','rent'],array['سيارة','شاحنة','آلة'],20),
('cars','market','السيارات','Voitures','Cars',array['sale','rent'],array['سيارة','مركبة'],21),
('trucks','market','الشاحنات','Camions','Trucks',array['sale','rent'],array['شاحنة','نقل'],22),
('livestock','market','المواشي','Bétail','Livestock',array['sale'],array['إبل','غنم','ضأن','بقر','إيقيارن','ضالة'],30),
('camels','market','الإبل','Chameaux','Camels',array['sale'],array['إبل','ابل'],31),
('sheep-goats','market','الغنم والضأن','Moutons et chèvres','Sheep and goats',array['sale'],array['غنم','ضأن','ماعز'],32),
('cattle','market','البقر','Bovins','Cattle',array['sale'],array['بقر'],33),
('dates-grains-vegetables','market','التمور والحبوب والخضروات','Dattes, céréales et légumes','Dates, grains and vegetables',array['sale'],array['تمر','أرز','فندي','آدلكان','جزر'],40),
('dates','market','التمور','Dattes','Dates',array['sale'],array['تمر'],41),
('rice-grains','market','الأرز والحبوب','Riz et céréales','Rice and grains',array['sale'],array['أرز','فندي','آدلكان','حبوب'],42),
('vegetables','market','الخضروات','Légumes','Vegetables',array['sale'],array['جزر','خضروات'],43),
('clothing','market','الملابس','Vêtements','Clothing',array['sale','rent'],array['ملابس','لباس'],50),
('women-clothing','market','ملابس النساء','Vêtements femme','Women clothing',array['sale','rent'],array['نساء'],51),
('men-clothing','market','ملابس الرجال','Vêtements homme','Men clothing',array['sale','rent'],array['رجال'],52),
('children-clothing','market','ملابس الأطفال','Vêtements enfants','Children clothing',array['sale','rent'],array['أطفال'],53),
('restaurants-food','services','المطاعم والأطعمة','Restaurants et plats','Restaurants and food',array['sale','booking'],array['مطعم','خيمة','غرفة','شاة مشوية','مارو الحوت','كسكس','دجاج'],60),
('restaurant-booking','services','حجز الغرف والخيام','Réservation de salles et tentes','Room and tent booking',array['booking'],array['غرفة','خيمة'],61),
('prepared-food','services','الوجبات والأطعمة','Plats préparés','Prepared food',array['sale'],array['شاة مشوية','مارو الحوت','كسكس','دجاج'],62)
on conflict (slug) do nothing;
update public.categories child set parent_id=parent.id
from public.categories parent
where (child.slug in ('homes','shops-property','land') and parent.slug='real-estate')
   or (child.slug in ('cars','trucks') and parent.slug='vehicles-machinery')
   or (child.slug in ('camels','sheep-goats','cattle') and parent.slug='livestock')
   or (child.slug in ('dates','rice-grains','vegetables') and parent.slug='dates-grains-vegetables')
   or (child.slug in ('women-clothing','men-clothing','children-clothing') and parent.slug='clothing')
   or (child.slug in ('restaurant-booking','prepared-food') and parent.slug='restaurants-food');

comment on table public.trust_reviews is 'Reviews are tied to completed operations; verified_transaction is not user-editable.';
comment on table public.escrow_cases is 'Funds remain held until a verified provider settlement and a documented two-party or dispute resolution.';
comment on table public.wallet_journal_entries is 'Append-only double-entry wallet journal. Correct errors with reversing transactions, never deletes.';

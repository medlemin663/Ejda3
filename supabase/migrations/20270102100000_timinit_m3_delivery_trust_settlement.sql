-- M3: delivery proof, post-delivery trust, and weekly seller settlement previews.
-- Additive only: reuses operations, businesses, deal_commissions and notifications.
-- Partner integrations and real payouts remain disabled until signed contracts/official APIs exist.

create table public.delivery_partners (
  id uuid primary key default gen_random_uuid(),
  partner_key text not null unique check (partner_key ~ '^[a-z0-9][a-z0-9_-]{1,59}$'),
  display_name text not null check (char_length(trim(display_name)) between 2 and 120),
  website_url text,
  coverage_wilayas text[] not null default '{}',
  coverage_communes text[] not null default '{}',
  base_price_mru numeric(14,2) not null default 0 check (base_price_mru >= 0),
  per_km_price_mru numeric(14,2) not null default 0 check (per_km_price_mru >= 0),
  max_weight_kg numeric(10,2) check (max_weight_kg is null or max_weight_kg > 0),
  sla_hours integer not null default 72 check (sla_hours between 1 and 720),
  rating numeric(3,2) not null default 0 check (rating between 0 and 5),
  rating_count integer not null default 0 check (rating_count >= 0),
  integration_mode text not null default 'manual' check (integration_mode in ('manual','api')),
  status text not null default 'pending' check (status in ('pending','active','suspended')),
  constraint active_partner_has_coverage check (status <> 'active' or cardinality(coverage_wilayas) > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint delivery_partner_website_https check (website_url is null or website_url like 'https://%')
);
create index delivery_partners_active_idx on public.delivery_partners(status) where status = 'active';
alter table public.delivery_partners enable row level security;
grant select on public.delivery_partners to anon, authenticated;
revoke insert, update, delete, truncate, references, trigger on public.delivery_partners from anon, authenticated;
grant all on public.delivery_partners to service_role;
create policy "Public active delivery partners" on public.delivery_partners
  for select to anon, authenticated using (status = 'active');

-- Known brands are intentionally not seeded as active: no partner contract/API credentials
-- have been verified. Operations may be manually fulfilled after a partner is approved.
create table public.deliveries (
  id uuid primary key default gen_random_uuid(),
  operation_id uuid not null unique references public.operations(id) on delete restrict,
  partner_id uuid references public.delivery_partners(id) on delete restrict,
  reference text not null unique default ('DL-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12))),
  status text not null default 'pending'
    check (status in ('pending','assigned','picked_up','in_transit','out_for_delivery','delivered','failed','returned')),
  origin_commune text not null default '',
  destination_wilaya text not null default '',
  destination_commune text not null default '',
  pickup_address text not null check (char_length(trim(pickup_address)) between 3 and 500),
  delivery_address text not null check (char_length(trim(delivery_address)) between 3 and 500),
  recipient_name text,
  recipient_phone text,
  weight_kg numeric(10,2) check (weight_kg is null or weight_kg > 0),
  price_mru numeric(14,2) not null default 0 check (price_mru >= 0),
  currency text not null default 'MRU' check (currency = 'MRU'),
  tracking_code text not null unique default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)),
  partner_tracking_reference text,
  estimated_delivery_at timestamptz,
  picked_up_at timestamptz,
  delivered_at timestamptz,
  version integer not null default 0 check (version >= 0),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint delivery_delivered_at check ((status = 'delivered') = (delivered_at is not null)),
  constraint delivery_picked_up_at check (status not in ('picked_up','in_transit','out_for_delivery','delivered') or picked_up_at is not null)
);
create index deliveries_status_created_idx on public.deliveries(status, created_at);
create index deliveries_partner_status_idx on public.deliveries(partner_id, status, created_at desc);
alter table public.deliveries enable row level security;
grant select on public.deliveries to authenticated;
revoke insert, update, delete, truncate, references, trigger on public.deliveries from anon, authenticated;
grant all on public.deliveries to service_role;
create policy "Operation participants read deliveries" on public.deliveries
  for select to authenticated using (
    exists (
      select 1 from public.operations o
      where o.id = operation_id
        and (o.customer_id = (select auth.uid()) or (o.business_id is not null and (select public.is_business_owner(o.business_id))))
    )
  );

create table public.delivery_events (
  id uuid primary key default gen_random_uuid(),
  delivery_id uuid not null references public.deliveries(id) on delete restrict,
  from_status text,
  to_status text not null check (to_status in ('pending','assigned','picked_up','in_transit','out_for_delivery','delivered','failed','returned')),
  actor_id uuid references public.profiles(id) on delete set null,
  event_source text not null default 'platform'
    check (event_source in ('platform','partner_webhook','partner_portal','support','system')),
  external_event_id text,
  note text not null default '' check (char_length(note) <= 1000),
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique(event_source, external_event_id)
);
create index delivery_events_delivery_idx on public.delivery_events(delivery_id, occurred_at desc);
alter table public.delivery_events enable row level security;
grant select on public.delivery_events to authenticated;
revoke insert, update, delete, truncate, references, trigger on public.delivery_events from anon, authenticated;
grant all on public.delivery_events to service_role;
create policy "Operation participants read delivery events" on public.delivery_events
  for select to authenticated using (
    exists (
      select 1 from public.deliveries d join public.operations o on o.id = d.operation_id
      where d.id = delivery_id
        and (o.customer_id = (select auth.uid()) or (o.business_id is not null and (select public.is_business_owner(o.business_id))))
    )
  );

create table public.delivery_proofs (
  id uuid primary key default gen_random_uuid(),
  delivery_id uuid not null references public.deliveries(id) on delete restrict,
  proof_type text not null check (proof_type in ('photo','otp')),
  storage_path text,
  proof_digest text,
  verified boolean not null default false,
  verified_by uuid references public.profiles(id) on delete set null,
  captured_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint delivery_proof_payload check (
    (proof_type = 'photo' and storage_path is not null and proof_digest is null)
    or (proof_type = 'otp' and proof_digest is not null and proof_digest ~ '^[0-9a-f]{64}
  )
);
create index delivery_proofs_delivery_idx on public.delivery_proofs(delivery_id, captured_at desc);
alter table public.delivery_proofs enable row level security;
grant select on public.delivery_proofs to authenticated;
revoke insert, update, delete, truncate, references, trigger on public.delivery_proofs from anon, authenticated;
grant all on public.delivery_proofs to service_role;
create policy "Operation participants read delivery proofs" on public.delivery_proofs
  for select to authenticated using (
    exists (
      select 1 from public.deliveries d join public.operations o on o.id = d.operation_id
      where d.id = delivery_id
        and (o.customer_id = (select auth.uid()) or (o.business_id is not null and (select public.is_business_owner(o.business_id))))
    )
  );

-- Proofs are stored privately. Uploads and proof verification are service-role only.
insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('delivery-proofs', 'delivery-proofs', false, 10485760, array['image/jpeg','image/png','image/webp','image/avif'])
on conflict (id) do nothing;
create policy "Participants read delivery proof files" on storage.objects
  for select to authenticated using (
    bucket_id = 'delivery-proofs'
    and exists (
      select 1 from public.delivery_proofs p
      join public.deliveries d on d.id = p.delivery_id
      join public.operations o on o.id = d.operation_id
      where p.storage_path = name
        and p.verified = true
        and (o.customer_id = (select auth.uid()) or (o.business_id is not null and (select public.is_business_owner(o.business_id))))
    )
  );

create or replace function public.request_delivery(
  p_operation_id uuid,
  p_pickup_address text,
  p_delivery_address text,
  p_destination_wilaya text,
  p_destination_commune text,
  p_weight_kg numeric default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_operation public.operations%rowtype;
  v_order public.orders%rowtype;
  v_partner uuid;
  v_price numeric(14,2);
  v_delivery_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if char_length(trim(coalesce(p_pickup_address,''))) not between 3 and 500
     or char_length(trim(coalesce(p_delivery_address,''))) not between 3 and 500
     or char_length(trim(coalesce(p_destination_wilaya,''))) not between 2 and 100
     or char_length(trim(coalesce(p_destination_commune,''))) not between 2 and 100
     or (p_weight_kg is not null and p_weight_kg <= 0) then
    raise exception 'Invalid delivery details';
  end if;

  select * into v_operation from public.operations where id = p_operation_id for update;
  if not found or v_operation.operation_type <> 'order' then raise exception 'Order operation not found'; end if;
  if v_operation.customer_id <> auth.uid()
     and (v_operation.business_id is null or not public.is_business_owner(v_operation.business_id)) then
    raise exception 'Forbidden';
  end if;
  if v_operation.status not in ('paid','in_progress') then raise exception 'Order must be paid before delivery'; end if;

  select * into v_order from public.orders where id = v_operation.source_id for update;
  if not found then raise exception 'Linked order not found'; end if;

  select p.id, p.base_price_mru
    into v_partner, v_price
  from public.delivery_partners p
  where p.status = 'active'
    and cardinality(p.coverage_wilayas) > 0
    and lower(p_destination_wilaya) = any(select lower(x) from unnest(p.coverage_wilayas) x)
    and (cardinality(p.coverage_communes) = 0 or lower(p_destination_commune) = any(select lower(x) from unnest(p.coverage_communes) x))
    and (p_weight_kg is null or p.max_weight_kg is null or p_weight_kg <= p.max_weight_kg)
  order by
    (p.rating / 5.0) * 0.60
      + (1.0 / greatest(p.sla_hours,1)) * 24.0 * 0.25
      + (1.0 / greatest(p.base_price_mru,1)) * 100.0 * 0.15 desc,
    p.rating_count desc,
    p.id
  limit 1;

  insert into public.deliveries(
    operation_id, partner_id, status, origin_commune, destination_wilaya,
    destination_commune, pickup_address, delivery_address, weight_kg,
    price_mru, created_by
  ) values (
    p_operation_id, v_partner, case when v_partner is null then 'pending' else 'assigned' end,
    coalesce((select b.city from public.businesses b where b.id=v_operation.business_id),''), trim(p_destination_wilaya),
    trim(p_destination_commune), trim(p_pickup_address), trim(p_delivery_address),
    p_weight_kg, coalesce(v_price,0), auth.uid()
  ) returning id into v_delivery_id;

  insert into public.delivery_events(delivery_id, from_status, to_status, actor_id, note)
  values (v_delivery_id, null, case when v_partner is null then 'pending' else 'assigned' end, auth.uid(),
    case when v_partner is null then 'No active partner matched; manual assignment required' else 'Partner matched by coverage, capacity, rating, SLA and base price' end);

  return v_delivery_id;
end;
$$;
revoke execute on function public.request_delivery(uuid,text,text,text,text,numeric) from public, anon;
grant execute on function public.request_delivery(uuid,text,text,text,text,numeric) to authenticated;

create or replace function public.record_delivery_status(
  p_delivery_id uuid,
  p_next_status text,
  p_note text default '',
  p_event_source text default 'platform',
  p_external_event_id text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_delivery public.deliveries%rowtype;
  v_allowed boolean := false;
begin
  if auth.uid() is null and coalesce(current_setting('request.jwt.claim.role',true), nullif(current_setting('request.jwt.claims',true),'')::jsonb ->> 'role','') <> 'service_role' then raise exception 'Authentication required'; end if;
  if p_next_status not in ('pending','assigned','picked_up','in_transit','out_for_delivery','delivered','failed','returned') then raise exception 'Invalid delivery status'; end if;

  select * into v_delivery from public.deliveries where id = p_delivery_id for update;
  if not found then raise exception 'Delivery not found'; end if;

  if coalesce(current_setting('request.jwt.claim.role',true),'') <> 'service_role' then
    if not exists (
      select 1 from public.operations o
      where o.id = v_delivery.operation_id
        and o.business_id is not null
        and public.is_business_owner(o.business_id)
    ) then raise exception 'Only the business owner or delivery service may update delivery status'; end if;
  end if;

  v_allowed := case v_delivery.status
    when 'pending' then p_next_status in ('assigned','failed')
    when 'assigned' then p_next_status in ('picked_up','failed')
    when 'picked_up' then p_next_status in ('in_transit','failed')
    when 'in_transit' then p_next_status in ('out_for_delivery','failed')
    when 'out_for_delivery' then p_next_status in ('delivered','failed')
    when 'failed' then p_next_status = 'returned'
    else false
  end;
  if not v_allowed then raise exception 'Invalid delivery transition: % -> %', v_delivery.status, p_next_status; end if;

  if p_next_status = 'delivered' and not exists (
    select 1 from public.delivery_proofs p where p.delivery_id = p_delivery_id and p.verified = true
  ) then raise exception 'Verified photo or OTP proof is required before delivery completion'; end if;

  update public.deliveries
     set status = p_next_status,
         picked_up_at = case when p_next_status = 'picked_up' then now() else picked_up_at end,
         delivered_at = case when p_next_status = 'delivered' then now() else delivered_at end,
         version = version + 1,
         updated_at = now()
   where id = p_delivery_id;

  insert into public.delivery_events(delivery_id,from_status,to_status,actor_id,event_source,external_event_id,note)
  values (p_delivery_id,v_delivery.status,p_next_status,auth.uid(),p_event_source,p_external_event_id,left(coalesce(p_note,''),1000));

  return p_delivery_id;
end;
$$;
revoke execute on function public.record_delivery_status(uuid,text,text,text,text) from public, anon, authenticated;
grant execute on function public.record_delivery_status(uuid,text,text,text,text) to service_role;

create or replace function public.confirm_delivery_receipt(p_delivery_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_delivery public.deliveries%rowtype;
  v_operation public.operations%rowtype;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select d.* into v_delivery
    from public.deliveries d
    join public.operations o on o.id = d.operation_id
   where d.id = p_delivery_id and o.customer_id = auth.uid()
   for update of d;
  if not found or v_delivery.status <> 'delivered' then raise exception 'Verified delivered order not found'; end if;
  if not exists (select 1 from public.delivery_proofs p where p.delivery_id = p_delivery_id and p.verified = true) then
    raise exception 'Verified delivery proof is required';
  end if;
  select * into v_operation from public.operations where id = v_delivery.operation_id for update;
  if v_operation.status = 'completed' then return v_operation.id; end if;
  if v_operation.status not in ('paid','in_progress') then raise exception 'Operation cannot be completed from current state'; end if;

  update public.operations set status = 'completed', updated_at = now() where id = v_operation.id;
  update public.orders set status = 'completed', updated_at = now() where id = v_operation.source_id;
  insert into public.operation_events(operation_id,actor_id,from_status,to_status,note)
  values (v_operation.id,auth.uid(),v_operation.status,'completed','Buyer confirmed delivery with verified proof');
  insert into public.notifications(user_id,operation_id,title,body)
  values (v_operation.customer_id,v_operation.id,'تم تأكيد استلام الطلب','اكتملت العملية بعد إثبات التسليم.');
  if v_operation.business_id is not null then
    insert into public.notifications(user_id,operation_id,title,body)
    select b.owner_id,v_operation.id,'تم تأكيد استلام الطلب','أكد العميل استلام الطلب وإتمام العملية.'
    from public.businesses b where b.id = v_operation.business_id;
  end if;
  return v_operation.id;
end;
$$;
revoke execute on function public.confirm_delivery_receipt(uuid) from public, anon;
grant execute on function public.confirm_delivery_receipt(uuid) to authenticated;

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  operation_id uuid not null references public.operations(id) on delete restrict,
  delivery_id uuid not null references public.deliveries(id) on delete restrict,
  reviewer_id uuid not null references public.profiles(id) on delete restrict,
  target_user_id uuid not null references public.profiles(id) on delete restrict,
  target_role text not null check (target_role in ('buyer','seller')),
  rating integer not null check (rating between 1 and 5),
  comment text not null default '' check (char_length(comment) <= 1500),
  flagged boolean not null default false,
  flag_reason text,
  created_at timestamptz not null default now(),
  unique(operation_id,reviewer_id,target_role),
  constraint review_not_self check (reviewer_id <> target_user_id)
);
create index reviews_target_created_idx on public.reviews(target_user_id,created_at desc) where flagged = false;
alter table public.reviews enable row level security;
grant select, insert on public.reviews to authenticated;
revoke update, delete, truncate, references, trigger on public.reviews from anon, authenticated;
grant all on public.reviews to service_role;
create policy "Operation participants read reviews" on public.reviews
  for select to authenticated using (
    reviewer_id = (select auth.uid()) or target_user_id = (select auth.uid())
    or exists (select 1 from public.operations o where o.id = operation_id and o.business_id is not null and (select public.is_business_owner(o.business_id)))
  );
create policy "Eligible counterparties create reviews" on public.reviews
  for insert to authenticated with check (
    reviewer_id = (select auth.uid())
    and exists (
      select 1 from public.operations o
      join public.deliveries d on d.operation_id = o.id
      where o.id = operation_id and d.id = delivery_id and d.status = 'delivered'
        and o.status = 'completed'
        and (
          (target_role = 'seller' and o.customer_id = auth.uid()
            and exists (select 1 from public.businesses b where b.id = o.business_id and b.owner_id = target_user_id))
          or
          (target_role = 'buyer' and o.customer_id = target_user_id
            and o.business_id is not null and public.is_business_owner(o.business_id))
        )
    )
  );

create or replace function public.guard_and_flag_review()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_operation public.operations%rowtype;
  v_recent_count integer;
  v_repeat_count integer;
begin
  select * into v_operation from public.operations where id = new.operation_id;
  if not found or v_operation.status <> 'completed'
     or not exists (select 1 from public.deliveries d where d.id = new.delivery_id and d.operation_id = new.operation_id and d.status = 'delivered') then
    raise exception 'Reviews require a completed operation with verified delivery';
  end if;
  if new.reviewer_id <> auth.uid() then raise exception 'Reviewer must be the signed-in user'; end if;

  if new.target_role = 'seller' then
    if v_operation.customer_id <> new.reviewer_id
       or not exists (select 1 from public.businesses b where b.id = v_operation.business_id and b.owner_id = new.target_user_id) then
      raise exception 'Invalid seller review participants';
    end if;
  elsif new.target_role = 'buyer' then
    if new.target_user_id <> v_operation.customer_id
       or v_operation.business_id is null
       or not public.is_business_owner(v_operation.business_id)
       or new.reviewer_id = new.target_user_id then
      raise exception 'Invalid buyer review participants';
    end if;
  end if;

  select count(*) into v_recent_count from public.reviews
   where reviewer_id = new.reviewer_id and created_at > now() - interval '1 hour';
  select count(*) into v_repeat_count from public.reviews
   where reviewer_id = new.reviewer_id and target_user_id = new.target_user_id
     and created_at > now() - interval '30 days';

  if v_recent_count >= 5 then
    new.flagged := true;
    new.flag_reason := 'review_velocity';
  elsif v_repeat_count >= 2 then
    new.flagged := true;
    new.flag_reason := 'repeated_target';
  end if;
  return new;
end;
$$;
create trigger guard_and_flag_review_before_insert before insert on public.reviews
  for each row execute function public.guard_and_flag_review();

create table public.user_reputation (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  average_rating numeric(3,2) not null default 0 check (average_rating between 0 and 5),
  rating_count integer not null default 0 check (rating_count >= 0),
  completed_orders integer not null default 0 check (completed_orders >= 0),
  updated_at timestamptz not null default now()
);
alter table public.user_reputation enable row level security;
grant select on public.user_reputation to authenticated;
revoke insert, update, delete, truncate, references, trigger on public.user_reputation from anon, authenticated;
grant all on public.user_reputation to service_role;
create policy "Public reputation summary" on public.user_reputation for select to authenticated using (true);

create or replace function public.refresh_user_reputation(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare v_avg numeric(3,2); v_count integer; v_completed integer;
begin
  select coalesce(round(avg(rating)::numeric,2),0),count(*)
    into v_avg,v_count from public.reviews where target_user_id = p_user_id and flagged = false;
  select count(*) into v_completed
    from public.operations o
    where o.status = 'completed'
      and (o.customer_id = p_user_id or (o.business_id is not null and exists(select 1 from public.businesses b where b.id=o.business_id and b.owner_id=p_user_id)));
  insert into public.user_reputation(user_id,average_rating,rating_count,completed_orders,updated_at)
  values(p_user_id,v_avg,v_count,v_completed,now())
  on conflict(user_id) do update set average_rating=excluded.average_rating,rating_count=excluded.rating_count,completed_orders=excluded.completed_orders,updated_at=now();
end;
$$;
revoke execute on function public.refresh_user_reputation(uuid) from public, anon, authenticated;
grant execute on function public.refresh_user_reputation(uuid) to service_role;

create or replace function public.refresh_reputation_after_review()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.refresh_user_reputation(new.target_user_id);
  return new;
end;
$$;
create trigger refresh_reputation_after_review_insert after insert on public.reviews
  for each row execute function public.refresh_reputation_after_review();

create table public.settlement_runs (
  id uuid primary key default gen_random_uuid(),
  period_start date not null,
  period_end date not null,
  status text not null default 'preview' check (status in ('preview','queued','processing','completed','failed')),
  total_sellers integer not null default 0 check (total_sellers >= 0),
  total_amount_mru numeric(14,2) not null default 0 check (total_amount_mru >= 0),
  created_at timestamptz not null default now(),
  unique(period_start,period_end),
  constraint settlement_week_is_seven_days check (period_end - period_start = 7)
);
create table public.settlement_items (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.settlement_runs(id) on delete restrict,
  business_id uuid not null references public.businesses(id) on delete restrict,
  seller_id uuid not null references public.profiles(id) on delete restrict,
  amount_mru numeric(14,2) not null check (amount_mru >= 500),
  status text not null default 'preview' check (status in ('preview','queued','processing','completed','failed')),
  payout_method text not null default 'unconfigured' check (payout_method in ('unconfigured','bankily')),
  payout_reference text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(run_id,business_id),
  constraint settlement_paid_reference check (status <> 'completed' or (payout_method = 'bankily' and payout_reference is not null and char_length(trim(payout_reference)) >= 6))
);
create index settlement_items_seller_idx on public.settlement_items(seller_id,status,created_at desc);
alter table public.settlement_runs enable row level security;
alter table public.settlement_items enable row level security;
grant select on public.settlement_runs,public.settlement_items to authenticated;
revoke insert, update, delete, truncate, references, trigger on public.settlement_runs,public.settlement_items from anon,authenticated;
grant all on public.settlement_runs,public.settlement_items to service_role;
create policy "Sellers read own settlement items" on public.settlement_items
  for select to authenticated using (seller_id = (select auth.uid()));
create policy "Sellers read own settlement runs" on public.settlement_runs
  for select to authenticated using (exists(select 1 from public.settlement_items i where i.run_id=settlement_runs.id and i.seller_id=(select auth.uid())));

-- A preview is deliberately not a payout and does not reserve/debit the ledger.
-- Actual transfers remain blocked until Bankily's official payout API and legal
-- operating approval are configured. No dry-run path can mark an item completed.
create or replace function public.preview_weekly_settlement(p_period_start date)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_run_id uuid;
  v_period_end date;
  v_total_sellers integer;
  v_total numeric(14,2);
begin
  if coalesce(current_setting('request.jwt.claim.role',true),'') <> 'service_role' then raise exception 'Settlement preview is server-only'; end if;
  if extract(isodow from p_period_start) <> 7 then raise exception 'Settlement period must start on Sunday'; end if;
  v_period_end := p_period_start + 7;

  insert into public.settlement_runs(period_start,period_end,status)
  values(p_period_start,v_period_end,'preview')
  on conflict(period_start,period_end) do update set period_end=excluded.period_end
  returning id into v_run_id;

  insert into public.settlement_items(run_id,business_id,seller_id,amount_mru)
  select v_run_id,b.id,b.owner_id,round(sum(dc.eligible_amount_mru-dc.platform_amount_mru-dc.customer_referral_amount_mru-dc.merchant_referral_amount_mru),2)
  from public.deliveries d
  join public.operations o on o.id=d.operation_id
  join public.businesses b on b.id=o.business_id
  join public.deal_commissions dc on dc.operation_id=o.id and dc.status='recorded'
  where d.status='delivered'
    and d.delivered_at >= (p_period_start::timestamp at time zone 'UTC')
    and d.delivered_at < (v_period_end::timestamp at time zone 'UTC')
    and o.status='completed'
  group by b.id,b.owner_id
  having round(sum(dc.eligible_amount_mru-dc.platform_amount_mru-dc.customer_referral_amount_mru-dc.merchant_referral_amount_mru),2) >= 500
  on conflict(run_id,business_id) do nothing;

  select count(*),coalesce(sum(amount_mru),0)
    into v_total_sellers,v_total
    from public.settlement_items where run_id=v_run_id;
  update public.settlement_runs set total_sellers=v_total_sellers,total_amount_mru=v_total where id=v_run_id;
  return v_run_id;
end;
$$;
revoke execute on function public.preview_weekly_settlement(date) from public,anon,authenticated;
grant execute on function public.preview_weekly_settlement(date) to service_role;

create or replace function public.prevent_settlement_item_tamper()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if old.status = 'completed' and (
    new.status is distinct from old.status
    or new.amount_mru is distinct from old.amount_mru
    or new.seller_id is distinct from old.seller_id
    or new.business_id is distinct from old.business_id
    or new.payout_method is distinct from old.payout_method
    or new.payout_reference is distinct from old.payout_reference
    or new.run_id is distinct from old.run_id
  ) then
    raise exception 'Completed settlement items are immutable';
  end if;
  return new;
end;
$$;
create trigger prevent_settlement_item_tamper_before_update before update on public.settlement_items
  for each row execute function public.prevent_settlement_item_tamper();

insert into public.delivery_partners(partner_key,display_name,integration_mode,status)
values ('general','General','manual','pending'),('deligo','Deligo','manual','pending'),('flaash','Flaash','manual','pending')
on conflict(partner_key) do nothing;

-- Partners remain pending until an operator verifies the partner, contract,
-- coverage, service levels and credentials before setting status=active.
 and storage_path is null)
  )
);
create index delivery_proofs_delivery_idx on public.delivery_proofs(delivery_id, captured_at desc);
alter table public.delivery_proofs enable row level security;
grant select on public.delivery_proofs to authenticated;
revoke insert, update, delete, truncate, references, trigger on public.delivery_proofs from anon, authenticated;
grant all on public.delivery_proofs to service_role;
create policy "Operation participants read delivery proofs" on public.delivery_proofs
  for select to authenticated using (
    exists (
      select 1 from public.deliveries d join public.operations o on o.id = d.operation_id
      where d.id = delivery_id
        and (o.customer_id = (select auth.uid()) or (o.business_id is not null and (select public.is_business_owner(o.business_id))))
    )
  );

-- Proofs are stored privately. Uploads and proof verification are service-role only.
insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('delivery-proofs', 'delivery-proofs', false, 10485760, array['image/jpeg','image/png','image/webp','image/avif'])
on conflict (id) do nothing;
create policy "Participants read delivery proof files" on storage.objects
  for select to authenticated using (
    bucket_id = 'delivery-proofs'
    and exists (
      select 1 from public.delivery_proofs p
      join public.deliveries d on d.id = p.delivery_id
      join public.operations o on o.id = d.operation_id
      where p.storage_path = name
        and p.verified = true
        and (o.customer_id = (select auth.uid()) or (o.business_id is not null and (select public.is_business_owner(o.business_id))))
    )
  );

create or replace function public.request_delivery(
  p_operation_id uuid,
  p_pickup_address text,
  p_delivery_address text,
  p_destination_wilaya text,
  p_destination_commune text,
  p_weight_kg numeric default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_operation public.operations%rowtype;
  v_order public.orders%rowtype;
  v_partner uuid;
  v_price numeric(14,2);
  v_delivery_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if char_length(trim(coalesce(p_pickup_address,''))) not between 3 and 500
     or char_length(trim(coalesce(p_delivery_address,''))) not between 3 and 500
     or char_length(trim(coalesce(p_destination_wilaya,''))) not between 2 and 100
     or char_length(trim(coalesce(p_destination_commune,''))) not between 2 and 100
     or (p_weight_kg is not null and p_weight_kg <= 0) then
    raise exception 'Invalid delivery details';
  end if;

  select * into v_operation from public.operations where id = p_operation_id for update;
  if not found or v_operation.operation_type <> 'order' then raise exception 'Order operation not found'; end if;
  if v_operation.customer_id <> auth.uid()
     and (v_operation.business_id is null or not public.is_business_owner(v_operation.business_id)) then
    raise exception 'Forbidden';
  end if;
  if v_operation.status not in ('paid','in_progress') then raise exception 'Order must be paid before delivery'; end if;

  select * into v_order from public.orders where id = v_operation.source_id for update;
  if not found then raise exception 'Linked order not found'; end if;

  select p.id, p.base_price_mru
    into v_partner, v_price
  from public.delivery_partners p
  where p.status = 'active'
    and (cardinality(p.coverage_wilayas) = 0 or lower(p_destination_wilaya) = any(select lower(x) from unnest(p.coverage_wilayas) x))
    and (cardinality(p.coverage_communes) = 0 or lower(p_destination_commune) = any(select lower(x) from unnest(p.coverage_communes) x))
    and (p_weight_kg is null or p.max_weight_kg is null or p_weight_kg <= p.max_weight_kg)
  order by
    (p.rating / 5.0) * 0.60
      + (1.0 / greatest(p.sla_hours,1)) * 24.0 * 0.25
      + (1.0 / greatest(p.base_price_mru,1)) * 100.0 * 0.15 desc,
    p.rating_count desc,
    p.id
  limit 1;

  insert into public.deliveries(
    operation_id, partner_id, status, origin_commune, destination_wilaya,
    destination_commune, pickup_address, delivery_address, weight_kg,
    price_mru, created_by
  ) values (
    p_operation_id, v_partner, case when v_partner is null then 'pending' else 'assigned' end,
    coalesce(v_order.delivery_address,''), trim(p_destination_wilaya),
    trim(p_destination_commune), trim(p_pickup_address), trim(p_delivery_address),
    p_weight_kg, coalesce(v_price,0), auth.uid()
  ) returning id into v_delivery_id;

  insert into public.delivery_events(delivery_id, from_status, to_status, actor_id, note)
  values (v_delivery_id, null, case when v_partner is null then 'pending' else 'assigned' end, auth.uid(),
    case when v_partner is null then 'No active partner matched; manual assignment required' else 'Partner matched by coverage, capacity, rating, SLA and base price' end);

  return v_delivery_id;
end;
$$;
revoke execute on function public.request_delivery(uuid,text,text,text,text,numeric) from public, anon;
grant execute on function public.request_delivery(uuid,text,text,text,text,numeric) to authenticated;

create or replace function public.record_delivery_status(
  p_delivery_id uuid,
  p_next_status text,
  p_note text default '',
  p_event_source text default 'platform',
  p_external_event_id text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_delivery public.deliveries%rowtype;
  v_allowed boolean := false;
begin
  if auth.uid() is null and current_user <> 'service_role' then raise exception 'Authentication required'; end if;
  if p_next_status not in ('pending','assigned','picked_up','in_transit','out_for_delivery','delivered','failed','returned') then raise exception 'Invalid delivery status'; end if;

  select * into v_delivery from public.deliveries where id = p_delivery_id for update;
  if not found then raise exception 'Delivery not found'; end if;

  if current_user <> 'service_role' then
    if not exists (
      select 1 from public.operations o
      where o.id = v_delivery.operation_id
        and o.business_id is not null
        and public.is_business_owner(o.business_id)
    ) then raise exception 'Only the business owner or delivery service may update delivery status'; end if;
  end if;

  v_allowed := case v_delivery.status
    when 'pending' then p_next_status in ('assigned','failed')
    when 'assigned' then p_next_status in ('picked_up','failed')
    when 'picked_up' then p_next_status in ('in_transit','failed')
    when 'in_transit' then p_next_status in ('out_for_delivery','failed')
    when 'out_for_delivery' then p_next_status in ('delivered','failed')
    when 'failed' then p_next_status = 'returned'
    else false
  end;
  if not v_allowed then raise exception 'Invalid delivery transition: % -> %', v_delivery.status, p_next_status; end if;

  if p_next_status = 'delivered' and not exists (
    select 1 from public.delivery_proofs p where p.delivery_id = p_delivery_id and p.verified = true
  ) then raise exception 'Verified photo or OTP proof is required before delivery completion'; end if;

  update public.deliveries
     set status = p_next_status,
         picked_up_at = case when p_next_status = 'picked_up' then now() else picked_up_at end,
         delivered_at = case when p_next_status = 'delivered' then now() else delivered_at end,
         version = version + 1,
         updated_at = now()
   where id = p_delivery_id;

  insert into public.delivery_events(delivery_id,from_status,to_status,actor_id,event_source,external_event_id,note)
  values (p_delivery_id,v_delivery.status,p_next_status,auth.uid(),p_event_source,p_external_event_id,left(coalesce(p_note,''),1000));

  return p_delivery_id;
end;
$$;
revoke execute on function public.record_delivery_status(uuid,text,text,text,text) from public, anon, authenticated;
grant execute on function public.record_delivery_status(uuid,text,text,text,text) to service_role;

create or replace function public.confirm_delivery_receipt(p_delivery_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_delivery public.deliveries%rowtype;
  v_operation public.operations%rowtype;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select d.* into v_delivery
    from public.deliveries d
    join public.operations o on o.id = d.operation_id
   where d.id = p_delivery_id and o.customer_id = auth.uid()
   for update of d;
  if not found or v_delivery.status <> 'delivered' then raise exception 'Verified delivered order not found'; end if;
  if not exists (select 1 from public.delivery_proofs p where p.delivery_id = p_delivery_id and p.verified = true) then
    raise exception 'Verified delivery proof is required';
  end if;
  select * into v_operation from public.operations where id = v_delivery.operation_id for update;
  if v_operation.status = 'completed' then return v_operation.id; end if;
  if v_operation.status not in ('paid','in_progress') then raise exception 'Operation cannot be completed from current state'; end if;

  update public.operations set status = 'completed', updated_at = now() where id = v_operation.id;
  update public.orders set status = 'completed', updated_at = now() where id = v_operation.source_id;
  insert into public.operation_events(operation_id,actor_id,from_status,to_status,note)
  values (v_operation.id,auth.uid(),v_operation.status,'completed','Buyer confirmed delivery with verified proof');
  insert into public.notifications(user_id,operation_id,title,body)
  values (v_operation.customer_id,v_operation.id,'تم تأكيد استلام الطلب','اكتملت العملية بعد إثبات التسليم.');
  if v_operation.business_id is not null then
    insert into public.notifications(user_id,operation_id,title,body)
    select b.owner_id,v_operation.id,'تم تأكيد استلام الطلب','أكد العميل استلام الطلب وإتمام العملية.'
    from public.businesses b where b.id = v_operation.business_id;
  end if;
  return v_operation.id;
end;
$$;
revoke execute on function public.confirm_delivery_receipt(uuid) from public, anon;
grant execute on function public.confirm_delivery_receipt(uuid) to authenticated;

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  operation_id uuid not null references public.operations(id) on delete restrict,
  delivery_id uuid not null references public.deliveries(id) on delete restrict,
  reviewer_id uuid not null references public.profiles(id) on delete restrict,
  target_user_id uuid not null references public.profiles(id) on delete restrict,
  target_role text not null check (target_role in ('buyer','seller')),
  rating integer not null check (rating between 1 and 5),
  comment text not null default '' check (char_length(comment) <= 1500),
  flagged boolean not null default false,
  flag_reason text,
  created_at timestamptz not null default now(),
  unique(operation_id,reviewer_id,target_role),
  constraint review_not_self check (reviewer_id <> target_user_id)
);
create index reviews_target_created_idx on public.reviews(target_user_id,created_at desc) where flagged = false;
alter table public.reviews enable row level security;
grant select, insert on public.reviews to authenticated;
revoke update, delete, truncate, references, trigger on public.reviews from anon, authenticated;
grant all on public.reviews to service_role;
create policy "Operation participants read reviews" on public.reviews
  for select to authenticated using (
    reviewer_id = (select auth.uid()) or target_user_id = (select auth.uid())
    or exists (select 1 from public.operations o where o.id = operation_id and o.business_id is not null and (select public.is_business_owner(o.business_id)))
  );
create policy "Eligible counterparties create reviews" on public.reviews
  for insert to authenticated with check (
    reviewer_id = (select auth.uid())
    and exists (
      select 1 from public.operations o
      join public.deliveries d on d.operation_id = o.id
      where o.id = operation_id and d.id = delivery_id and d.status = 'delivered'
        and o.status = 'completed'
        and (
          (target_role = 'seller' and o.customer_id = auth.uid()
            and exists (select 1 from public.businesses b where b.id = o.business_id and b.owner_id = target_user_id))
          or
          (target_role = 'buyer' and o.customer_id = target_user_id
            and o.business_id is not null and public.is_business_owner(o.business_id))
        )
    )
  );

create or replace function public.guard_and_flag_review()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_operation public.operations%rowtype;
  v_recent_count integer;
  v_repeat_count integer;
begin
  select * into v_operation from public.operations where id = new.operation_id;
  if not found or v_operation.status <> 'completed'
     or not exists (select 1 from public.deliveries d where d.id = new.delivery_id and d.operation_id = new.operation_id and d.status = 'delivered') then
    raise exception 'Reviews require a completed operation with verified delivery';
  end if;
  if new.reviewer_id <> auth.uid() then raise exception 'Reviewer must be the signed-in user'; end if;

  if new.target_role = 'seller' then
    if v_operation.customer_id <> new.reviewer_id
       or not exists (select 1 from public.businesses b where b.id = v_operation.business_id and b.owner_id = new.target_user_id) then
      raise exception 'Invalid seller review participants';
    end if;
  elsif new.target_role = 'buyer' then
    if new.target_user_id <> v_operation.customer_id
       or v_operation.business_id is null
       or not public.is_business_owner(v_operation.business_id)
       or new.reviewer_id = new.target_user_id then
      raise exception 'Invalid buyer review participants';
    end if;
  end if;

  select count(*) into v_recent_count from public.reviews
   where reviewer_id = new.reviewer_id and created_at > now() - interval '1 hour';
  select count(*) into v_repeat_count from public.reviews
   where reviewer_id = new.reviewer_id and target_user_id = new.target_user_id
     and created_at > now() - interval '30 days';

  if v_recent_count >= 5 then
    new.flagged := true;
    new.flag_reason := 'review_velocity';
  elsif v_repeat_count >= 2 then
    new.flagged := true;
    new.flag_reason := 'repeated_target';
  end if;
  return new;
end;
$$;
create trigger guard_and_flag_review_before_insert before insert on public.reviews
  for each row execute function public.guard_and_flag_review();

create table public.user_reputation (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  average_rating numeric(3,2) not null default 0 check (average_rating between 0 and 5),
  rating_count integer not null default 0 check (rating_count >= 0),
  completed_orders integer not null default 0 check (completed_orders >= 0),
  updated_at timestamptz not null default now()
);
alter table public.user_reputation enable row level security;
grant select on public.user_reputation to authenticated;
revoke insert, update, delete, truncate, references, trigger on public.user_reputation from anon, authenticated;
grant all on public.user_reputation to service_role;
create policy "Public reputation summary" on public.user_reputation for select to authenticated using (true);

create or replace function public.refresh_user_reputation(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare v_avg numeric(3,2); v_count integer; v_completed integer;
begin
  select coalesce(round(avg(rating)::numeric,2),0),count(*)
    into v_avg,v_count from public.reviews where target_user_id = p_user_id and flagged = false;
  select count(*) into v_completed
    from public.operations o
    where o.status = 'completed'
      and (o.customer_id = p_user_id or (o.business_id is not null and exists(select 1 from public.businesses b where b.id=o.business_id and b.owner_id=p_user_id)));
  insert into public.user_reputation(user_id,average_rating,rating_count,completed_orders,updated_at)
  values(p_user_id,v_avg,v_count,v_completed,now())
  on conflict(user_id) do update set average_rating=excluded.average_rating,rating_count=excluded.rating_count,completed_orders=excluded.completed_orders,updated_at=now();
end;
$$;
revoke execute on function public.refresh_user_reputation(uuid) from public, anon, authenticated;
grant execute on function public.refresh_user_reputation(uuid) to service_role;

create or replace function public.refresh_reputation_after_review()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.refresh_user_reputation(new.target_user_id);
  return new;
end;
$$;
create trigger refresh_reputation_after_review_insert after insert on public.reviews
  for each row execute function public.refresh_reputation_after_review();

create table public.settlement_runs (
  id uuid primary key default gen_random_uuid(),
  period_start date not null,
  period_end date not null,
  status text not null default 'preview' check (status in ('preview','queued','processing','completed','failed')),
  total_sellers integer not null default 0 check (total_sellers >= 0),
  total_amount_mru numeric(14,2) not null default 0 check (total_amount_mru >= 0),
  created_at timestamptz not null default now(),
  unique(period_start,period_end),
  constraint settlement_week_is_seven_days check (period_end - period_start = 7)
);
create table public.settlement_items (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.settlement_runs(id) on delete restrict,
  business_id uuid not null references public.businesses(id) on delete restrict,
  seller_id uuid not null references public.profiles(id) on delete restrict,
  amount_mru numeric(14,2) not null check (amount_mru >= 500),
  status text not null default 'preview' check (status in ('preview','queued','processing','completed','failed')),
  payout_method text not null default 'unconfigured' check (payout_method in ('unconfigured','bankily')),
  payout_reference text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(run_id,business_id),
  constraint settlement_paid_reference check (status <> 'completed' or (payout_method = 'bankily' and payout_reference is not null and char_length(trim(payout_reference)) >= 6))
);
create index settlement_items_seller_idx on public.settlement_items(seller_id,status,created_at desc);
alter table public.settlement_runs enable row level security;
alter table public.settlement_items enable row level security;
grant select on public.settlement_runs,public.settlement_items to authenticated;
revoke insert, update, delete, truncate, references, trigger on public.settlement_runs,public.settlement_items from anon,authenticated;
grant all on public.settlement_runs,public.settlement_items to service_role;
create policy "Sellers read own settlement items" on public.settlement_items
  for select to authenticated using (seller_id = (select auth.uid()));
create policy "Sellers read own settlement runs" on public.settlement_runs
  for select to authenticated using (exists(select 1 from public.settlement_items i where i.run_id=id and i.seller_id=(select auth.uid())));

-- A preview is deliberately not a payout and does not reserve/debit the ledger.
-- Actual transfers remain blocked until Bankily's official payout API and legal
-- operating approval are configured. No dry-run path can mark an item completed.
create or replace function public.preview_weekly_settlement(p_period_start date)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_run_id uuid;
  v_period_end date;
  v_total_sellers integer;
  v_total numeric(14,2);
begin
  if current_user <> 'service_role' then raise exception 'Settlement preview is server-only'; end if;
  if extract(isodow from p_period_start) <> 7 then raise exception 'Settlement period must start on Sunday'; end if;
  v_period_end := p_period_start + 7;

  insert into public.settlement_runs(period_start,period_end,status)
  values(p_period_start,v_period_end,'preview')
  on conflict(period_start,period_end) do update set period_end=excluded.period_end
  returning id into v_run_id;

  insert into public.settlement_items(run_id,business_id,seller_id,amount_mru)
  select v_run_id,b.id,b.owner_id,round(sum(dc.eligible_amount_mru-dc.platform_amount_mru-dc.customer_referral_amount_mru-dc.merchant_referral_amount_mru),2)
  from public.deliveries d
  join public.operations o on o.id=d.operation_id
  join public.businesses b on b.id=o.business_id
  join public.deal_commissions dc on dc.operation_id=o.id and dc.status='recorded'
  where d.status='delivered'
    and d.delivered_at >= (p_period_start::timestamp at time zone 'UTC')
    and d.delivered_at < (v_period_end::timestamp at time zone 'UTC')
    and o.status='completed'
  group by b.id,b.owner_id
  having round(sum(dc.eligible_amount_mru-dc.platform_amount_mru-dc.customer_referral_amount_mru-dc.merchant_referral_amount_mru),2) >= 500
  on conflict(run_id,business_id) do nothing;

  select count(*),coalesce(sum(amount_mru),0)
    into v_total_sellers,v_total
    from public.settlement_items where run_id=v_run_id;
  update public.settlement_runs set total_sellers=v_total_sellers,total_amount_mru=v_total where id=v_run_id;
  return v_run_id;
end;
$$;
revoke execute on function public.preview_weekly_settlement(date) from public,anon,authenticated;
grant execute on function public.preview_weekly_settlement(date) to service_role;

create or replace function public.prevent_settlement_item_tamper()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if old.status = 'completed' and (
    new.status is distinct from old.status
    or new.amount_mru is distinct from old.amount_mru
    or new.seller_id is distinct from old.seller_id
    or new.business_id is distinct from old.business_id
    or new.payout_method is distinct from old.payout_method
    or new.payout_reference is distinct from old.payout_reference
    or new.run_id is distinct from old.run_id
  ) then
    raise exception 'Completed settlement items are immutable';
  end if;
  return new;
end;
$$;
create trigger prevent_settlement_item_tamper_before_update before update on public.settlement_items
  for each row execute function public.prevent_settlement_item_tamper();

-- No active providers are inserted here. An operator must verify the partner,
-- contract, coverage, service levels and credentials before setting status=active.


create or replace function public.reject_delivery_history_mutation()
returns trigger language plpgsql set search_path = public as $$
begin raise exception 'Delivery history and proof records are immutable'; end;
$$;
create trigger delivery_events_immutable before update or delete on public.delivery_events for each row execute function public.reject_delivery_history_mutation();
create trigger delivery_proofs_immutable before update or delete on public.delivery_proofs for each row execute function public.reject_delivery_history_mutation();

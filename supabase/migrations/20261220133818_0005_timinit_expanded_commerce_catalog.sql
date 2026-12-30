alter table public.products add column condition text not null default 'new' check (condition in ('new','used_excellent','used_good','used_fair','needs_repair','parts'));
alter table public.products add column sale_type text not null default 'retail' check (sale_type in ('retail','wholesale','both'));
alter table public.products add column unit text not null default 'piece';
alter table public.products add column attributes jsonb not null default '{}'::jsonb;
alter table public.products add column media_urls text[] not null default '{}'::text[];
alter table public.products add column video_url text;
alter table public.rental_items add column attributes jsonb not null default '{}'::jsonb;
alter table public.rental_items add column media_urls text[] not null default '{}'::text[];
alter table public.rental_items add column video_url text;
alter table public.rental_items add column price_per_hour_mru numeric(14,2) check (price_per_hour_mru >= 0);
alter table public.rental_items add column price_per_week_mru numeric(14,2) check (price_per_week_mru >= 0);
alter table public.rental_items add column price_per_month_mru numeric(14,2) check (price_per_month_mru >= 0);

create table public.favorites (
  user_id uuid not null references public.profiles(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(user_id,product_id)
);
grant select,insert,delete on public.favorites to authenticated;
grant all on public.favorites to service_role;
alter table public.favorites enable row level security;
create index favorites_product_idx on public.favorites(product_id);
create policy "Users read own favorites" on public.favorites for select to authenticated using (user_id = (select auth.uid()));
create policy "Users add own favorites" on public.favorites for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Users remove own favorites" on public.favorites for delete to authenticated using (user_id = (select auth.uid()));

create table public.listing_offers (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  buyer_id uuid not null references public.profiles(id) on delete cascade,
  amount_mru numeric(14,2) not null check (amount_mru > 0),
  message text not null default '' check (char_length(message) <= 1000),
  status text not null default 'pending' check (status in ('pending','accepted','rejected','withdrawn')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select,insert on public.listing_offers to authenticated;
grant all on public.listing_offers to service_role;
alter table public.listing_offers enable row level security;
create index listing_offers_buyer_idx on public.listing_offers(buyer_id,created_at desc);
create index listing_offers_product_idx on public.listing_offers(product_id,created_at desc);
create policy "Offer participants read" on public.listing_offers for select to authenticated using (buyer_id = (select auth.uid()) or exists (select 1 from public.products p join public.stores s on s.id = p.store_id where p.id = product_id and (select public.is_business_owner(s.business_id))));
create policy "Buyers create offers" on public.listing_offers for insert to authenticated with check (buyer_id = (select auth.uid()) and status = 'pending');

create or replace function public.respond_listing_offer(p_offer_id uuid,p_status text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_offer record;
begin
  if p_status not in ('accepted','rejected','withdrawn') then raise exception 'Invalid offer status'; end if;
  select * into v_offer from public.listing_offers where id = p_offer_id for update;
  if not found or v_offer.status <> 'pending' then raise exception 'Offer is not pending'; end if;
  if p_status = 'withdrawn' then
    if v_offer.buyer_id <> auth.uid() then raise exception 'Forbidden'; end if;
  elsif not exists (select 1 from public.products p join public.stores s on s.id = p.store_id where p.id = v_offer.product_id and public.is_business_owner(s.business_id)) then raise exception 'Forbidden'; end if;
  update public.listing_offers set status = p_status, updated_at = now() where id = p_offer_id;
  insert into public.notifications(user_id,title,body,kind) values (v_offer.buyer_id,'تحديث عرض السعر','حالة العرض: ' || p_status,'operation');
  return p_offer_id;
end;
$$;
revoke execute on function public.respond_listing_offer(uuid,text) from public,anon;
grant execute on function public.respond_listing_offer(uuid,text) to authenticated;

create index payment_collections_collected_by_idx on public.payment_collections(collected_by);

insert into public.categories(slug,sector,name_ar,name_fr,name_en) values
('phones','market','الهواتف والاتصالات','Téléphones et télécoms','Phones & telecom'),
('computers','market','الحواسيب','Ordinateurs','Computers'),
('appliances','market','الأجهزة الكهربائية','Électroménager','Appliances'),
('building-materials','market','مواد البناء','Matériaux de construction','Building materials'),
('construction-tools','market','أدوات ومعدات البناء','Outils de construction','Construction tools'),
('livestock','market','الماشية والحيوانات','Bétail et animaux','Livestock'),
('real-estate-sale','market','العقارات للبيع','Immobilier à vendre','Property for sale'),
('vehicles-sale','market','السيارات والمركبات للبيع','Véhicules à vendre','Vehicles for sale'),
('auto-parts','market','قطع غيار السيارات','Pièces automobiles','Auto parts'),
('mens-fashion','market','ملابس الرجال','Mode homme','Men’s fashion'),
('womens-fashion','market','ملابس النساء','Mode femme','Women’s fashion'),
('kids-fashion','market','ملابس الأطفال','Mode enfant','Kids’ fashion'),
('jewelry','market','الحلي والمجوهرات','Bijoux','Jewelry'),
('staple-food','market','المواد الغذائية الأساسية','Produits alimentaires de base','Staple foods'),
('dates','market','التمور','Dattes','Dates'),
('vegetables','market','الخضروات','Légumes','Vegetables'),
('fruits','market','الفواكه','Fruits','Fruits'),
('meat','market','اللحوم','Viandes','Meat'),
('fish','market','الأسماك','Poissons','Fish'),
('poultry','market','الدجاج والدواجن','Volaille','Poultry'),
('bedding','market','الأفرشة ومستلزمات النوم','Literie','Bedding'),
('used-products','market','منتجات مستعملة','Produits d’occasion','Used products'),
('furniture','market','الأثاث والمفروشات','Meubles','Furniture'),
('doors-windows','market','الأبواب والنوافذ','Portes et fenêtres','Doors & windows'),
('plumbing','services','السباكة','Plomberie','Plumbing'),
('mechanics','services','الميكانيك','Mécanique','Mechanics'),
('electricians','services','الكهرباء','Électricité','Electrical services'),
('solar','services','الطاقة الشمسية','Énergie solaire','Solar energy'),
('beauty','services','العناية الشخصية','Soins personnels','Personal care'),
('technical-services','services','الخدمات الفنية','Services techniques','Technical services'),
('logistics-services','services','الخدمات اللوجستية','Services logistiques','Logistics services'),
('generators','rental','المولدات','Groupes électrogènes','Generators'),
('pumps','rental','المضخات','Pompes','Pumps'),
('heavy-equipment','rental','المعدات الثقيلة','Équipement lourd','Heavy equipment'),
('vehicles-rental','rental','تأجير المركبات','Location de véhicules','Vehicle rental'),
('real-estate-rental','rental','العقارات للإيجار','Immobilier à louer','Property rental'),
('halls','rental','القاعات','Salles','Event halls'),
('land-rental','rental','الأراضي للتأجير','Terrains à louer','Land rental')
on conflict(slug) do nothing;

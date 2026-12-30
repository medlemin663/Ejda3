create type public.app_role as enum ('customer','seller','service_provider','equipment_owner','transport_company','driver','platform_admin');
create type public.business_member_role as enum ('owner','manager','accountant','sales_agent','booking_agent','transport_agent','employee','read_only');

create table public.cities (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name_ar text not null,
  name_fr text not null,
  wilaya_ar text not null,
  wilaya_fr text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
grant select on public.cities to anon, authenticated;
grant all on public.cities to service_role;
alter table public.cities enable row level security;
create policy "Public active cities" on public.cities for select to anon, authenticated using (is_active = true);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  sector text not null check (sector in ('market','services','rental','transport')),
  name_ar text not null,
  name_fr text not null,
  name_en text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
grant select on public.categories to anon, authenticated;
grant all on public.categories to service_role;
alter table public.categories enable row level security;
create policy "Public active categories" on public.categories for select to anon, authenticated using (is_active = true);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  phone text unique,
  avatar_url text,
  city text not null default '',
  preferred_language text not null default 'ar' check (preferred_language in ('ar','fr','en')),
  referral_code text not null unique default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
  referred_by uuid references public.profiles(id) on delete set null,
  terms_accepted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;
create policy "Users read own profile" on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "Users update own profile" on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);
grant select, insert, delete on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

create policy "Users read own roles" on public.user_roles for select to authenticated using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'platform_admin')));
create policy "Users add non-admin roles" on public.user_roles for insert to authenticated with check (user_id = (select auth.uid()) and role <> 'platform_admin');
create policy "Users remove non-admin roles" on public.user_roles for delete to authenticated using (user_id = (select auth.uid()) and role <> 'platform_admin');

create table public.businesses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete restrict,
  name text not null check (char_length(name) between 2 and 120),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  business_type text not null check (business_type in ('individual','shop','organization','service_provider','rental','transport')),
  description text not null default '' check (char_length(description) <= 2000),
  city text not null default '',
  phone text not null default '',
  verification_level integer not null default 1 check (verification_level between 1 and 6),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, insert, update on public.businesses to anon, authenticated;
grant all on public.businesses to service_role;
alter table public.businesses enable row level security;
create index businesses_owner_id_idx on public.businesses(owner_id, created_at desc);
create policy "Public active businesses" on public.businesses for select to anon using (is_active = true);
create policy "Owners and public read businesses" on public.businesses for select to authenticated using (is_active = true or owner_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'platform_admin')));
create policy "Users create businesses" on public.businesses for insert to authenticated with check (owner_id = (select auth.uid()) and verification_level = 1);
create policy "Owners update businesses" on public.businesses for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()) and verification_level = 1);

create or replace function public.is_business_owner(_business_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.businesses where id = _business_id and owner_id = (select auth.uid()))
$$;
revoke execute on function public.is_business_owner(uuid) from public, anon;
grant execute on function public.is_business_owner(uuid) to authenticated, service_role;

create table public.business_members (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role public.business_member_role not null default 'employee',
  created_at timestamptz not null default now(),
  unique (business_id, user_id)
);
grant select, insert, update, delete on public.business_members to authenticated;
grant all on public.business_members to service_role;
alter table public.business_members enable row level security;
create index business_members_user_business_idx on public.business_members(user_id, business_id);
create index business_members_business_idx on public.business_members(business_id);
create policy "Members read own memberships" on public.business_members for select to authenticated using (user_id = (select auth.uid()) or (select public.is_business_owner(business_id)));
create policy "Owners add members" on public.business_members for insert to authenticated with check ((select public.is_business_owner(business_id)) and role <> 'owner');
create policy "Owners update members" on public.business_members for update to authenticated using ((select public.is_business_owner(business_id))) with check ((select public.is_business_owner(business_id)) and role <> 'owner');
create policy "Owners remove members" on public.business_members for delete to authenticated using ((select public.is_business_owner(business_id)) and role <> 'owner');

create table public.stores (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 120),
  description text not null default '',
  city text not null default '',
  address text not null default '',
  phone text not null default '',
  category_id uuid references public.categories(id) on delete set null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
grant select, insert, update on public.stores to anon, authenticated;
grant all on public.stores to service_role;
alter table public.stores enable row level security;
create index stores_business_idx on public.stores(business_id);
create policy "Public active stores" on public.stores for select to anon using (is_active = true);
create policy "Owners and public read stores" on public.stores for select to authenticated using (is_active = true or (select public.is_business_owner(business_id)));
create policy "Owners create stores" on public.stores for insert to authenticated with check ((select public.is_business_owner(business_id)));
create policy "Owners update stores" on public.stores for update to authenticated using ((select public.is_business_owner(business_id))) with check ((select public.is_business_owner(business_id)));

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, phone, city, terms_accepted_at)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', ''), new.phone, coalesce(new.raw_user_meta_data->>'city', ''), case when coalesce((new.raw_user_meta_data->>'terms_accepted')::boolean, false) then now() else null end);
  insert into public.user_roles (user_id, role) values (new.id, 'customer');
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

insert into public.cities (slug, name_ar, name_fr, wilaya_ar, wilaya_fr) values
('nouakchott','نواكشوط','Nouakchott','نواكشوط','Nouakchott'),
('nouadhibou','نواذيبو','Nouadhibou','داخلت نواذيبو','Dakhlet Nouadhibou'),
('rosso','روصو','Rosso','الترارزة','Trarza'),
('kaedi','كيهيدي','Kaédi','كوركول','Gorgol'),
('zouerate','الزويرات','Zouérate','تيرس زمور','Tiris Zemmour'),
('atar','أطار','Atar','آدرار','Adrar'),
('nema','النعمة','Néma','الحوض الشرقي','Hodh Ech Chargui'),
('kiffa','كيفة','Kiffa','العصابة','Assaba'),
('aleg','ألاك','Aleg','البراكنة','Brakna'),
('tidjikja','تجكجة','Tidjikja','تكانت','Tagant');

insert into public.categories (slug, sector, name_ar, name_fr, name_en) values
('food','market','مواد غذائية','Alimentation','Food & grocery'),
('fashion','market','أزياء','Mode','Fashion'),
('electronics','market','إلكترونيات','Électronique','Electronics'),
('home','market','المنزل','Maison','Home'),
('maintenance','services','صيانة','Maintenance','Maintenance'),
('crafts','services','حرفيون','Artisans','Crafts'),
('professional','services','خدمات مهنية','Services professionnels','Professional services'),
('home-services','services','خدمات منزلية','Services à domicile','Home services'),
('construction','rental','معدات البناء','Matériel de construction','Construction equipment'),
('agriculture','rental','معدات زراعية','Matériel agricole','Agricultural equipment'),
('tools','rental','أدوات','Outils','Tools'),
('intercity','transport','نقل بين المدن','Transport interurbain','Intercity transport'),
('urban','transport','نقل حضري','Transport urbain','Urban transport'),
('airport','transport','نقل المطار','Transfert aéroport','Airport transfer');

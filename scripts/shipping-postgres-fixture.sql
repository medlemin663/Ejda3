\set ON_ERROR_STOP on

create extension if not exists pgcrypto;

do $$
begin
  create role anon nologin;
exception when duplicate_object then null;
end
$$;
do $$
begin
  create role authenticated nologin;
exception when duplicate_object then null;
end
$$;
do $$
begin
  create role service_role nologin bypassrls;
exception when duplicate_object then null;
end
$$;

create schema if not exists auth;
grant usage on schema public, auth to anon, authenticated, service_role;

create or replace function auth.uid()
returns uuid
language sql
stable
as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
grant execute on function auth.uid() to anon, authenticated, service_role;

create table public.profiles (
  id uuid primary key
);
create table public.businesses (
  id uuid primary key,
  owner_id uuid not null references public.profiles(id),
  is_active boolean not null default true
);
create table public.transport_companies (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id),
  is_active boolean not null default true
);
grant select on public.businesses, public.transport_companies to anon, authenticated;

create or replace function public.is_business_owner(_business_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.businesses
    where id = _business_id and owner_id = (select auth.uid())
  )
$$;
grant execute on function public.is_business_owner(uuid) to anon, authenticated, service_role;

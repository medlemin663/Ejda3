\set ON_ERROR_STOP on

-- Isolated PostgreSQL regression for the live Advisor finding.
begin;

create role anon nologin;
create role authenticated nologin;

create table public.businesses (
  id uuid primary key,
  referred_by uuid,
  referred_by_business_id uuid,
  referral_code text not null,
  updated_at timestamptz not null default now()
);

create table public.business_referrals (
  id uuid primary key,
  referrer_business_id uuid references public.businesses(id)
);

-- Reproduce the unsafe live definition and an already-installed trigger.
create function public.protect_business_referral()
returns trigger
language plpgsql
security definer
set search_path = public
as $unsafe$
begin
  if new.referred_by is distinct from old.referred_by
     or new.referred_by_business_id is distinct from old.referred_by_business_id
     or new.referral_code is distinct from old.referral_code then
    raise exception 'Business referral fields are immutable';
  end if;
  new.updated_at := now();
  return new;
end;
$unsafe$;

create trigger protect_business_referral_update
before update on public.businesses
for each row execute function public.protect_business_referral();

insert into public.businesses(id, referral_code, updated_at)
values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'BIZ-TEST123', '2000-01-01T00:00:00Z');

\ir ../migrations/20261229140000_harden_business_referral_trigger_and_index.sql

do $assert_hardened$
declare
  is_definer boolean;
begin
  select prosecdef into is_definer
  from pg_proc
  where oid = 'public.protect_business_referral()'::regprocedure;

  if is_definer is distinct from false then
    raise exception 'FAIL: trigger function is still SECURITY DEFINER';
  end if;
  if has_function_privilege('anon', 'public.protect_business_referral()', 'EXECUTE') then
    raise exception 'FAIL: anon can execute the trigger function';
  end if;
  if has_function_privilege('authenticated', 'public.protect_business_referral()', 'EXECUTE') then
    raise exception 'FAIL: authenticated can execute the trigger function';
  end if;
  if not exists (
    select 1 from pg_indexes
    where schemaname = 'public'
      and indexname = 'business_referrals_referrer_business_id_idx'
  ) then
    raise exception 'FAIL: missing business-referrer foreign-key index';
  end if;
end;
$assert_hardened$;

-- The existing trigger must continue to update updated_at after hardening.
update public.businesses
set referral_code = referral_code
where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

do $assert_trigger_behavior$
begin
  if (select updated_at from public.businesses
      where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') <> now() then
    raise exception 'FAIL: trigger did not maintain updated_at';
  end if;

  begin
    update public.businesses
    set referral_code = 'BIZ-CHANGED'
    where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
    raise exception 'FAIL: referral attribution fields were mutable';
  exception
    when others then
      if sqlerrm <> 'Business referral fields are immutable' then
        raise;
      end if;
  end;
end;
$assert_trigger_behavior$;

rollback;

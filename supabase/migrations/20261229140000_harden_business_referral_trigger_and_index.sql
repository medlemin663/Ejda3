-- Production-observed hardening: this migration is additive and remains unapplied
-- until an explicit production migration approval is given.
--
-- The trigger only inspects NEW/OLD row values and updates updated_at. It does
-- not need elevated privileges, so SECURITY INVOKER is the correct mode.
create or replace function public.protect_business_referral()
returns trigger
language plpgsql
security invoker
set search_path = pg_catalog
as $protect_business_referral$
begin
  if new.referred_by is distinct from old.referred_by
     or new.referred_by_business_id is distinct from old.referred_by_business_id
     or new.referral_code is distinct from old.referral_code then
    raise exception 'Business referral fields are immutable';
  end if;

  new.updated_at := pg_catalog.now();
  return new;
end;
$protect_business_referral$;

-- Trigger execution does not require exposing this trigger-only function as an
-- RPC endpoint. Revoke direct invocation from API roles.
revoke all on function public.protect_business_referral()
  from public, anon, authenticated;

-- Cover the business-referrer FK for deletes/updates and owner referral lookup.
create index if not exists business_referrals_referrer_business_id_idx
  on public.business_referrals (referrer_business_id)
  where referrer_business_id is not null;

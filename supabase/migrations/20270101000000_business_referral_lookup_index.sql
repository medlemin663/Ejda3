-- Cover the business_referrals.referrer_business_id foreign key lookup.
-- Partial indexing is sufficient because NULL values do not participate in FK
-- lookups, and keeps the index smaller for referrals made by individual users.
create index if not exists business_referrals_referrer_business_id_idx
  on public.business_referrals (referrer_business_id)
  where referrer_business_id is not null;

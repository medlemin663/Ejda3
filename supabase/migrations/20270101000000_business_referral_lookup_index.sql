-- Cover nullable business-referral foreign-key lookups without indexing NULL rows.
-- Both indexes are additive and preserve existing rows and migration history.
create index if not exists business_referrals_referrer_business_id_idx
  on public.business_referrals (referrer_business_id)
  where referrer_business_id is not null;

create index if not exists businesses_referred_by_business_id_idx
  on public.businesses (referred_by_business_id)
  where referred_by_business_id is not null;

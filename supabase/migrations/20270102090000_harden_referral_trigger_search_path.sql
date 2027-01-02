-- The trigger helper is no longer exposed as an RPC. Keep its definer
-- search path explicit and place pg_temp last to prevent temporary-object shadowing.
alter function public.protect_business_referral()
  set search_path = public, pg_temp;

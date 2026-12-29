-- The referral protection function is a trigger helper, not a public RPC.
-- Existing triggers continue to invoke it; API roles must not call it directly.
begin;
revoke execute on function public.protect_business_referral()
  from public, anon, authenticated;
commit;

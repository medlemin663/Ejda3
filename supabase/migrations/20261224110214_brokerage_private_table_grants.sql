-- Brokerage agreements contain confidential owner/broker price terms.
-- Brokerage events are private audit records. Writes are performed only by
-- SECURITY DEFINER RPCs and triggers, never directly through the public API.
revoke all privileges on table public.brokerage_agreements, public.brokerage_events
  from public, anon, authenticated;
grant select on table public.brokerage_agreements, public.brokerage_events
  to authenticated;

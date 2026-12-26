-- Exported verbatim from the live database (supabase_migrations.schema_migrations)
-- on 2026-12-26. This migration was applied to production before it existed in
-- the repository; it is recorded here for reproducibility only. Do NOT re-apply
-- to production without a fresh review.

begin;

-- Internal trigger/accounting helpers must not be callable through the public API.
revoke execute on function public.assert_ledger_transaction_balanced() from public, anon, authenticated;
revoke execute on function public.award_completed_operation() from public, anon, authenticated;
revoke execute on function public.create_operation_event() from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.reverse_deal_commissions() from public, anon, authenticated;

-- This helper may be used by authenticated policy checks, but never by anonymous callers.
revoke execute on function public.can_manage_brokerage_public_offer(uuid) from public, anon;

-- Keep the extension available while moving it out of the exposed public schema.
create schema if not exists extensions;
alter extension btree_gist set schema extensions;

-- Cover foreign-key lookups used by joins, RLS checks, and deletes/updates.
create index if not exists brokerage_agreements_owner_id_fk_idx on public.brokerage_agreements (owner_id);
create index if not exists brokerage_agreements_proposed_by_fk_idx on public.brokerage_agreements (proposed_by);
create index if not exists brokerage_events_actor_id_fk_idx on public.brokerage_events (actor_id);
create index if not exists brokerage_events_agreement_id_fk_idx on public.brokerage_events (agreement_id);
create index if not exists brokerage_listings_business_id_fk_idx on public.brokerage_listings (business_id);
create index if not exists brokerage_promotions_public_offer_id_fk_idx on public.brokerage_promotions (public_offer_id);
create index if not exists brokerage_promotions_requested_by_fk_idx on public.brokerage_promotions (requested_by);
create index if not exists brokerage_promotions_reviewed_by_fk_idx on public.brokerage_promotions (reviewed_by);
create index if not exists brokerage_public_offers_broker_id_fk_idx on public.brokerage_public_offers (broker_id);
create index if not exists brokerage_public_offers_listing_id_fk_idx on public.brokerage_public_offers (listing_id);
create index if not exists brokerage_public_offers_owner_id_fk_idx on public.brokerage_public_offers (owner_id);
create index if not exists cash_refunds_refunded_by_fk_idx on public.cash_refunds (refunded_by);

-- Merge overlapping SELECT policies while preserving anonymous access to active promotions
-- and authenticated access for participants and platform administrators.
drop policy if exists "Customers see active brokerage promotions" on public.brokerage_promotions;
drop policy if exists "Offer participants read promotion requests" on public.brokerage_promotions;
create policy "Customers and offer participants read promotions"
on public.brokerage_promotions
for select
to anon, authenticated
using (
  ((status = 'active'::public.brokerage_promotion_status)
    and (starts_at <= now())
    and (ends_at > now())
    and exists (
      select 1 from public.brokerage_public_offers p
      where p.id = brokerage_promotions.public_offer_id
        and p.is_active
    ))
  or requested_by = (select auth.uid())
  or exists (
    select 1
    from public.brokerage_public_offers p
    join public.brokerage_agreements a on a.id = p.agreement_id
    where p.id = brokerage_promotions.public_offer_id
      and (p.broker_id = (select auth.uid()) or a.owner_id = (select auth.uid()))
  )
  or (select public.has_role((select auth.uid()), 'platform_admin'::public.app_role))
);

commit;

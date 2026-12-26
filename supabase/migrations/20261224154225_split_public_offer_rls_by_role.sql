-- Exported verbatim from the live database (supabase_migrations.schema_migrations)
-- on 2026-12-26. Applied to production before it existed in the repository;
-- recorded here for reproducibility only. Do NOT re-apply without review.

begin;

drop policy if exists "Customers see active brokerage offers only" on public.brokerage_public_offers;

create policy "Anonymous customers see active brokerage offers"
on public.brokerage_public_offers
for select
to anon
using (is_active);

create policy "Authenticated customers and managers see brokerage offers"
on public.brokerage_public_offers
for select
to authenticated
using (is_active or (select public.can_manage_brokerage_public_offer(id)));

commit;

-- Exported verbatim from the live database (supabase_migrations.schema_migrations)
-- on 2026-12-26. Applied to production before it existed in the repository;
-- recorded here for reproducibility only. Do NOT re-apply without review.

begin;

drop policy if exists "Customers and offer participants read promotions" on public.brokerage_promotions;

create policy "Customers see active brokerage promotions"
on public.brokerage_promotions
for select
to anon
using (
  (status = 'active'::public.brokerage_promotion_status)
  and (starts_at <= now())
  and (ends_at > now())
  and exists (
    select 1
    from public.brokerage_public_offers p
    where p.id = brokerage_promotions.public_offer_id
      and p.is_active
  )
);

create policy "Customers and offer participants read promotions"
on public.brokerage_promotions
for select
to authenticated
using (
  (
    (status = 'active'::public.brokerage_promotion_status)
    and (starts_at <= now())
    and (ends_at > now())
    and exists (
      select 1
      from public.brokerage_public_offers p
      where p.id = brokerage_promotions.public_offer_id
        and p.is_active
    )
  )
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

drop policy "Authenticated read ledger account names" on public.ledger_accounts;
create policy "Participants read relevant ledger accounts" on public.ledger_accounts for select to authenticated using (exists (select 1 from public.ledger_entries e join public.ledger_transactions t on t.id = e.transaction_id join public.operations o on o.id = t.operation_id where e.account_id = public.ledger_accounts.id and (o.customer_id = (select auth.uid()) or (select public.is_business_owner(o.business_id)))));

drop policy "Listing media signed read" on storage.objects;
create policy "Published or owned listing media read" on storage.objects for select to anon,authenticated using (
  bucket_id = 'listing-media' and (
    ((storage.foldername(name))[1] = (select auth.uid())::text)
    or exists (select 1 from public.products p where p.is_active and p.media_urls is not null and storage.objects.name = any(p.media_urls))
    or exists (select 1 from public.rental_items r where r.is_active and r.media_urls is not null and storage.objects.name = any(r.media_urls))
  )
);

drop policy "Users add non-admin roles" on public.user_roles;
create policy "Users add non-admin roles" on public.user_roles for insert to authenticated with check (user_id = (select auth.uid()) and role in ('customer','seller','service_provider','equipment_owner','transport_company','driver'));
drop policy "Users remove non-admin roles" on public.user_roles;
create policy "Users remove non-admin roles" on public.user_roles for delete to authenticated using (user_id = (select auth.uid()) and role in ('customer','seller','service_provider','equipment_owner','transport_company','driver'));

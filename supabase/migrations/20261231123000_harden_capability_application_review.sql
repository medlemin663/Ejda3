-- Harden capability application ownership and enable controlled admin review.
-- This migration is additive and intentionally does not apply itself to production.

create or replace function public.protect_capability_application_identity()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.applicant_id is distinct from old.applicant_id
     or new.business_id is distinct from old.business_id
     or new.capability_id is distinct from old.capability_id
     or new.created_at is distinct from old.created_at
     or new.requirements_snapshot is distinct from old.requirements_snapshot then
    raise exception 'Capability application identity and submitted requirements are immutable';
  end if;

  if old.status <> 'draft' and new.status = 'draft' then
    raise exception 'A submitted capability application cannot return to draft';
  end if;

  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists protect_capability_application_identity_before_update
  on public.capability_applications;
create trigger protect_capability_application_identity_before_update
before update on public.capability_applications
for each row execute function public.protect_capability_application_identity();

-- Only platform administrators may move applications through review states.
drop policy if exists "Platform admins review capability applications" on public.capability_applications;
create policy "Platform admins review capability applications"
  on public.capability_applications for update to authenticated
  using ((select public.has_role((select auth.uid()), 'platform_admin')))
  with check ((select public.has_role((select auth.uid()), 'platform_admin')));

drop policy if exists "Platform admins review capability documents" on public.capability_application_documents;
create policy "Platform admins review capability documents"
  on public.capability_application_documents for update to authenticated
  using ((select public.has_role((select auth.uid()), 'platform_admin')))
  with check ((select public.has_role((select auth.uid()), 'platform_admin')));

-- Reviewers can see all submitted applications; applicant policy remains intact.
drop policy if exists "Platform admins read all capability applications" on public.capability_applications;
create policy "Platform admins read all capability applications"
  on public.capability_applications for select to authenticated
  using ((select public.has_role((select auth.uid()), 'platform_admin')));

drop policy if exists "Platform admins read all capability documents" on public.capability_application_documents;
create policy "Platform admins read all capability documents"
  on public.capability_application_documents for select to authenticated
  using ((select public.has_role((select auth.uid()), 'platform_admin')));

-- A document's application binding and storage object key are immutable after insertion.
create or replace function public.protect_capability_document_binding()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.application_id is distinct from old.application_id
     or new.document_code is distinct from old.document_code
     or new.storage_path is distinct from old.storage_path
     or new.created_at is distinct from old.created_at then
    raise exception 'Capability document binding is immutable';
  end if;
  return new;
end;
$$;

drop trigger if exists protect_capability_document_binding_before_update
  on public.capability_application_documents;
create trigger protect_capability_document_binding_before_update
before update on public.capability_application_documents
for each row execute function public.protect_capability_document_binding();

comment on function public.protect_capability_application_identity() is
  'Prevents applicants or reviewers from changing the identity and capability of an application.';

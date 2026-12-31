-- TIMINIT capability documents: private Storage boundary and immutable audit trail.
-- Additive migration. It creates only the dedicated private bucket and audit metadata.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'capability-documents',
  'capability-documents',
  false,
  5242880,
  array['image/jpeg','image/png','application/pdf']::text[]
)
on conflict (id) do nothing;

drop policy if exists "Capability documents applicant upload" on storage.objects;
create policy "Capability documents applicant upload"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'capability-documents'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (
      select 1
      from public.capability_applications a
      join public.capability_requirements r
        on r.capability_id = a.capability_id
       and r.requirement_type = 'document'
       and r.is_required
       and r.document_required
       and r.document_code = (storage.foldername(name))[3]
      where a.id::text = (storage.foldername(name))[2]
        and a.applicant_id = (select auth.uid())
        and a.status = 'draft'
    )
  );

drop policy if exists "Capability documents applicant read" on storage.objects;
create policy "Capability documents applicant read"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'capability-documents'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or (select public.has_role((select auth.uid()), 'platform_admin'))
    )
    and exists (
      select 1 from public.capability_applications a
      where a.id::text = (storage.foldername(name))[2]
        and (
          a.applicant_id = (select auth.uid())
          or (select public.has_role((select auth.uid()), 'platform_admin'))
        )
    )
  );

drop policy if exists "Capability documents applicant delete draft" on storage.objects;
create policy "Capability documents applicant delete draft"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'capability-documents'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (
      select 1 from public.capability_applications a
      where a.id::text = (storage.foldername(name))[2]
        and a.applicant_id = (select auth.uid())
        and a.status = 'draft'
    )
  );

create table if not exists public.capability_application_audit (
  id bigint generated always as identity primary key,
  application_id uuid not null references public.capability_applications(id) on delete restrict,
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null check (action in (
    'application_created','application_submitted','status_changed',
    'document_added','document_reviewed'
  )),
  from_status text,
  to_status text,
  reason text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists capability_application_audit_application_idx
  on public.capability_application_audit(application_id, created_at desc);

alter table public.capability_application_audit enable row level security;
grant select on public.capability_application_audit to authenticated;
grant all on public.capability_application_audit to service_role;

drop policy if exists "Applicants and admins read capability audit" on public.capability_application_audit;
create policy "Applicants and admins read capability audit"
  on public.capability_application_audit for select to authenticated
  using (
    exists (
      select 1 from public.capability_applications a
      where a.id = application_id
        and (
          a.applicant_id = (select auth.uid())
          or (select public.has_role((select auth.uid()), 'platform_admin'))
        )
    )
  );

create or replace function public.audit_capability_application_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_action text;
begin
  if tg_op = 'INSERT' then
    v_action := case when new.status = 'submitted'
      then 'application_submitted' else 'application_created' end;
    insert into public.capability_application_audit
      (application_id, actor_id, action, to_status, metadata)
    values (new.id, auth.uid(), v_action, new.status,
      jsonb_build_object('capability_id', new.capability_id));
    return new;
  end if;

  if new.status is distinct from old.status then
    insert into public.capability_application_audit
      (application_id, actor_id, action, from_status, to_status, reason)
    values (new.id, auth.uid(), 'status_changed', old.status, new.status,
      case when new.status = 'rejected' then new.rejection_reason else null end);
  end if;
  return new;
end;
$$;

drop trigger if exists audit_capability_application_change_after_write
  on public.capability_applications;
create trigger audit_capability_application_change_after_write
after insert or update on public.capability_applications
for each row execute function public.audit_capability_application_change();

create or replace function public.audit_capability_document_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.capability_application_audit
      (application_id, actor_id, action, metadata)
    values (new.application_id, auth.uid(), 'document_added',
      jsonb_build_object('document_code', new.document_code, 'status', new.status));
    return new;
  end if;

  if new.status is distinct from old.status then
    insert into public.capability_application_audit
      (application_id, actor_id, action, reason, metadata)
    values (new.application_id, auth.uid(), 'document_reviewed', new.review_note,
      jsonb_build_object('document_code', new.document_code,
        'from_status', old.status, 'to_status', new.status));
  end if;
  return new;
end;
$$;

drop trigger if exists audit_capability_document_change_after_write
  on public.capability_application_documents;
create trigger audit_capability_document_change_after_write
after insert or update on public.capability_application_documents
for each row execute function public.audit_capability_document_change();

revoke all on function public.audit_capability_application_change() from public, anon, authenticated;
revoke all on function public.audit_capability_document_change() from public, anon, authenticated;

comment on table public.capability_application_audit is
  'Append-only audit events for capability application and document review actions.';
comment on bucket capability-documents is
  'Private identity and authorization documents; maximum 5 MiB; JPG, PNG and PDF only.';

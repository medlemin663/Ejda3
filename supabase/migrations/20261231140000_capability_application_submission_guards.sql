-- TIMINIT capability submission and approval invariants.
-- Drafts allow document metadata collection; submission and approval are gated.
-- Payment confirmation is trusted-server only. No provider is assumed here.

create or replace function public.capability_application_ready_for_submission(
  p_capability_id text,
  p_application_id uuid,
  p_reason_text text,
  p_fee_required numeric,
  p_fee_paid numeric,
  p_fee_status text
) returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    not exists (
      select 1
      from public.capability_requirements r
      where r.capability_id = p_capability_id
        and r.is_required
        and r.requirement_type = 'document'
        and r.document_required
        and (
          r.document_code is null
          or not exists (
            select 1
            from public.capability_application_documents d
            where d.application_id = p_application_id
              and d.document_code = r.document_code
          )
        )
    )
    and not exists (
      select 1
      from public.capability_requirements r
      where r.capability_id = p_capability_id
        and r.is_required
        and r.requirement_type = 'fee'
        and r.fee_amount is null
    )
    and (
      coalesce((
        select sum(r.fee_amount)
        from public.capability_requirements r
        where r.capability_id = p_capability_id
          and r.is_required
          and r.requirement_type = 'fee'
      ), 0) = 0
      or (
        coalesce(p_fee_required, 0) >= coalesce((
          select sum(r.fee_amount)
          from public.capability_requirements r
          where r.capability_id = p_capability_id
            and r.is_required
            and r.requirement_type = 'fee'
        ), 0)
        and (
          p_fee_status = 'waived'
          or (
            p_fee_status = 'paid'
            and coalesce(p_fee_paid, 0) >= coalesce((
              select sum(r.fee_amount)
              from public.capability_requirements r
              where r.capability_id = p_capability_id
                and r.is_required
                and r.requirement_type = 'fee'
            ), 0)
          )
        )
      )
    )
    and not exists (
      select 1
      from public.capability_requirements r
      where r.capability_id = p_capability_id
        and r.is_required
        and r.requirement_type = 'reason'
        and (
          length(trim(coalesce(p_reason_text, ''))) < coalesce(r.reason_min_chars, 0)
          or length(trim(coalesce(p_reason_text, ''))) > coalesce(r.reason_max_chars, 500)
        )
    );
$$;

revoke all on function public.capability_application_ready_for_submission(text,uuid,text,numeric,numeric,text)
  from public, anon;
grant execute on function public.capability_application_ready_for_submission(text,uuid,text,numeric,numeric,text)
  to authenticated, service_role;

-- Calculate the immutable fee obligation from configured requirements.
create or replace function public.prepare_capability_application()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare v_required_fee numeric;
begin
  select coalesce(sum(r.fee_amount), 0)
    into v_required_fee
  from public.capability_requirements r
  where r.capability_id = new.capability_id
    and r.is_required
    and r.requirement_type = 'fee';

  if tg_op = 'INSERT' then
    new.fee_required := v_required_fee;
    if v_required_fee > 0 then
      new.fee_status := 'pending';
    else
      new.fee_status := 'not_required';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists prepare_capability_application_before_write
  on public.capability_applications;
create trigger prepare_capability_application_before_write
before insert on public.capability_applications
for each row execute function public.prepare_capability_application();

-- Replace the overly restrictive "submitted only" insert rule. Applicants need
-- a draft in order to attach required documents before they can submit.
drop policy if exists "Applicants submit eligible capability applications"
  on public.capability_applications;
drop policy if exists "Applicants create own draft capability applications"
  on public.capability_applications;
create policy "Applicants create own capability application drafts"
  on public.capability_applications for insert to authenticated
  with check (
    applicant_id = (select auth.uid())
    and status in ('draft','submitted')
    and (status = 'draft' or submitted_at is not null)
    and (business_id is null or (select public.is_business_owner(business_id)))
    and reviewed_at is null
    and reviewed_by is null
    and activated_at is null
    and (
      status = 'draft'
      or public.capability_application_ready_for_submission(
        capability_id, id, reason_text, fee_required, fee_paid, fee_status
      )
    )
  );

drop policy if exists "Applicants update own draft capability applications"
  on public.capability_applications;
create policy "Applicants update own draft capability applications"
  on public.capability_applications for update to authenticated
  using (applicant_id = (select auth.uid()) and status = 'draft')
  with check (
    applicant_id = (select auth.uid())
    and status in ('draft','submitted')
    and (status = 'draft' or submitted_at is not null)
    and (business_id is null or (select public.is_business_owner(business_id)))
    and reviewed_at is null
    and reviewed_by is null
    and activated_at is null
    and (
      status = 'draft'
      or public.capability_application_ready_for_submission(
        capability_id, id, reason_text, fee_required, fee_paid, fee_status
      )
    )
  );

-- Enforce field ownership and approval gates regardless of the client/UI.
create or replace function public.guard_capability_application_mutation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(auth.role(), '');
  v_is_admin boolean := coalesce(public.has_role(auth.uid(), 'platform_admin'), false);
  v_required_fee numeric;
begin
  if new.applicant_id is distinct from old.applicant_id
     or new.business_id is distinct from old.business_id
     or new.capability_id is distinct from old.capability_id
     or new.created_at is distinct from old.created_at
     or new.requirements_snapshot is distinct from old.requirements_snapshot then
    raise exception 'Capability application identity and requirements are immutable'
      using errcode = '42501';
  end if;

  if v_role = 'service_role' then
    -- Payment webhooks and trusted workers may update payment state, but approval
    -- still passes the same document/fee checks below.
    null;
  elsif v_is_admin then
    if new.fee_required is distinct from old.fee_required
       or new.fee_paid is distinct from old.fee_paid then
      raise exception 'Only trusted payment processing may change fee amounts'
        using errcode = '42501';
    end if;
    if new.fee_status is distinct from old.fee_status
       and new.fee_status <> 'waived' then
      raise exception 'Only trusted payment processing may mark a fee as paid'
        using errcode = '42501';
    end if;
    if new.status is distinct from old.status
       and not (
         old.status in ('submitted','payment_pending','under_review')
         and new.status in ('under_review','approved','rejected')
       ) then
      raise exception 'Invalid capability review state transition'
        using errcode = '23514';
    end if;
    if new.status in ('under_review','approved','rejected') then
      new.reviewed_by := auth.uid();
      new.reviewed_at := coalesce(new.reviewed_at, now());
    end if;
    if new.status = 'rejected' and length(trim(coalesce(new.rejection_reason,''))) < 3 then
      raise exception 'A rejection reason is required' using errcode = '23514';
    end if;
  else
    if new.fee_required is distinct from old.fee_required
       or new.fee_paid is distinct from old.fee_paid
       or new.fee_status is distinct from old.fee_status
       or new.fee_currency is distinct from old.fee_currency
       or new.submitted_at is distinct from old.submitted_at
       or new.metadata is distinct from old.metadata
       or new.reviewed_at is distinct from old.reviewed_at
       or new.reviewed_by is distinct from old.reviewed_by
       or new.rejection_reason is distinct from old.rejection_reason
       or new.activated_at is distinct from old.activated_at
       or new.expires_at is distinct from old.expires_at then
      raise exception 'Applicants cannot modify payment or review-controlled fields'
        using errcode = '42501';
    end if;
    if old.status <> 'draft' or new.status not in ('draft','submitted') then
      raise exception 'Applicants may only edit drafts or submit them'
        using errcode = '42501';
    end if;
    if new.status = 'submitted' then
      new.submitted_at := coalesce(new.submitted_at, now());
    end if;
  end if;

  if new.status = 'approved' then
    select coalesce(sum(r.fee_amount), 0)
      into v_required_fee
    from public.capability_requirements r
    where r.capability_id = new.capability_id
      and r.is_required
      and r.requirement_type = 'fee';

    if v_required_fee > 0 and (
      new.fee_status not in ('paid','waived')
      or (new.fee_status = 'paid' and new.fee_paid < v_required_fee)
    ) then
      raise exception 'Capability fee not paid' using errcode = '23514';
    end if;

    if exists (
      select 1
      from public.capability_requirements r
      where r.capability_id = new.capability_id
        and r.is_required
        and r.requirement_type = 'document'
        and r.document_required
        and (
          r.document_code is null
          or not exists (
            select 1 from public.capability_application_documents d
            where d.application_id = new.id
              and d.document_code = r.document_code
              and d.status = 'accepted'
          )
        )
    ) then
      raise exception 'Required capability documents are not verified'
        using errcode = '23514';
    end if;

    if not public.capability_application_ready_for_submission(
      new.capability_id, new.id, new.reason_text,
      new.fee_required, new.fee_paid, new.fee_status
    ) then
      raise exception 'Capability application requirements are incomplete'
        using errcode = '23514';
    end if;

    if new.reviewed_by is null then
      raise exception 'An authenticated reviewer is required for capability approval'
        using errcode = '23514';
    end if;
    new.activated_at := coalesce(new.activated_at, now());
    new.reviewed_at := coalesce(new.reviewed_at, now());
  end if;

  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists protect_capability_application_identity_before_update
  on public.capability_applications;
drop trigger if exists guard_capability_application_mutation_before_update
  on public.capability_applications;
create trigger guard_capability_application_mutation_before_update
before update on public.capability_applications
for each row execute function public.guard_capability_application_mutation();

create or replace function public.grant_approved_capability()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.status is distinct from 'approved' and new.status = 'approved' then
    insert into public.entity_capabilities(
      applicant_id, business_id, capability_id, status, application_id, activated_at, expires_at
    ) values (
      new.applicant_id, new.business_id, new.capability_id, 'active',
      new.id, new.activated_at, new.expires_at
    )
    on conflict do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists grant_approved_capability_after_update
  on public.capability_applications;
create trigger grant_approved_capability_after_update
after update on public.capability_applications
for each row execute function public.grant_approved_capability();

comment on function public.capability_application_ready_for_submission(text,uuid,text,numeric,numeric,text) is
  'Checks required document metadata, fee payment and reason bounds before submission.';
comment on function public.guard_capability_application_mutation() is
  'Prevents applicants forging payment/review state and gates administrator approval on verified requirements.';

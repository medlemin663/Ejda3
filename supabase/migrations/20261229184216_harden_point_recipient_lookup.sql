-- Reconciled from the live project catalog on 2027-01-02.
-- The live migration registry already contains version 20261229184216.
-- This file restores the missing repository-side migration so fresh environments
-- receive the same lookup rate limit and least-privilege table/function grants.
-- Recipient full_name is returned for transfer confirmation; referral_code is never returned.

create table if not exists public.point_recipient_lookup_limits (
  user_id uuid primary key references auth.users(id) on delete cascade,
  window_started_at timestamptz not null default now(),
  attempts integer not null default 0 check (attempts >= 0)
);

alter table public.point_recipient_lookup_limits enable row level security;

revoke all on table public.point_recipient_lookup_limits from public, anon, authenticated;
grant all on table public.point_recipient_lookup_limits to service_role;

create or replace function public.resolve_point_recipient(p_identifier text)
returns table(id uuid, full_name text, referral_code text)
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
declare
  v_attempts integer;
  v_identifier text;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  v_identifier := nullif(trim(p_identifier), '');
  if v_identifier is null or length(v_identifier) > 128 then
    raise exception 'Invalid recipient identifier';
  end if;

  insert into public.point_recipient_lookup_limits(user_id, window_started_at, attempts)
  values (auth.uid(), now(), 1)
  on conflict (user_id) do update
    set window_started_at = case
          when public.point_recipient_lookup_limits.window_started_at <= now() - interval '10 minutes'
            then excluded.window_started_at
          else public.point_recipient_lookup_limits.window_started_at
        end,
        attempts = case
          when public.point_recipient_lookup_limits.window_started_at <= now() - interval '10 minutes'
            then 1
          else public.point_recipient_lookup_limits.attempts + 1
        end
  returning attempts into v_attempts;

  if v_attempts > 10 then
    raise exception 'Too many recipient lookup attempts'
      using errcode = 'P0001';
  end if;

  return query
    select p.id, p.full_name, null::text
    from public.profiles as p
    where p.id <> auth.uid()
      and (
        p.id::text = v_identifier
        or p.phone = v_identifier
        or p.referral_code = upper(v_identifier)
      )
    limit 1;
end;
$function$;

revoke all on function public.resolve_point_recipient(text) from public, anon;
grant execute on function public.resolve_point_recipient(text) to authenticated, service_role;

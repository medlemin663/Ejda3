-- Public shipment tracking timeline: expose status and timestamps only.
-- Deliberately excludes free-text notes, sender/recipient details, phone numbers and addresses.

create or replace function public.get_shipment_tracking_timeline(p_tracking_code text)
returns table (
  tracking_code text,
  status text,
  origin text,
  destination text,
  created_at timestamptz,
  updated_at timestamptz,
  events jsonb
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    sr.tracking_code,
    sr.status,
    sr.origin,
    sr.destination,
    sr.created_at,
    sr.updated_at,
    coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'status', se.to_status,
            'created_at', se.created_at
          )
          order by se.created_at asc, se.id asc
        )
        from public.shipment_events se
        where se.shipment_id = sr.id
      ),
      '[]'::jsonb
    ) as events
  from public.shipment_requests sr
  where sr.tracking_code = upper(trim(p_tracking_code))
  limit 1;
$$;

revoke all on function public.get_shipment_tracking_timeline(text) from public;
grant execute on function public.get_shipment_tracking_timeline(text) to anon, authenticated;

comment on function public.get_shipment_tracking_timeline(text) is
  'Public tracking response with shipment route and status timestamps only; excludes notes and personal contact data.';

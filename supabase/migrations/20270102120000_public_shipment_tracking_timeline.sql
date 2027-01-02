-- Public shipment timeline: expose only status transitions and timestamps.
-- Existing participant-only event access and delivery-proof controls remain unchanged.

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
as $function$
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
        from public.shipment_events as se
        where se.shipment_id = sr.id
      ),
      '[]'::jsonb
    ) as events
  from public.shipment_requests as sr
  where p_tracking_code is not null
    and char_length(trim(p_tracking_code)) between 3 and 40
    and sr.tracking_code = upper(trim(p_tracking_code))
  limit 1;
$function$;

revoke all on function public.get_shipment_tracking_timeline(text) from public;
grant execute on function public.get_shipment_tracking_timeline(text) to anon, authenticated;

comment on function public.get_shipment_tracking_timeline(text) is
  'Public shipment timeline limited to route, current status, and event status timestamps; excludes notes, actor IDs, and contact details.';

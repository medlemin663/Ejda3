\set ON_ERROR_STOP on

begin;

insert into public.profiles(id) values
  ('10000000-0000-4000-8000-000000000001'),
  ('10000000-0000-4000-8000-000000000002'),
  ('10000000-0000-4000-8000-000000000003');

insert into public.businesses(id, owner_id) values
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001'),
  ('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000003');

insert into public.transport_companies(id, business_id) values
  ('30000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001'),
  ('30000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000002');

set role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', false);

insert into public.shipment_rate_cards (
  carrier_company_id, origin, destination, package_type, base_fee_mru,
  per_kg_mru, minimum_fee_mru, maximum_weight_kg, is_active
) values (
  '30000000-0000-4000-8000-000000000001',
  'نواكشوط', 'أطار', 'parcel', 100, 20, 120, 30, true
);

reset role;
set role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000002', false);

do $$
begin
  begin
    insert into public.shipment_rate_cards (
      carrier_company_id, origin, destination, package_type, base_fee_mru,
      per_kg_mru, minimum_fee_mru, maximum_weight_kg, is_active
    ) values (
      '30000000-0000-4000-8000-000000000001',
      'نواكشوط', 'أطار', 'parcel', 1, 1, 1, 10, true
    );
    raise exception 'TEST_FAILED: another owner inserted a carrier rate';
  exception when insufficient_privilege then
    null;
  end;
end
$$;

reset role;
set role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000002', false);

select public.create_shipment_request(
  'نواكشوط', 'أطار', 'parcel', 2,
  null, null, null, 'standard',
  'مرسل الاختبار', '+22212345678',
  'مستلم الاختبار', '+22287654321',
  'قرب السوق', 'قرب المحطة',
  'وثائق اختبار', 'office', 'office'
) as shipment_id \gset

select tracking_code
from public.shipment_requests
where id = :'shipment_id'::uuid
\gset

select set_config('test.shipment_id', :'shipment_id', false);
select set_config('test.tracking_code', :'tracking_code', false);

do $$
declare
  v_id uuid := current_setting('test.shipment_id')::uuid;
  v_status text;
  v_count integer;
begin
  select status into v_status from public.shipment_requests where id = v_id;
  if v_status <> 'awaiting_carrier' then
    raise exception 'TEST_FAILED: expected awaiting_carrier, got %', v_status;
  end if;
  select count(*) into v_count from public.shipment_events where shipment_id = v_id;
  if v_count <> 1 then
    raise exception 'TEST_FAILED: expected initial event, got %', v_count;
  end if;
end
$$;

do $$
begin
  begin
    perform public.transition_shipment(
      current_setting('test.shipment_id')::uuid, 'accepted', 'customer must not accept'
    );
    raise exception 'TEST_FAILED: customer transitioned shipment';
  exception when others then
    if sqlerrm = 'TEST_FAILED: customer transitioned shipment' then
      raise;
    end if;
  end;
end
$$;

reset role;
set role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', false);

select public.transition_shipment(current_setting('test.shipment_id')::uuid, 'accepted', 'carrier accepted');
select public.transition_shipment(current_setting('test.shipment_id')::uuid, 'picked_up', 'parcel collected');
select public.transition_shipment(current_setting('test.shipment_id')::uuid, 'in_transit', 'parcel departed');

do $$
declare
  v_id uuid := current_setting('test.shipment_id')::uuid;
  v_count integer;
  v_status text;
begin
  select status into v_status from public.shipment_requests where id = v_id;
  if v_status <> 'in_transit' then
    raise exception 'TEST_FAILED: expected in_transit, got %', v_status;
  end if;
  select count(*) into v_count from public.shipment_events where shipment_id = v_id;
  if v_count <> 4 then
    raise exception 'TEST_FAILED: expected 4 events, got %', v_count;
  end if;
end
$$;

reset role;
set role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000002', false);

do $$
declare
  v_id uuid := current_setting('test.shipment_id')::uuid;
  v_count integer;
begin
  select count(*) into v_count from public.shipment_events where shipment_id = v_id;
  if v_count <> 4 then
    raise exception 'TEST_FAILED: shipment customer cannot read complete event timeline';
  end if;
end
$$;

reset role;
set role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', false);

select public.transition_shipment(current_setting('test.shipment_id')::uuid, 'at_destination', 'parcel arrived');
select public.transition_shipment(current_setting('test.shipment_id')::uuid, 'out_for_delivery', 'courier dispatched');

reset role;
set role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000002', false);
select public.issue_shipment_delivery_code(current_setting('test.shipment_id')::uuid) as delivery_code \gset
select set_config('test.delivery_code', :'delivery_code', false);
do $$
begin
  begin
    perform public.verify_shipment_delivery_code(current_setting('test.shipment_id')::uuid, current_setting('test.delivery_code'));
    raise exception 'TEST_FAILED: customer verified delivery code';
  exception when others then
    if sqlerrm = 'TEST_FAILED: customer verified delivery code' then raise; end if;
  end;
end
$$;

reset role;
set role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', false);
do $$
begin
  begin
    perform public.transition_shipment(current_setting('test.shipment_id')::uuid, 'delivered', 'bypass proof');
    raise exception 'TEST_FAILED: direct delivered transition bypassed proof';
  exception when others then
    if sqlerrm = 'TEST_FAILED: direct delivered transition bypassed proof' then raise; end if;
  end;
  if public.verify_shipment_delivery_code(current_setting('test.shipment_id')::uuid, repeat('0',32)) then
    raise exception 'TEST_FAILED: wrong delivery token was accepted';
  end if;
end
$$;

reset role;
do $$
declare v_attempts integer;
begin
  select attempts into v_attempts from public.shipment_delivery_proofs where shipment_id = current_setting('test.shipment_id')::uuid;
  if v_attempts <> 1 then raise exception 'TEST_FAILED: failed token attempt was not recorded'; end if;
end
$$;

set role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', false);
select public.verify_shipment_delivery_code(current_setting('test.shipment_id')::uuid, current_setting('test.delivery_code'));
do $$
declare v_status text; v_count integer;
begin
  select status into v_status from public.shipment_requests where id = current_setting('test.shipment_id')::uuid;
  if v_status <> 'delivered' then raise exception 'TEST_FAILED: delivery code did not mark shipment delivered'; end if;
  select count(*) into v_count from public.shipment_events where shipment_id = current_setting('test.shipment_id')::uuid;
  if v_count <> 7 then raise exception 'TEST_FAILED: expected 7 events after proof, got %', v_count; end if;
  if public.verify_shipment_delivery_code(current_setting('test.shipment_id')::uuid, current_setting('test.delivery_code')) then
    raise exception 'TEST_FAILED: delivery token was reusable';
  end if;
end
$$;

reset role;
set role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000003', false);

do $$
declare
  v_id uuid := current_setting('test.shipment_id')::uuid;
  v_count integer;
begin
  select count(*) into v_count from public.shipment_requests where id = v_id;
  if v_count <> 0 then
    raise exception 'TEST_FAILED: foreign carrier can read shipment';
  end if;
  select count(*) into v_count from public.shipment_events where shipment_id = v_id;
  if v_count <> 0 then
    raise exception 'TEST_FAILED: foreign carrier can read shipment events';
  end if;
  if has_table_privilege('authenticated','public.shipment_delivery_proofs','select') then
    raise exception 'TEST_FAILED: authenticated role can read delivery proof secrets';
  end if;
  begin
    perform public.transition_shipment(v_id, 'at_destination', 'foreign carrier');
    raise exception 'TEST_FAILED: foreign carrier transitioned shipment';
  exception when others then
    if sqlerrm = 'TEST_FAILED: foreign carrier transitioned shipment' then
      raise;
    end if;
  end;
end
$$;

reset role;
set role anon;

do $$
declare
  v_result text;
begin
  select pg_get_function_result('public.get_shipment_tracking(text)'::regprocedure)
  into v_result;
  if position('sender_phone' in v_result) > 0 or position('recipient_phone' in v_result) > 0 then
    raise exception 'TEST_FAILED: public tracking signature leaks contact fields';
  end if;
  if position('tracking_code' in v_result) = 0 or position('status' in v_result) = 0 then
    raise exception 'TEST_FAILED: public tracking signature is missing safe fields';
  end if;
end
$$;

select * from public.get_shipment_tracking(current_setting('test.tracking_code'));

do $public_timeline$
declare
  v_timeline record;
  v_event jsonb;
begin
  select * into v_timeline
  from public.get_shipment_tracking_timeline(current_setting('test.tracking_code'));

  if v_timeline.tracking_code <> current_setting('test.tracking_code') then
    raise exception 'TEST_FAILED: public timeline returned the wrong shipment';
  end if;
  if jsonb_array_length(v_timeline.events) <> 7 then
    raise exception 'TEST_FAILED: public timeline did not return all seven status events';
  end if;
  for v_event in select value from jsonb_array_elements(v_timeline.events)
  loop
    if v_event ? 'note' or v_event ? 'actor_id' or v_event ? 'shipment_id' then
      raise exception 'TEST_FAILED: public timeline exposed private event metadata';
    end if;
    if not (v_event ? 'status' and v_event ? 'created_at') then
      raise exception 'TEST_FAILED: public timeline event is missing safe fields';
    end if;
  end loop;
end
$public_timeline$;

rollback;

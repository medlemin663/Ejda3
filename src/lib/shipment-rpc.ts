import { supabase } from "@/integrations/supabase/client";

type ShipmentRpcResponse = {
  data: unknown;
  error: { message: string } | null;
};

/**
 * Typed boundary for RPCs introduced by the pending parcel-shipping migration.
 * Regenerate Supabase database types after the migration is applied in a test
 * project; do not pretend these functions exist in the current production schema.
 */
export async function callShipmentRpc(
  functionName:
    | "create_shipment_request"
    | "get_shipment_tracking"
    | "get_shipment_tracking_timeline",
  args: Record<string, unknown>,
): Promise<ShipmentRpcResponse> {
  const rpc = supabase.rpc as unknown as (
    name: string,
    parameters: Record<string, unknown>,
  ) => Promise<ShipmentRpcResponse>;
  return rpc(functionName, args);
}

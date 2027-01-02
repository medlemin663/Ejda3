import { supabase } from "@/integrations/supabase/client";

type ShipmentRpcResponse = {
  data: unknown;
  error: { message: string } | null;
};

type ShipmentDataResponse = {
  data: unknown;
  error: { message: string } | null;
};

type ShipmentDataQuery = PromiseLike<ShipmentDataResponse> & {
  select(columns?: string): ShipmentDataQuery;
  eq(column: string, value: string): ShipmentDataQuery;
  order(column: string, options?: { ascending?: boolean }): ShipmentDataQuery;
};

export type ShipmentTimelineEvent = {
  id: string;
  from_status: string | null;
  to_status: string;
  note: string;
  created_at: string;
};

const shipmentData = supabase as unknown as {
  from: (table: string) => ShipmentDataQuery;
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
    | "get_shipment_tracking_timeline"
    | "transition_shipment"
    | "issue_shipment_delivery_code"
    | "verify_shipment_delivery_code",
  args: Record<string, unknown>,
): Promise<ShipmentRpcResponse> {
  const rpc = supabase.rpc as unknown as (
    name: string,
    parameters: Record<string, unknown>,
  ) => Promise<ShipmentRpcResponse>;
  return rpc(functionName, args);
}

/** Resolves the opaque UUID returned by create_shipment_request to its public tracking code. */
export async function getShipmentIdByTrackingCode(trackingCode: string): Promise<string | null> {
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError) throw authError;
  if (!auth.user) return null;

  const { data, error } = await shipmentData
    .from("shipment_requests")
    .select("id,customer_id")
    .eq("tracking_code", trackingCode);
  if (error) throw error;
  const first = Array.isArray(data) ? data[0] : null;
  if (!first || typeof first !== "object" || !("id" in first) || !("customer_id" in first))
    return null;
  if (first.customer_id !== auth.user.id) return null;
  return typeof first.id === "string" ? first.id : null;
}

export async function getShipmentTrackingCode(shipmentId: string): Promise<string | null> {
  const { data, error } = await shipmentData
    .from("shipment_requests")
    .select("tracking_code")
    .eq("id", shipmentId);
  if (error) throw error;
  const first = Array.isArray(data) ? data[0] : null;
  if (!first || typeof first !== "object" || !("tracking_code" in first)) return null;
  const value = first.tracking_code;
  return typeof value === "string" ? value : null;
}

/**
 * Returns the event history only when RLS allows the signed-in user to read the
 * shipment row. Public tracking continues to use the minimal tracking RPC.
 */
export async function getShipmentTimeline(trackingCode: string): Promise<ShipmentTimelineEvent[]> {
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError) throw authError;
  if (!auth.user) return [];

  const { data: shipmentRows, error: shipmentError } = await shipmentData
    .from("shipment_requests")
    .select("id")
    .eq("tracking_code", trackingCode);
  if (shipmentError) throw shipmentError;
  const shipment = Array.isArray(shipmentRows) ? shipmentRows[0] : null;
  if (!shipment || typeof shipment !== "object" || !("id" in shipment)) return [];
  const shipmentId = shipment.id;
  if (typeof shipmentId !== "string") return [];

  const { data, error } = await shipmentData
    .from("shipment_events")
    .select("id,from_status,to_status,note,created_at")
    .eq("shipment_id", shipmentId)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return Array.isArray(data) ? (data as ShipmentTimelineEvent[]) : [];
}

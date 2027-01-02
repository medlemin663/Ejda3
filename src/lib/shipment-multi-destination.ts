export type ShipmentDestinationStop = {
  city: string;
  address: string;
  recipientName?: string;
  note?: string;
};

export type MultiDestinationShipmentInput = {
  originCity: string;
  originAddress: string;
  stops: ShipmentDestinationStop[];
  pickupDate: string;
  note?: string;
};

export type MultiDestinationShipmentIssue =
  | "missing_origin"
  | "invalid_stop_count"
  | "incomplete_stop"
  | "duplicate_stop"
  | "invalid_pickup_date"
  | "note_too_long";

export function validateMultiDestinationShipment(
  input: MultiDestinationShipmentInput,
  today = new Date().toISOString().slice(0, 10),
): MultiDestinationShipmentIssue[] {
  const issues: MultiDestinationShipmentIssue[] = [];
  if (!input.originCity.trim() || !input.originAddress.trim()) {
    issues.push("missing_origin");
  }
  if (input.stops.length < 2 || input.stops.length > 10) {
    issues.push("invalid_stop_count");
  }
  const seen = new Set<string>();
  for (const stop of input.stops) {
    const city = stop.city.trim().toLocaleLowerCase();
    const address = stop.address.trim().toLocaleLowerCase();
    if (!city || !address) {
      if (!issues.includes("incomplete_stop")) issues.push("incomplete_stop");
      continue;
    }
    const key = `${city}| ${address}`;
    if (seen.has(key) && !issues.includes("duplicate_stop")) {
      issues.push("duplicate_stop");
    }
    seen.add(key);
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.pickupDate) || input.pickupDate < today) {
    issues.push("invalid_pickup_date");
  }
  if ((input.note?.length ?? 0) > 500) {
    issues.push("note_too_long");
  }
  return issues;
}

export function summarizeShipmentStops(stops: ShipmentDestinationStop[]): string {
  return stops
    .map((stop, index) => `${index + 1}. ${stop.city.trim()} — ${stop.address.trim()}`)
    .join("\n");
}

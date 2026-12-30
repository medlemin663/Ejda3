export type IntercityTripRequestInput = {
  origin: string;
  destination: string;
  travelDate: string;
  passengerCount: number;
  flexibleDate: boolean;
  preferredDepartureFrom?: string | null;
  preferredDepartureUntil?: string | null;
  note?: string | null;
};

export type IntercityTripRequestIssue =
  | "origin_required"
  | "destination_required"
  | "same_city"
  | "invalid_date"
  | "date_in_past"
  | "invalid_passenger_count"
  | "invalid_time_window"
  | "note_too_long";

export function validateIntercityTripRequest(
  input: IntercityTripRequestInput,
  today = new Date().toISOString().slice(0, 10),
): IntercityTripRequestIssue[] {
  const issues: IntercityTripRequestIssue[] = [];
  const origin = input.origin.trim();
  const destination = input.destination.trim();
  if (!origin || origin.length > 80) issues.push("origin_required");
  if (!destination || destination.length > 80) issues.push("destination_required");
  if (
    origin &&
    destination &&
    origin.localeCompare(destination, undefined, { sensitivity: "base" }) === 0
  ) {
    issues.push("same_city");
  }
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(input.travelDate) ||
    !Number.isFinite(Date.parse(input.travelDate + "T00:00:00Z"))
  ) {
    issues.push("invalid_date");
  } else if (input.travelDate < today) {
    issues.push("date_in_past");
  }
  if (
    !Number.isInteger(input.passengerCount) ||
    input.passengerCount < 1 ||
    input.passengerCount > 8
  ) {
    issues.push("invalid_passenger_count");
  }
  const from = input.preferredDepartureFrom?.trim() ?? "";
  const until = input.preferredDepartureUntil?.trim() ?? "";
  if (
    (from || until) &&
    (!/^([01]\d|2[0-3]):[0-5]\d$/.test(from) ||
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(until) ||
      from >= until)
  ) {
    issues.push("invalid_time_window");
  }
  if ((input.note?.length ?? 0) > 500) issues.push("note_too_long");
  return issues;
}

export type TripRequestMatchCandidate = {
  origin: string;
  destination: string;
  departureAt: string;
  seatsAvailable: number;
};

/** Advisory client-side match only; the server must re-check live seats and booking rules. */
export function matchesIntercityTripRequest(
  request: IntercityTripRequestInput,
  trip: TripRequestMatchCandidate,
): boolean {
  if (trip.origin.trim().toLocaleLowerCase() !== request.origin.trim().toLocaleLowerCase()) {
    return false;
  }
  if (
    trip.destination.trim().toLocaleLowerCase() !== request.destination.trim().toLocaleLowerCase()
  ) {
    return false;
  }
  if (
    !Number.isFinite(Date.parse(trip.departureAt)) ||
    trip.seatsAvailable < request.passengerCount
  ) {
    return false;
  }
  if (trip.departureAt.slice(0, 10) !== request.travelDate) return false;
  const time = trip.departureAt.slice(11, 16);
  const from = request.preferredDepartureFrom?.trim();
  const until = request.preferredDepartureUntil?.trim();
  if (from && until && (time < from || time > until)) return false;
  return true;
}

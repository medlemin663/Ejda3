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

function isCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(value + "T00:00:00.000Z");
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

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
  if (!isCalendarDate(input.travelDate)) {
    issues.push("invalid_date");
  } else if (!isCalendarDate(today) || input.travelDate < today) {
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
  const validTime = (value: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
  if ((from || until) && (!validTime(from) || !validTime(until) || from >= until)) {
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

/**
 * Advisory client-side match only. Times are compared in UTC; the server must
 * re-check live seats, local service timezone and booking rules before acceptance.
 * A flexible date allows the adjacent calendar day on either side.
 */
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
  const departure = new Date(trip.departureAt);
  if (
    !Number.isFinite(departure.getTime()) ||
    !Number.isInteger(request.passengerCount) ||
    request.passengerCount < 1 ||
    request.passengerCount > 8 ||
    !Number.isInteger(trip.seatsAvailable) ||
    trip.seatsAvailable < request.passengerCount
  ) {
    return false;
  }
  const departureDate = departure.toISOString().slice(0, 10);
  const requestedDate = new Date(request.travelDate + "T00:00:00.000Z");
  const actualDate = new Date(departureDate + "T00:00:00.000Z");
  if (!isCalendarDate(request.travelDate) || !Number.isFinite(requestedDate.getTime())) {
    return false;
  }
  const dayDifference = Math.abs(actualDate.getTime() - requestedDate.getTime()) / 86_400_000;
  if (request.flexibleDate ? dayDifference > 1 : dayDifference !== 0) return false;
  const time = departure.toISOString().slice(11, 16);
  const from = request.preferredDepartureFrom?.trim();
  const until = request.preferredDepartureUntil?.trim();
  const validTime = (value: string) => /^([01]\\d|2[0-3]):[0-5]\\d$/.test(value);
  if (
    (from && !validTime(from)) ||
    (until && !validTime(until)) ||
    (from && until && from >= until) ||
    (from && time < from) ||
    (until && time > until)
  ) {
    return false;
  }
  return true;
}

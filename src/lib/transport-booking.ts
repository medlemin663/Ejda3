/**
 * Batch 3 — Transport booking conversion helpers (#28).
 *
 * Pure validation and operator rules. Seat uniqueness already exists in DB
 * (unique active seat per trip). Real booking must remain server-side and atomic.
 * Payment status is intentionally separate from reservation status.
 */

export type TripBookingStatus =
  | "pending"
  | "confirmed"
  | "boarded"
  | "completed"
  | "cancelled"
  | "refunded";

export type TransportBookingInput = {
  tripId: string;
  seatNumber: number;
  passengerName: string;
  passengerCount?: number;
  note?: string | null;
  idempotencyKey?: string | null;
};

export type TransportBookingIssue =
  | "invalid_trip_id"
  | "invalid_seat_number"
  | "passenger_name_required"
  | "passenger_name_too_long"
  | "invalid_passenger_count"
  | "note_too_long"
  | "invalid_idempotency_key"
  | "trip_not_bookable"
  | "insufficient_seats";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidIdempotencyKey(key: string | null | undefined): boolean {
  if (!key) return false;
  const trimmed = key.trim();
  return trimmed.length >= 8 && trimmed.length <= 64 && /^[\w.-]+$/.test(trimmed);
}

export function validateTransportBookingInput(
  input: TransportBookingInput,
  trip?: { status: string; seatsAvailable: number } | null,
): TransportBookingIssue[] {
  const issues: TransportBookingIssue[] = [];
  if (!input.tripId || !UUID_RE.test(input.tripId)) issues.push("invalid_trip_id");
  if (!Number.isInteger(input.seatNumber) || input.seatNumber < 1 || input.seatNumber > 100) {
    issues.push("invalid_seat_number");
  }
  const name = input.passengerName.trim();
  if (!name) issues.push("passenger_name_required");
  else if (name.length > 120) issues.push("passenger_name_too_long");
  const count = input.passengerCount ?? 1;
  if (!Number.isInteger(count) || count < 1 || count > 8) issues.push("invalid_passenger_count");
  if ((input.note?.length ?? 0) > 500) issues.push("note_too_long");
  if (
    input.idempotencyKey !== undefined &&
    input.idempotencyKey !== null &&
    !isValidIdempotencyKey(input.idempotencyKey)
  ) {
    issues.push("invalid_idempotency_key");
  }
  if (trip) {
    if (trip.status !== "scheduled" && trip.status !== "boarding") {
      issues.push("trip_not_bookable");
    }
    if (trip.seatsAvailable < count) issues.push("insufficient_seats");
  }
  return [...new Set(issues)];
}

const bookingTransitions: Record<TripBookingStatus, readonly TripBookingStatus[]> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["boarded", "cancelled"],
  boarded: ["completed"],
  completed: [],
  cancelled: [],
  refunded: [],
};

export function canTransitionTripBooking(
  current: TripBookingStatus,
  next: TripBookingStatus,
): boolean {
  return bookingTransitions[current].includes(next);
}

export function getAllowedTripBookingTransitions(
  current: TripBookingStatus,
): readonly TripBookingStatus[] {
  return bookingTransitions[current];
}

/** Cancellation allowed only before boarding/completion. */
export function canCancelTripBooking(status: TripBookingStatus): boolean {
  return status === "pending" || status === "confirmed";
}

export type OperatorBoardingAction = {
  bookingId: string;
  tripId: string;
  actorBusinessId: string;
  tripCompanyBusinessId: string;
};

export type OperatorBoardingIssue =
  | "invalid_ids"
  | "cross_tenant"
  | "not_boardable_status";

export function validateOperatorBoarding(
  action: OperatorBoardingAction,
  bookingStatus: TripBookingStatus,
): OperatorBoardingIssue[] {
  const issues: OperatorBoardingIssue[] = [];
  if (
    !UUID_RE.test(action.bookingId) ||
    !UUID_RE.test(action.tripId) ||
    !UUID_RE.test(action.actorBusinessId) ||
    !UUID_RE.test(action.tripCompanyBusinessId)
  ) {
    issues.push("invalid_ids");
  }
  if (action.actorBusinessId !== action.tripCompanyBusinessId) issues.push("cross_tenant");
  if (bookingStatus !== "confirmed") issues.push("not_boardable_status");
  return [...new Set(issues)];
}

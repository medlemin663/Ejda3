export interface TripCapacitySnapshot {
  tripId: string;
  capacity: number;
  bookedSeats: number;
  heldSeats: number;
  version: number;
}

export type TripCapacityIssueCode =
  | "trip_id_required"
  | "invalid_capacity"
  | "invalid_booked_seats"
  | "invalid_held_seats"
  | "capacity_exceeded"
  | "invalid_requested_seats"
  | "invalid_version"
  | "stale_snapshot";

export interface TripCapacityAssessment {
  canAllocate: boolean;
  availableSeats: number;
  requestedSeats: number;
  issues: TripCapacityIssueCode[];
  snapshotVersion: number | null;
}

/**
 * Assesses a proposed seat allocation against a capacity snapshot.
 * This helper does not reserve seats or prevent concurrent requests.
 * The server must repeat the check atomically in a transaction/RPC.
 */
export function assessTripSeatCapacity(
  snapshot: TripCapacitySnapshot,
  requestedSeats: number,
  expectedVersion?: number,
): TripCapacityAssessment {
  const issues: TripCapacityIssueCode[] = [];
  const integerAtLeast = (value: number, minimum: number) =>
    Number.isSafeInteger(value) && value >= minimum;

  if (!snapshot.tripId.trim()) issues.push("trip_id_required");
  if (!integerAtLeast(snapshot.capacity, 1)) issues.push("invalid_capacity");
  if (!integerAtLeast(snapshot.bookedSeats, 0)) issues.push("invalid_booked_seats");
  if (!integerAtLeast(snapshot.heldSeats, 0)) issues.push("invalid_held_seats");
  if (!integerAtLeast(requestedSeats, 1)) issues.push("invalid_requested_seats");
  if (!integerAtLeast(snapshot.version, 0)) issues.push("invalid_version");

  const countsValid =
    integerAtLeast(snapshot.capacity, 1) &&
    integerAtLeast(snapshot.bookedSeats, 0) &&
    integerAtLeast(snapshot.heldSeats, 0);
  if (countsValid && snapshot.bookedSeats + snapshot.heldSeats > snapshot.capacity) {
    issues.push("capacity_exceeded");
  }

  if (expectedVersion !== undefined) {
    if (!integerAtLeast(expectedVersion, 0)) issues.push("invalid_version");
    else if (expectedVersion !== snapshot.version) issues.push("stale_snapshot");
  }

  const availableSeats = countsValid
    ? Math.max(0, snapshot.capacity - snapshot.bookedSeats - snapshot.heldSeats)
    : 0;

  if (requestedSeats > availableSeats && !issues.includes("invalid_requested_seats")) {
    issues.push("capacity_exceeded");
  }

  return {
    canAllocate: issues.length === 0,
    availableSeats,
    requestedSeats,
    issues,
    snapshotVersion: integerAtLeast(snapshot.version, 0) ? snapshot.version : null,
  };
}

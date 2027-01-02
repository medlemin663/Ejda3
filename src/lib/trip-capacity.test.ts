import { describe, expect, it } from "vitest";
import { assessTripSeatCapacity, type TripCapacitySnapshot } from "./trip-capacity";

const snapshot: TripCapacitySnapshot = {
  tripId: "trip-1",
  capacity: 7,
  bookedSeats: 3,
  heldSeats: 1,
  version: 4,
};

describe("trip seat capacity assessment", () => {
  it("allocates only within seats not booked or held", () => {
    expect(assessTripSeatCapacity(snapshot, 3)).toMatchObject({
      canAllocate: true,
      availableSeats: 3,
      requestedSeats: 3,
      issues: [],
    });
    expect(assessTripSeatCapacity(snapshot, 4).issues).toContain("capacity_exceeded");
  });

  it("rejects an already over-capacity snapshot", () => {
    const result = assessTripSeatCapacity({ ...snapshot, bookedSeats: 6, heldSeats: 2 }, 1);
    expect(result.canAllocate).toBe(false);
    expect(result.issues).toContain("capacity_exceeded");
    expect(result.availableSeats).toBe(0);
  });

  it("detects stale versions for server-side rechecks", () => {
    const result = assessTripSeatCapacity(snapshot, 1, 3);
    expect(result.canAllocate).toBe(false);
    expect(result.issues).toContain("stale_snapshot");
  });

  it("rejects invalid identifiers, counts, and requested seats", () => {
    const result = assessTripSeatCapacity(
      { ...snapshot, tripId: " ", capacity: 0, bookedSeats: -1, heldSeats: 1.5 },
      0,
    );
    expect(result.issues).toEqual([
      "trip_id_required",
      "invalid_capacity",
      "invalid_booked_seats",
      "invalid_held_seats",
      "invalid_requested_seats",
    ]);
  });

  it("never reports negative availability for a full trip", () => {
    const result = assessTripSeatCapacity({ ...snapshot, bookedSeats: 7 }, 1);
    expect(result.availableSeats).toBe(0);
    expect(result.issues).toContain("capacity_exceeded");
  });
});

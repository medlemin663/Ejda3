import { describe, expect, it } from "vitest";
import {
  canCancelTripBooking,
  canTransitionTripBooking,
  validateOperatorBoarding,
  validateTransportBookingInput,
} from "./transport-booking";

const tripId = "33333333-3333-4333-8333-333333333333";
const bookingId = "44444444-4444-4444-8444-444444444444";
const biz = "55555555-5555-4555-8555-555555555555";

describe("transport booking conversion", () => {
  it("validates a bookable seat request", () => {
    expect(
      validateTransportBookingInput(
        {
          tripId,
          seatNumber: 4,
          passengerName: "أحمد",
          idempotencyKey: "book-abc-001",
        },
        { status: "scheduled", seatsAvailable: 10 },
      ),
    ).toEqual([]);
  });

  it("rejects bad seats, full trips and non-bookable status", () => {
    expect(
      validateTransportBookingInput(
        { tripId: "x", seatNumber: 0, passengerName: "" },
        { status: "departed", seatsAvailable: 0 },
      ),
    ).toEqual(
      expect.arrayContaining([
        "invalid_trip_id",
        "invalid_seat_number",
        "passenger_name_required",
        "trip_not_bookable",
        "insufficient_seats",
      ]),
    );
  });

  it("enforces booking status transitions and cancellation window", () => {
    expect(canTransitionTripBooking("confirmed", "boarded")).toBe(true);
    expect(canTransitionTripBooking("pending", "boarded")).toBe(false);
    expect(canCancelTripBooking("confirmed")).toBe(true);
    expect(canCancelTripBooking("boarded")).toBe(false);
  });

  it("blocks cross-tenant operator boarding", () => {
    expect(
      validateOperatorBoarding(
        {
          bookingId,
          tripId,
          actorBusinessId: biz,
          tripCompanyBusinessId: "66666666-6666-4666-8666-666666666666",
        },
        "confirmed",
      ),
    ).toContain("cross_tenant");
    expect(
      validateOperatorBoarding(
        { bookingId, tripId, actorBusinessId: biz, tripCompanyBusinessId: biz },
        "confirmed",
      ),
    ).toEqual([]);
  });
});

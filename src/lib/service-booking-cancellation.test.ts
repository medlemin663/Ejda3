import { describe, expect, it } from "vitest";
import { assessServiceBookingCancellation } from "./service-booking-cancellation";

const base = {
  status: "confirmed" as const,
  appointmentStartsAt: "2027-01-10T12:00:00.000Z",
  now: "2027-01-10T09:00:00.000Z",
  paidAmount: 1_000,
  policy: { freeCancellationMinutes: 120, lateCancellationFeeBps: 2_500 },
};

describe("service booking cancellation assessment", () => {
  it("allows a full refund before the free-cancellation cutoff", () => {
    expect(assessServiceBookingCancellation(base)).toMatchObject({
      allowed: true,
      reason: "allowed",
      feeAmount: 0,
      refundAmount: 1_000,
    });
  });

  it("applies the configured fee after the cutoff but before the appointment", () => {
    expect(
      assessServiceBookingCancellation({
        ...base,
        now: "2027-01-10T11:00:00.000Z",
      }),
    ).toMatchObject({ allowed: true, feeAmount: 250, refundAmount: 750 });
  });

  it("does not allow cancellation once the appointment starts", () => {
    expect(
      assessServiceBookingCancellation({
        ...base,
        now: "2027-01-10T12:00:00.000Z",
      }),
    ).toMatchObject({ allowed: false, reason: "appointment_started" });
  });

  it("does not reopen cancelled or completed bookings", () => {
    expect(
      assessServiceBookingCancellation({
        ...base,
        status: "cancelled",
      }),
    ).toMatchObject({ allowed: false, reason: "terminal_booking" });
    expect(
      assessServiceBookingCancellation({
        ...base,
        status: "completed",
      }),
    ).toMatchObject({ allowed: false, reason: "terminal_booking" });
  });

  it("rounds fees up to the smallest currency unit", () => {
    expect(
      assessServiceBookingCancellation({
        ...base,
        paidAmount: 1,
        now: "2027-01-10T11:00:00.000Z",
      }),
    ).toMatchObject({ feeAmount: 1, refundAmount: 0 });
  });

  it("rejects invalid amounts, timestamps, and policy values", () => {
    expect(assessServiceBookingCancellation({ ...base, paidAmount: -1 }).reason).toBe(
      "invalid_input",
    );
    expect(assessServiceBookingCancellation({ ...base, now: "not-a-date" }).reason).toBe(
      "invalid_input",
    );
    expect(
      assessServiceBookingCancellation({
        ...base,
        policy: { ...base.policy, lateCancellationFeeBps: 10_001 },
      }).reason,
    ).toBe("invalid_input");
  });
});

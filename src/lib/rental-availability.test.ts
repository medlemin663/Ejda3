import { describe, expect, it } from "vitest";
import { assessRentalAvailability } from "./rental-availability";

describe("assessRentalAvailability", () => {
  it("allows an interval with no bookings", () => {
    expect(
      assessRentalAvailability({ startDate: "2027-01-01", endDate: "2027-01-05" }, []),
    ).toEqual({ available: true, conflictingBookingIds: [], issues: [] });
  });

  it("detects overlapping blocking reservations", () => {
    const result = assessRentalAvailability(
      { startDate: "2027-01-04", endDate: "2027-01-08" },
      [{ id: "r-1", startDate: "2027-01-03", endDate: "2027-01-06", blocksAvailability: true }],
    );
    expect(result.available).toBe(false);
    expect(result.conflictingBookingIds).toEqual(["r-1"]);
  });

  it("treats adjacent intervals as non-overlapping", () => {
    const result = assessRentalAvailability(
      { startDate: "2027-01-06", endDate: "2027-01-09" },
      [{ id: "r-1", startDate: "2027-01-03", endDate: "2027-01-06", blocksAvailability: true }],
    );
    expect(result.available).toBe(true);
  });

  it("ignores non-blocking reservations", () => {
    const result = assessRentalAvailability(
      { startDate: "2027-01-04", endDate: "2027-01-08" },
      [{ id: "r-1", startDate: "2027-01-03", endDate: "2027-01-06", blocksAvailability: false }],
    );
    expect(result.available).toBe(true);
  });

  it("rejects invalid dates and reversed or empty intervals", () => {
    expect(
      assessRentalAvailability({ startDate: "2027-02-30", endDate: "2027-03-02" }, []).issues,
    ).toContain("invalid-date");
    expect(
      assessRentalAvailability({ startDate: "2027-01-05", endDate: "2027-01-05" }, []).issues,
    ).toContain("invalid-date-range");
  });

  it("rejects malformed booking data and duplicate identifiers", () => {
    const result = assessRentalAvailability(
      { startDate: "2027-01-01", endDate: "2027-01-04" },
      [
        { id: "same", startDate: "bad", endDate: "2027-01-04", blocksAvailability: true },
        { id: "same", startDate: "2027-01-05", endDate: "2027-01-08", blocksAvailability: true },
      ],
    );
    expect(result.available).toBe(false);
    expect(result.issues).toContain("invalid-date");
    expect(result.issues).toContain("duplicate-booking-id");
  });
});

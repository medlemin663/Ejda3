import { describe, expect, it } from "vitest";

import { calculateRentalEstimate } from "./rental-pricing";

describe("calculateRentalEstimate", () => {
  it("charges one full day for a rental shorter than 24 hours", () => {
    expect(
      calculateRentalEstimate(
        "2027-01-01T08:00:00.000Z",
        "2027-01-02T07:59:59.000Z",
        1500,
        500,
      ),
    ).toEqual({
      billableDays: 1,
      dailyRateMru: 1500,
      rentalSubtotalMru: 1500,
      depositMru: 500,
    });
  });

  it("does not add another day when the rental ends exactly at 24 hours", () => {
    expect(
      calculateRentalEstimate(
        "2027-01-01T08:00:00.000Z",
        "2027-01-02T08:00:00.000Z",
        1500,
      )?.billableDays,
    ).toBe(1);
  });

  it("charges a second day when any part of that day is used", () => {
    expect(
      calculateRentalEstimate(
        "2027-01-01T08:00:00.000Z",
        "2027-01-02T08:00:01.000Z",
        1500,
      )?.billableDays,
    ).toBe(2);
  });

  it("keeps the deposit separate from the rental subtotal", () => {
    const estimate = calculateRentalEstimate(
      "2027-01-01T08:00:00.000Z",
      "2027-01-03T08:00:00.000Z",
      1250.5,
      700,
    );
    expect(estimate?.rentalSubtotalMru).toBe(2501);
    expect(estimate?.depositMru).toBe(700);
  });

  it("returns null for missing, invalid, or reversed dates", () => {
    expect(calculateRentalEstimate("", "2027-01-02", 100)).toBeNull();
    expect(calculateRentalEstimate("not-a-date", "2027-01-02", 100)).toBeNull();
    expect(calculateRentalEstimate("2027-01-03", "2027-01-02", 100)).toBeNull();
    expect(calculateRentalEstimate("2027-01-02", "2027-01-02", 100)).toBeNull();
  });

  it("rejects negative or non-finite price inputs", () => {
    expect(calculateRentalEstimate("2027-01-01", "2027-01-02", -1)).toBeNull();
    expect(calculateRentalEstimate("2027-01-01", "2027-01-02", 100, -1)).toBeNull();
    expect(calculateRentalEstimate("2027-01-01", "2027-01-02", Number.NaN)).toBeNull();
    expect(calculateRentalEstimate("2027-01-01", "2027-01-02", Number.POSITIVE_INFINITY)).toBeNull();
  });

  it("rejects estimates that overflow the supported monetary range", () => {
    expect(
      calculateRentalEstimate(
        "2027-01-01",
        "2027-01-03",
        Number.MAX_VALUE,
      ),
    ).toBeNull();
  });
});

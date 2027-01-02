import { describe, expect, it } from "vitest";
import {
  matchesIntercityTripRequest,
  validateIntercityTripRequest,
} from "./intercity-trip-request";

const request = {
  origin: "نواكشوط",
  destination: "أطار",
  travelDate: "2027-01-15",
  passengerCount: 2,
  flexibleDate: false,
  preferredDepartureFrom: "08:00",
  preferredDepartureUntil: "12:00",
  note: "مقعدان متجاوران إن أمكن",
};

describe("intercity passenger trip request", () => {
  it("validates a future route request", () => {
    expect(validateIntercityTripRequest(request, "2027-01-01")).toEqual([]);
  });

  it("rejects impossible calendar dates and malformed time windows", () => {
    expect(
      validateIntercityTripRequest({ ...request, travelDate: "2027-02-31" }, "2027-01-01"),
    ).toContain("invalid_date");
    expect(
      validateIntercityTripRequest(
        {
          ...request,
          destination: "نواكشوط",
          travelDate: "2026-01-01",
          passengerCount: 9,
          preferredDepartureFrom: "15:00",
          preferredDepartureUntil: "10:00",
        },
        "2027-01-01",
      ),
    ).toEqual(["same_city", "date_in_past", "invalid_passenger_count", "invalid_time_window"]);
  });

  it("matches route, date, time window and a valid integer seat capacity", () => {
    const trip = {
      origin: "نواكشوط",
      destination: "أطار",
      departureAt: "2027-01-15T09:30:00Z",
      seatsAvailable: 2,
    };
    expect(matchesIntercityTripRequest(request, trip)).toBe(true);
    expect(matchesIntercityTripRequest(request, { ...trip, seatsAvailable: 1 })).toBe(false);
    expect(matchesIntercityTripRequest(request, { ...trip, seatsAvailable: Number.NaN })).toBe(
      false,
    );
    expect(matchesIntercityTripRequest({ ...request, passengerCount: 0 }, trip)).toBe(false);
    expect(matchesIntercityTripRequest({ ...request, preferredDepartureFrom: "25:00" }, trip)).toBe(
      false,
    );
    expect(
      matchesIntercityTripRequest(request, { ...trip, departureAt: "2027-01-15T14:00:00Z" }),
    ).toBe(false);
  });

  it("allows the adjacent day only when the request is flexible", () => {
    const trip = {
      origin: "نواكشوط",
      destination: "أطار",
      departureAt: "2027-01-16T09:30:00Z",
      seatsAvailable: 2,
    };
    expect(matchesIntercityTripRequest(request, trip)).toBe(false);
    expect(matchesIntercityTripRequest({ ...request, flexibleDate: true }, trip)).toBe(true);
  });
});

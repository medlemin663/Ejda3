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
  it("rejects same-city, past date, excessive passengers and invalid time range", () => {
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
    ).toEqual([
      "same_city",
      "date_in_past",
      "invalid_passenger_count",
      "invalid_time_window",
    ]);
  });
  it("matches only the requested route, date, time window and capacity", () => {
    const trip = {
      origin: "نواكشوط",
      destination: "أطار",
      departureAt: "2027-01-15T09:30:00Z",
      seatsAvailable: 2,
    };
    expect(matchesIntercityTripRequest(request, trip)).toBe(true);
    expect(matchesIntercityTripRequest(request, { ...trip, seatsAvailable: 1 })).toBe(false);
    expect(
      matchesIntercityTripRequest(request, { ...trip, departureAt: "2027-01-15T14:00:00Z" }),
    ).toBe(false);
  });
});

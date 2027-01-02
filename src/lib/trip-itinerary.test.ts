import { describe, expect, it } from "vitest";
import { hasForwardStopPair, validateTripItinerary } from "./trip-itinerary";

const itinerary = {
  origin: "نواكشوط",
  destination: "أطار",
  stops: [
    {
      city: "أكجوجت",
      arrivalAt: "2027-01-15T08:00:00Z",
      departureAt: "2027-01-15T08:10:00Z",
    },
    {
      city: "وادان",
      arrivalAt: "2027-01-15T10:00:00Z",
      departureAt: "2027-01-15T10:05:00Z",
    },
  ],
};

describe("trip itinerary validation", () => {
  it("accepts an ordered route with timed intermediate stops", () => {
    expect(validateTripItinerary(itinerary)).toEqual([]);
  });

  it("rejects missing and consecutive duplicate cities", () => {
    expect(
      validateTripItinerary({
        ...itinerary,
        stops: [{ city: "", arrivalAt: null, departureAt: null }],
      }),
    ).toContain("empty_stop_city");
    expect(
      validateTripItinerary({
        ...itinerary,
        stops: [{ city: "نواكشوط", arrivalAt: null, departureAt: null }],
      }),
    ).toContain("duplicate_consecutive_city");
  });

  it("rejects invalid stop timestamps and departure before arrival", () => {
    const invalidTimestamp = validateTripItinerary({
      ...itinerary,
      stops: [{ city: "أكجوجت", arrivalAt: "bad", departureAt: null }],
    });
    expect(invalidTimestamp).toContain("invalid_timestamp");

    const reversedTimes = validateTripItinerary({
      ...itinerary,
      stops: [
        {
          city: "أكجوجت",
          arrivalAt: "2027-01-15T08:00:00Z",
          departureAt: "2027-01-15T07:00:00Z",
        },
      ],
    });
    expect(reversedTimes).toContain("arrival_after_departure");
  });

  it("rejects event times that move backwards along the route", () => {
    const result = validateTripItinerary({
      ...itinerary,
      stops: [
        {
          city: "أكجوجت",
          arrivalAt: "2027-01-15T10:00:00Z",
          departureAt: "2027-01-15T10:10:00Z",
        },
        {
          city: "وادان",
          arrivalAt: "2027-01-15T09:00:00Z",
          departureAt: "2027-01-15T09:05:00Z",
        },
      ],
    });
    expect(result).toContain("stop_time_out_of_order");
  });

  it("limits the number of intermediate stops", () => {
    expect(validateTripItinerary({ ...itinerary, maximumStops: 1 })).toContain("too_many_stops");
  });

  it("matches boarding and alighting only in forward route order", () => {
    expect(hasForwardStopPair(itinerary, "أكجوجت", "وادان")).toBe(true);
    expect(hasForwardStopPair(itinerary, "وادان", "أكجوجت")).toBe(false);
    expect(hasForwardStopPair(itinerary, "أطار", "أكجوجت")).toBe(false);
  });
});

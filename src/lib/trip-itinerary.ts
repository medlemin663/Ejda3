export type TripStopInput = {
  city: string;
  arrivalAt: string | null;
  departureAt: string | null;
};

export type TripItineraryIssue =
  | "origin_required"
  | "destination_required"
  | "same_endpoint"
  | "too_many_stops"
  | "empty_stop_city"
  | "duplicate_consecutive_city"
  | "invalid_timestamp"
  | "arrival_after_departure"
  | "stop_time_out_of_order"
  | "endpoint_mismatch";

export type TripItineraryInput = {
  origin: string;
  destination: string;
  stops: readonly TripStopInput[];
  maximumStops?: number;
};

function timestamp(value: string | null): number | null {
  if (value === null) return null;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * Validates the ordered intermediate stops for a published passenger trip.
 * Stops must be supplied in travel order; this function does not geocode cities,
 * infer road distances, or prove that a route is physically feasible.
 */
export function validateTripItinerary(input: TripItineraryInput): TripItineraryIssue[] {
  const issues: TripItineraryIssue[] = [];
  const origin = input.origin.trim();
  const destination = input.destination.trim();
  const maximumStops = input.maximumStops ?? 30;

  if (!origin) issues.push("origin_required");
  if (!destination) issues.push("destination_required");
  if (origin && destination && origin.toLocaleLowerCase() === destination.toLocaleLowerCase()) {
    issues.push("same_endpoint");
  }
  if (!Number.isInteger(maximumStops) || maximumStops < 0 || input.stops.length > maximumStops) {
    issues.push("too_many_stops");
  }

  const cities = [origin, ...input.stops.map((stop) => stop.city.trim()), destination];
  for (let index = 1; index < cities.length; index += 1) {
    const city = cities[index] ?? "";
    const previousCity = cities[index - 1] ?? "";
    if (!city) {
      if (index < cities.length - 1) issues.push("empty_stop_city");
      continue;
    }
    if (city.toLocaleLowerCase() === previousCity.toLocaleLowerCase()) {
      issues.push("duplicate_consecutive_city");
    }
  }

  let previousEventTime: number | null = null;
  for (const stop of input.stops) {
    const arrival = timestamp(stop.arrivalAt);
    const departure = timestamp(stop.departureAt);
    if (
      (stop.arrivalAt !== null && arrival === null) ||
      (stop.departureAt !== null && departure === null)
    ) {
      issues.push("invalid_timestamp");
      continue;
    }
    if (arrival !== null && departure !== null && departure < arrival) {
      issues.push("arrival_after_departure");
    }
    for (const eventTime of [arrival, departure]) {
      if (eventTime === null) continue;
      if (previousEventTime !== null && eventTime < previousEventTime) {
        issues.push("stop_time_out_of_order");
      }
      previousEventTime = eventTime;
    }
  }

  return [...new Set(issues)];
}

/** Confirms that a requested boarding/alighting pair exists in forward route order. */
export function hasForwardStopPair(
  itinerary: TripItineraryInput,
  boardingCity: string,
  alightingCity: string,
): boolean {
  const route = [
    itinerary.origin,
    ...itinerary.stops.map((stop) => stop.city),
    itinerary.destination,
  ].map((city) => city.trim().toLocaleLowerCase());
  const boarding = route.indexOf(boardingCity.trim().toLocaleLowerCase());
  const alighting = route.indexOf(alightingCity.trim().toLocaleLowerCase());
  return boarding >= 0 && alighting > boarding && validateTripItinerary(itinerary).length === 0;
}

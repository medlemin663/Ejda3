export type RentalBookingWindow = {
  id: string;
  startDate: string;
  endDate: string;
  blocksAvailability: boolean;
};

export type RentalAvailabilityIssue =
  | "invalid-request-id"
  | "invalid-date"
  | "invalid-date-range"
  | "duplicate-booking-id";

export type RentalAvailabilityResult = {
  available: boolean;
  conflictingBookingIds: string[];
  issues: RentalAvailabilityIssue[];
};

function parseDate(value: string): number | null {
  if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(value)) return null;
  const timestamp = Date.parse(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(timestamp)) return null;
  return new Date(timestamp).toISOString().slice(0, 10) === value ? timestamp : null;
}

/**
 * Checks a requested rental interval against blocking reservations.
 * Intervals are half-open [start, end): a booking ending on the requested
 * start date does not conflict with the next booking.
 *
 * This is a deterministic domain check only. Confirmation must repeat the
 * check transactionally on the server to prevent concurrent double-booking.
 */
export function assessRentalAvailability(
  request: { startDate: string; endDate: string },
  bookings: readonly RentalBookingWindow[],
): RentalAvailabilityResult {
  const issues: RentalAvailabilityIssue[] = [];
  const start = parseDate(request.startDate);
  const end = parseDate(request.endDate);
  if (start === null || end === null) issues.push("invalid-date");
  if (start !== null && end !== null && end <= start) issues.push("invalid-date-range");

  const ids = new Set<string>();
  for (const booking of bookings) {
    if (!booking.id.trim()) issues.push("invalid-request-id");
    if (ids.has(booking.id)) issues.push("duplicate-booking-id");
    ids.add(booking.id);
    if (parseDate(booking.startDate) === null || parseDate(booking.endDate) === null) {
      issues.push("invalid-date");
    } else if (
      Date.parse(`${booking.endDate}T00:00:00.000Z`) <=
      Date.parse(`${booking.startDate}T00:00:00.000Z`)
    ) {
      issues.push("invalid-date-range");
    }
  }

  if (issues.length || start === null || end === null) {
    return { available: false, conflictingBookingIds: [], issues: [...new Set(issues)] };
  }

  const conflicts = bookings
    .filter((booking) => {
      if (!booking.blocksAvailability) return false;
      const bookingStart = parseDate(booking.startDate);
      const bookingEnd = parseDate(booking.endDate);
      return (
        bookingStart !== null &&
        bookingEnd !== null &&
        start < bookingEnd &&
        bookingStart < end
      );
    })
    .map((booking) => booking.id);

  return { available: conflicts.length === 0, conflictingBookingIds: conflicts, issues: [] };
}

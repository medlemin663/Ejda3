export type AppointmentWaitlistInput = {
  serviceId: string;
  preferredDate: string;
  preferredTimeFrom?: string | null;
  preferredTimeUntil?: string | null;
  customerNote?: string | null;
};

export type AppointmentWaitlistIssue =
  "service_required" | "invalid_date" | "date_in_past" | "invalid_time_window" | "note_too_long";

function isCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(value + "T00:00:00.000Z");
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function validateAppointmentWaitlistInput(
  input: AppointmentWaitlistInput,
  today = new Date().toISOString().slice(0, 10),
): AppointmentWaitlistIssue[] {
  const issues: AppointmentWaitlistIssue[] = [];
  const serviceId = input.serviceId.trim();
  if (!serviceId || serviceId.length > 100) issues.push("service_required");
  if (!isCalendarDate(input.preferredDate)) {
    issues.push("invalid_date");
  } else if (!isCalendarDate(today) || input.preferredDate < today) {
    issues.push("date_in_past");
  }
  const from = input.preferredTimeFrom?.trim() ?? "";
  const until = input.preferredTimeUntil?.trim() ?? "";
  const validTime = (value: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
  if ((from || until) && (!validTime(from) || !validTime(until) || from >= until)) {
    issues.push("invalid_time_window");
  }
  if ((input.customerNote?.length ?? 0) > 500) issues.push("note_too_long");
  return issues;
}

export type AppointmentWaitlistCandidate = {
  serviceId: string;
  startsAt: string;
  durationMinutes: number;
};

/**
 * Advisory slot match only. Date and time are compared in UTC; the server must
 * re-check the provider's local timezone, live availability and booking rules.
 */
export function matchesAppointmentWaitlist(
  request: AppointmentWaitlistInput,
  slot: AppointmentWaitlistCandidate,
): boolean {
  const startsAt = new Date(slot.startsAt);
  if (
    request.serviceId.trim() !== slot.serviceId ||
    !Number.isFinite(startsAt.getTime()) ||
    !Number.isInteger(slot.durationMinutes) ||
    slot.durationMinutes <= 0 ||
    !isCalendarDate(request.preferredDate)
  ) {
    return false;
  }
  if (startsAt.toISOString().slice(0, 10) !== request.preferredDate) return false;
  const time = startsAt.toISOString().slice(11, 16);
  const from = request.preferredTimeFrom?.trim();
  const until = request.preferredTimeUntil?.trim();
  const validTime = (value: string) => /^([01]\\d|2[0-3]):[0-5]\\d$/.test(value);
  if (
    (from && !validTime(from)) ||
    (until && !validTime(until)) ||
    (from && until && from >= until) ||
    (from && time < from) ||
    (until && time > until)
  ) {
    return false;
  }
  return true;
}

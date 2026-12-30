export type AppointmentWaitlistInput = {
  serviceId: string;
  preferredDate: string;
  preferredTimeFrom?: string | null;
  preferredTimeUntil?: string | null;
  customerNote?: string | null;
};

export type AppointmentWaitlistIssue =
  | "service_required"
  | "invalid_date"
  | "date_in_past"
  | "invalid_time_window"
  | "note_too_long";

export function validateAppointmentWaitlistInput(
  input: AppointmentWaitlistInput,
  today = new Date().toISOString().slice(0, 10),
): AppointmentWaitlistIssue[] {
  const issues: AppointmentWaitlistIssue[] = [];
  if (!input.serviceId.trim() || input.serviceId.length > 100) issues.push("service_required");
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(input.preferredDate) ||
    !Number.isFinite(Date.parse(input.preferredDate + "T00:00:00Z"))
  ) {
    issues.push("invalid_date");
  } else if (input.preferredDate < today) {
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

/** Advisory slot match; provider availability and booking must be rechecked by the server. */
export function matchesAppointmentWaitlist(
  request: AppointmentWaitlistInput,
  slot: AppointmentWaitlistCandidate,
): boolean {
  if (request.serviceId !== slot.serviceId || !Number.isFinite(Date.parse(slot.startsAt))) {
    return false;
  }
  if (slot.startsAt.slice(0, 10) !== request.preferredDate) return false;
  const time = slot.startsAt.slice(11, 16);
  const from = request.preferredTimeFrom?.trim();
  const until = request.preferredTimeUntil?.trim();
  return !(from && until) || (time >= from && time <= until);
}

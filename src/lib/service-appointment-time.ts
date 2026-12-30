export function getAppointmentEndTime(
  startsAt: string,
  durationMinutes: number,
): Date | null {
  const start = new Date(startsAt);
  if (
    !startsAt.trim() ||
    !Number.isFinite(start.getTime()) ||
    !Number.isFinite(durationMinutes) ||
    !Number.isInteger(durationMinutes) ||
    durationMinutes <= 0
  ) {
    return null;
  }

  const end = new Date(start.getTime() + durationMinutes * 60_000);
  return Number.isFinite(end.getTime()) && end.getTime() > start.getTime() ? end : null;
}

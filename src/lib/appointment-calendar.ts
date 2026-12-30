export type AppointmentCalendarInviteInput = {
  uid: string;
  serviceName: string;
  businessName?: string | null;
  city?: string | null;
  startsAt: Date;
  durationMinutes: number;
  createdAt?: Date;
};

function toCalendarUtc(date: Date): string {
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function escapeCalendarText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\r\n|\n|\r/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

/**
 * Creates a tentative calendar event for a successfully submitted appointment.
 * A calendar file is a personal reminder only; TIMINIT remains the source of booking status.
 */
export function buildAppointmentCalendarInvite(
  input: AppointmentCalendarInviteInput,
): string {
  const {
    uid,
    serviceName,
    businessName = "",
    city = "",
    startsAt,
    durationMinutes,
    createdAt = new Date(),
  } = input;
  if (!uid.trim() || !serviceName.trim()) {
    throw new Error("Calendar invite requires a UID and service name");
  }
  if (!(startsAt instanceof Date) || !Number.isFinite(startsAt.getTime())) {
    throw new Error("Calendar invite start time is invalid");
  }
  if (!(createdAt instanceof Date) || !Number.isFinite(createdAt.getTime())) {
    throw new Error("Calendar invite creation time is invalid");
  }
  if (
    !Number.isSafeInteger(durationMinutes) ||
    durationMinutes <= 0 ||
    durationMinutes > 10080
  ) {
    throw new Error("Calendar invite duration is invalid");
  }
  const endsAt = new Date(startsAt.getTime() + durationMinutes * 60_000);
  if (!Number.isFinite(endsAt.getTime())) {
    throw new Error("Calendar invite end time is invalid");
  }
  const description = [
    "تم تسجيل طلب موعد عبر TIMINIT.",
    "هذا التذكير لا يعني أن مقدم الخدمة أكد الموعد.",
    "راجع حالة الحجز في حسابك على TIMINIT.",
    businessName ? `النشاط: ${businessName}` : "",
  ]
    .filter(Boolean)
    .join("\n");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//TIMINIT//Service Appointment//AR",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${escapeCalendarText(uid)}`,
    `DTSTAMP:${toCalendarUtc(createdAt)}`,
    `DTSTART:${toCalendarUtc(startsAt)}`,
    `DTEND:${toCalendarUtc(endsAt)}`,
    `SUMMARY:${escapeCalendarText(`طلب موعد: ${serviceName}`)}`,
    `DESCRIPTION:${escapeCalendarText(description)}`,
    ...(city ? [`LOCATION:${escapeCalendarText(city)}`] : []),
    "STATUS:TENTATIVE",
    "TRANSP:OPAQUE",
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return `${lines.join("\r\n")}\r\n`;
}

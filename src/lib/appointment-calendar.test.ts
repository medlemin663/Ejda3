import { describe, expect, it } from "vitest";

import { buildAppointmentCalendarInvite } from "./appointment-calendar";

describe("buildAppointmentCalendarInvite", () => {
  const base = {
    uid: "appointment-123@timinit.ink",
    serviceName: "صيانة منزلية",
    businessName: "مؤسسة النور",
    city: "نواكشوط",
    startsAt: new Date("2027-01-05T10:30:00.000Z"),
    durationMinutes: 90,
    createdAt: new Date("2026-12-30T20:00:00.000Z"),
  };

  it("creates a tentative calendar event with the correct UTC interval", () => {
    const invite = buildAppointmentCalendarInvite(base);
    expect(invite).toContain("DTSTART:20270105T103000Z");
    expect(invite).toContain("DTEND:20270105T120000Z");
    expect(invite).toContain("STATUS:TENTATIVE");
    expect(invite).toContain("METHOD:PUBLISH");
    expect(invite).toContain("راجع حالة الحجز في حسابك على TIMINIT.");
    expect(invite.endsWith("\r\n")).toBe(true);
  });

  it("escapes calendar delimiters and line breaks in user-facing text", () => {
    const invite = buildAppointmentCalendarInvite({
      ...base,
      serviceName: "خدمة،;\\متعددة\nالأسطر",
      city: "نواكشوط, عرفات",
    });
    expect(invite).toContain("SUMMARY:طلب موعد: خدمة،\\,\\;\\\\متعددة\\nالأسطر");
    expect(invite).toContain("LOCATION:نواكشوط\\, عرفات");
  });

  it("rejects invalid dates, identifiers, names, and durations", () => {
    expect(() =>
      buildAppointmentCalendarInvite({ ...base, startsAt: new Date("invalid") }),
    ).toThrow();
    expect(() => buildAppointmentCalendarInvite({ ...base, durationMinutes: 0 })).toThrow();
    expect(() => buildAppointmentCalendarInvite({ ...base, durationMinutes: 1.5 })).toThrow();
    expect(() => buildAppointmentCalendarInvite({ ...base, durationMinutes: 10081 })).toThrow();
    expect(() => buildAppointmentCalendarInvite({ ...base, uid: " " })).toThrow();
    expect(() => buildAppointmentCalendarInvite({ ...base, serviceName: " " })).toThrow();
  });

  it("omits an empty location instead of emitting an empty property", () => {
    const invite = buildAppointmentCalendarInvite({ ...base, city: "" });
    expect(invite).not.toContain("LOCATION:");
  });
});

import { describe, expect, it } from "vitest";
import {
  matchesAppointmentWaitlist,
  validateAppointmentWaitlistInput,
} from "./service-appointment-waitlist";

const request = {
  serviceId: "service-1",
  preferredDate: "2027-01-15",
  preferredTimeFrom: "09:00",
  preferredTimeUntil: "12:00",
  customerNote: "أفضل الفترة الصباحية",
};

describe("service appointment waitlist contract", () => {
  it("accepts a valid future waitlist request", () => {
    expect(validateAppointmentWaitlistInput(request, "2027-01-01")).toEqual([]);
  });
  it("rejects impossible dates, reversed time ranges and oversized notes", () => {
    expect(
      validateAppointmentWaitlistInput({ ...request, preferredDate: "2027-02-31" }, "2027-01-01"),
    ).toContain("invalid_date");
    expect(
      validateAppointmentWaitlistInput(
        {
          ...request,
          preferredDate: "2026-01-01",
          preferredTimeFrom: "13:00",
          preferredTimeUntil: "08:00",
          customerNote: "x".repeat(501),
        },
        "2027-01-01",
      ),
    ).toEqual(["date_in_past", "invalid_time_window", "note_too_long"]);
  });
  it("matches only valid slots for the requested service, date and time range", () => {
    const slot = {
      serviceId: "service-1",
      startsAt: "2027-01-15T10:30:00Z",
      durationMinutes: 45,
    };
    expect(matchesAppointmentWaitlist(request, slot)).toBe(true);
    expect(matchesAppointmentWaitlist(request, { ...slot, serviceId: "service-2" })).toBe(false);
    expect(matchesAppointmentWaitlist(request, { ...slot, durationMinutes: 0 })).toBe(false);
    expect(matchesAppointmentWaitlist(request, { ...slot, startsAt: "2027-01-15T14:00:00Z" })).toBe(
      false,
    );
    expect(
      matchesAppointmentWaitlist(
        { ...request, preferredTimeFrom: "25:00", preferredTimeUntil: null },
        slot,
      ),
    ).toBe(false);
    expect(
      matchesAppointmentWaitlist(
        { ...request, preferredTimeFrom: "11:00", preferredTimeUntil: null },
        slot,
      ),
    ).toBe(false);
  });
});

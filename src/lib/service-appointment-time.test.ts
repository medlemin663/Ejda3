import { describe, expect, it } from "vitest";
import { getAppointmentEndTime } from "./service-appointment-time";

describe("getAppointmentEndTime", () => {
  it("adds the published service duration to the selected start time", () => {
    const end = getAppointmentEndTime("2027-01-10T09:30:00.000Z", 90);
    expect(end?.toISOString()).toBe("2027-01-10T11:00:00.000Z");
  });

  it("handles appointments that finish on the next day", () => {
    const end = getAppointmentEndTime("2027-01-10T23:30:00.000Z", 90);
    expect(end?.toISOString()).toBe("2027-01-11T01:00:00.000Z");
  });

  it("rejects missing or invalid start values", () => {
    expect(getAppointmentEndTime("", 30)).toBeNull();
    expect(getAppointmentEndTime("not-a-date", 30)).toBeNull();
  });

  it("rejects non-positive, fractional, or non-finite durations", () => {
    expect(getAppointmentEndTime("2027-01-10T09:30:00.000Z", 0)).toBeNull();
    expect(getAppointmentEndTime("2027-01-10T09:30:00.000Z", -10)).toBeNull();
    expect(getAppointmentEndTime("2027-01-10T09:30:00.000Z", 1.5)).toBeNull();
    expect(getAppointmentEndTime("2027-01-10T09:30:00.000Z", Number.NaN)).toBeNull();
    expect(
      getAppointmentEndTime("2027-01-10T09:30:00.000Z", Number.POSITIVE_INFINITY),
    ).toBeNull();
  });

  it("rejects dates whose calculated end exceeds the supported date range", () => {
    expect(getAppointmentEndTime("275760-09-13T00:00:00.000Z", 60)).toBeNull();
  });
});

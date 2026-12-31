import { describe, expect, it } from "vitest";
import {
  isInQuietHours,
  shouldDeliverNotification,
  validateNotificationPreferences,
} from "./notification-preferences";

describe("notification preferences", () => {
  it("validates quiet hours", () => {
    expect(
      validateNotificationPreferences({
        channels: { email: true },
        quietHoursEnabled: true,
        quietHoursStart: "22:00",
        quietHoursEnd: "07:00",
        marketingOptIn: false,
      }),
    ).toEqual([]);
    expect(
      validateNotificationPreferences({
        channels: {},
        quietHoursEnabled: true,
        quietHoursStart: "25:00",
        quietHoursEnd: "07:00",
        marketingOptIn: false,
      }),
    ).toContain("invalid_time");
  });

  it("respects overnight quiet hours and marketing opt-in", () => {
    expect(isInQuietHours("23:00", "22:00", "07:00")).toBe(true);
    expect(isInQuietHours("08:00", "22:00", "07:00")).toBe(false);
    const prefs = {
      channels: { sms: true, email: true },
      quietHoursEnabled: true,
      quietHoursStart: "22:00",
      quietHoursEnd: "07:00",
      marketingOptIn: false,
    };
    expect(shouldDeliverNotification(prefs, "sms", "23:30", false)).toBe(false);
    expect(shouldDeliverNotification(prefs, "email", "10:00", true)).toBe(false);
    expect(shouldDeliverNotification(prefs, "in_app", "23:30", false)).toBe(true);
  });
});

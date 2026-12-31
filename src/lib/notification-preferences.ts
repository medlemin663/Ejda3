/**
 * Batch 6 — Notification center preferences and quiet hours.
 */

export type NotificationChannel = "in_app" | "email" | "sms" | "whatsapp";

export type NotificationPreferencesInput = {
  channels: Partial<Record<NotificationChannel, boolean>>;
  quietHoursEnabled: boolean;
  quietHoursStart?: string | null; // HH:MM
  quietHoursEnd?: string | null;
  marketingOptIn: boolean;
};

export type NotificationPreferenceIssue =
  | "invalid_time"
  | "quiet_hours_incomplete"
  | "invalid_channel";

const channels = new Set<NotificationChannel>(["in_app", "email", "sms", "whatsapp"]);

export function validateNotificationPreferences(
  input: NotificationPreferencesInput,
): NotificationPreferenceIssue[] {
  const issues: NotificationPreferenceIssue[] = [];
  for (const key of Object.keys(input.channels)) {
    if (!channels.has(key as NotificationChannel)) issues.push("invalid_channel");
  }
  if (input.quietHoursEnabled) {
    const start = input.quietHoursStart?.trim() ?? "";
    const end = input.quietHoursEnd?.trim() ?? "";
    if (!start || !end) issues.push("quiet_hours_incomplete");
    else if (
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(start) ||
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(end)
    ) {
      issues.push("invalid_time");
    }
  }
  return [...new Set(issues)];
}

/** True if local HH:MM falls inside quiet window (supports overnight ranges). */
export function isInQuietHours(
  localHm: string,
  start: string,
  end: string,
): boolean {
  if (start === end) return true;
  if (start < end) return localHm >= start && localHm < end;
  return localHm >= start || localHm < end;
}

export function shouldDeliverNotification(
  prefs: NotificationPreferencesInput,
  channel: NotificationChannel,
  localHm: string,
  isMarketing: boolean,
): boolean {
  if (isMarketing && !prefs.marketingOptIn) return false;
  if (prefs.channels[channel] === false) return false;
  if (channel === "in_app") return true; // in-app always stored; quiet hours delay external only
  if (
    prefs.quietHoursEnabled &&
    prefs.quietHoursStart &&
    prefs.quietHoursEnd &&
    isInQuietHours(localHm, prefs.quietHoursStart, prefs.quietHoursEnd)
  ) {
    return false;
  }
  return prefs.channels[channel] !== false;
}

import { describe, expect, it } from "vitest";
import { filterReminderList, getReminderBucket, type ReminderListRow } from "./reminder-management";

const now = new Date("2026-12-30T12:00:00.000Z");
const overdueReminder: ReminderListRow = {
  id: "late",
  title: "متأخر",
  remind_at: "2026-12-29T12:00:00.000Z",
  status: "active",
};
const upcomingReminder: ReminderListRow = {
  id: "soon",
  title: "قادم",
  remind_at: "2026-12-31T12:00:00.000Z",
  status: "active",
};
const completedReminder: ReminderListRow = {
  id: "done",
  title: "مكتمل",
  remind_at: "2026-12-28T12:00:00.000Z",
  status: "completed",
};
const cancelledReminder: ReminderListRow = {
  id: "cancel",
  title: "ملغى",
  remind_at: "2026-12-27T12:00:00.000Z",
  status: "cancelled",
};
const reminders: ReminderListRow[] = [
  overdueReminder,
  upcomingReminder,
  completedReminder,
  cancelledReminder,
];

describe("reminder management", () => {
  it("classifies active reminders by their due time", () => {
    expect(getReminderBucket(overdueReminder, now)).toBe("overdue");
    expect(getReminderBucket(upcomingReminder, now)).toBe("upcoming");
  });

  it("keeps completed and cancelled reminders out of overdue", () => {
    expect(getReminderBucket(completedReminder, now)).toBe("completed");
    expect(getReminderBucket(cancelledReminder, now)).toBe("cancelled");
  });

  it("filters active, overdue, upcoming, completed, and cancelled reminders", () => {
    expect(filterReminderList(reminders, "active", now).map((x) => x.id)).toEqual(["late", "soon"]);
    expect(filterReminderList(reminders, "overdue", now).map((x) => x.id)).toEqual(["late"]);
    expect(filterReminderList(reminders, "upcoming", now).map((x) => x.id)).toEqual(["soon"]);
    expect(filterReminderList(reminders, "completed", now).map((x) => x.id)).toEqual(["done"]);
    expect(filterReminderList(reminders, "cancelled", now).map((x) => x.id)).toEqual(["cancel"]);
  });

  it("sorts active reminders by nearest due time", () => {
    expect(filterReminderList(reminders, "active", now).map((x) => x.id)).toEqual(["late", "soon"]);
  });
});

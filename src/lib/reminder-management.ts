export type ReminderListRow = {
  id: string;
  title: string;
  remind_at: string;
  status: "active" | "completed" | "cancelled" | string;
};

export type ReminderBucket = "overdue" | "upcoming" | "completed" | "cancelled";

export function getReminderBucket(
  reminder: ReminderListRow,
  now: Date,
): ReminderBucket {
  if (reminder.status === "completed") return "completed";
  if (reminder.status === "cancelled") return "cancelled";
  return new Date(reminder.remind_at).getTime() <= now.getTime() ? "overdue" : "upcoming";
}

export function filterReminderList<T extends ReminderListRow>(
  reminders: T[],
  filter: "active" | ReminderBucket,
  now: Date,
): T[] {
  return reminders
    .filter((reminder) => {
      const bucket = getReminderBucket(reminder, now);
      return filter === "active"
        ? reminder.status === "active"
        : bucket === filter;
    })
    .sort((a, b) => {
      const aTime = new Date(a.remind_at).getTime();
      const bTime = new Date(b.remind_at).getTime();
      if (filter === "completed" || filter === "cancelled") return bTime - aTime;
      return aTime - bTime;
    });
}

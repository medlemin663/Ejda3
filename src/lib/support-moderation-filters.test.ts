import { describe, expect, it } from "vitest";
import { countModerationTickets, filterModerationTickets } from "./support-moderation-filters";

const tickets = [
  {
    reference: "SUP-001",
    subject: "تأخر شحنة",
    message: "لم تصل الشحنة",
    status: "open",
    category: "complaint",
  },
  {
    reference: "SUP-002",
    subject: "استفسار حساب",
    message: "أحتاج مساعدة",
    status: "in_review",
    category: "support",
  },
  {
    reference: "SUP-003",
    subject: "نزاع دفع",
    message: "أنتظر مراجعة المبلغ",
    status: "waiting_user",
    category: "dispute",
  },
  {
    reference: "SUP-004",
    subject: "بلاغ محتوى",
    message: "تمت المعالجة",
    status: "resolved",
    category: "report",
  },
  {
    reference: "SUP-005",
    subject: "شكوى قديمة",
    message: "أغلق الطلب",
    status: "closed",
    category: "complaint",
  },
];

describe("support moderation filters", () => {
  it("filters active tickets and each individual status", () => {
    expect(
      filterModerationTickets(tickets, { status: "active", category: "all", search: "" }),
    ).toHaveLength(3);
    expect(
      filterModerationTickets(tickets, { status: "resolved", category: "all", search: "" }),
    ).toEqual([tickets[3]]);
  });

  it("combines category and status filters", () => {
    expect(
      filterModerationTickets(tickets, { status: "active", category: "complaint", search: "" }),
    ).toEqual([tickets[0]]);
  });

  it("searches reference, subject and message case-insensitively", () => {
    expect(
      filterModerationTickets(tickets, { status: "all", category: "all", search: "sup-003" }),
    ).toEqual([tickets[2]]);
    expect(
      filterModerationTickets(tickets, {
        status: "all",
        category: "all",
        search: "مراجعة المبلغ",
      }),
    ).toEqual([tickets[2]]);
  });

  it("counts active and terminal states", () => {
    expect(countModerationTickets(tickets)).toEqual({
      all: 5,
      active: 3,
      open: 1,
      in_review: 1,
      waiting_user: 1,
      resolved: 1,
      closed: 1,
    });
  });

  it("does not mutate the original collection", () => {
    const original = [...tickets];
    filterModerationTickets(tickets, { status: "all", category: "all", search: "شكوى" });
    expect(tickets).toEqual(original);
  });
});

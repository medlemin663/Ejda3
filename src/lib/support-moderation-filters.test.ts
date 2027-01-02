import { describe, expect, it } from "vitest";
import { countModerationTickets, filterModerationTickets } from "./support-moderation-filters";

const tickets = [
  {
    reference: "S-001",
    subject: "مشكلة في الطلب",
    message: "تأخر التسليم",
    status: "open",
    category: "complaint",
  },
  {
    reference: "S-002",
    subject: "استفسار الحساب",
    message: "تغيير رقم الهاتف",
    status: "in_review",
    category: "support",
  },
  {
    reference: "S-003",
    subject: "بلاغ إعلان",
    message: "محتوى مخالف",
    status: "waiting_user",
    category: "report",
  },
  {
    reference: "S-004",
    subject: "نزاع دفع",
    message: "مراجعة التسوية",
    status: "resolved",
    category: "dispute",
  },
  {
    reference: "S-005",
    subject: "شكوى قديمة",
    message: "أغلقت المعالجة",
    status: "closed",
    category: "complaint",
  },
];

describe("support moderation queue filters", () => {
  it("searches reference, subject and message", () => {
    expect(
      filterModerationTickets(tickets, { query: "s-002", category: "all", status: "all" }),
    ).toEqual([tickets[1]]);
    expect(
      filterModerationTickets(tickets, { query: "مخالف", category: "all", status: "all" }),
    ).toEqual([tickets[2]]);
  });

  it("combines category and status filters", () => {
    expect(
      filterModerationTickets(tickets, { query: "", category: "complaint", status: "open" }),
    ).toEqual([tickets[0]]);
    expect(
      filterModerationTickets(tickets, { query: "", category: "complaint", status: "closed" }),
    ).toEqual([tickets[4]]);
  });

  it("combines text search with category and status", () => {
    expect(
      filterModerationTickets(tickets, { query: "تسليم", category: "complaint", status: "open" }),
    ).toEqual([tickets[0]]);
    expect(
      filterModerationTickets(tickets, { query: "تسليم", category: "support", status: "open" }),
    ).toEqual([]);
  });

  it("counts every known status and the total", () => {
    expect(countModerationTickets(tickets)).toEqual({
      all: 5,
      open: 1,
      in_review: 1,
      waiting_user: 1,
      resolved: 1,
      closed: 1,
    });
  });
});

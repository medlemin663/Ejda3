import { describe, expect, it } from "vitest";
import { filterSupportTickets, getSupportTicketCounts } from "./support-ticket-filters";

const tickets = [
  {
    reference: "SUP-100",
    category: "support",
    subject: "تسجيل الدخول",
    message: "لا أستطيع الدخول إلى الحساب",
    status: "open",
  },
  {
    reference: "SUP-101",
    category: "complaint",
    subject: "تأخر الطلب",
    message: "لم يصل طلبي بعد",
    status: "in_review",
  },
  {
    reference: "SUP-102",
    category: "report",
    subject: "بلاغ عن إعلان",
    message: "الإعلان يحتوي على معلومات غير صحيحة",
    status: "resolved",
  },
  {
    reference: "SUP-103",
    category: "dispute",
    subject: "نزاع مع مقدم الخدمة",
    message: "تم إغلاق النزاع",
    status: "closed",
  },
];

describe("filterSupportTickets", () => {
  it("returns all tickets when no filters are selected", () => {
    expect(filterSupportTickets(tickets)).toEqual(tickets);
  });

  it("searches reference, subject, and message without case sensitivity", () => {
    expect(filterSupportTickets(tickets, { query: "sup-101" })).toEqual([tickets[1]]);
    expect(filterSupportTickets(tickets, { query: "معلومات غير صحيحة" })).toEqual([tickets[2]]);
  });

  it("filters active and resolved tickets using the support status contract", () => {
    expect(filterSupportTickets(tickets, { status: "active" })).toEqual(tickets.slice(0, 2));
    expect(filterSupportTickets(tickets, { status: "resolved" })).toEqual(tickets.slice(2));
  });

  it("combines category, status, and text filters", () => {
    expect(
      filterSupportTickets(tickets, {
        category: "complaint",
        status: "active",
        query: "تأخر",
      }),
    ).toEqual([tickets[1]]);
  });

  it("returns counts for the loaded ticket set", () => {
    expect(getSupportTicketCounts(tickets)).toEqual({
      total: 4,
      active: 2,
      resolved: 2,
    });
  });
});

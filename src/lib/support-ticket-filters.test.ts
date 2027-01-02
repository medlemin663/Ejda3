import { describe, expect, it } from "vitest";
import { countSupportTicketsByStatus, filterSupportTickets } from "./support-ticket-filters";

const tickets = [
  { reference: "T-100", subject: "تأخر الطلب", message: "أحتاج تحديثاً", status: "in_review" },
  { reference: "T-101", subject: "استفسار دفع", message: "تم حل المشكلة", status: "resolved" },
  {
    reference: "T-102",
    subject: "تعديل موعد",
    message: "بانتظار معلومات إضافية",
    status: "waiting_user",
  },
  { reference: "T-103", subject: "بلاغ", message: "تم إغلاق البلاغ", status: "closed" },
];

describe("support ticket filters", () => {
  it("searches reference, subject, and message without case sensitivity", () => {
    expect(filterSupportTickets(tickets, "t-101", "all")).toEqual([tickets[1]]);
    expect(filterSupportTickets(tickets, "معلومات", "all")).toEqual([tickets[2]]);
  });

  it("combines status and text filters", () => {
    expect(filterSupportTickets(tickets, "موعد", "waiting_user")).toEqual([tickets[2]]);
    expect(filterSupportTickets(tickets, "موعد", "resolved")).toEqual([]);
  });

  it("trims a search query and returns all matching statuses for an empty query", () => {
    expect(filterSupportTickets(tickets, "  ", "all")).toHaveLength(4);
  });

  it("counts known statuses and keeps the total count", () => {
    expect(countSupportTicketsByStatus(tickets)).toEqual({
      all: 4,
      in_review: 1,
      waiting_user: 1,
      resolved: 1,
      closed: 1,
    });
  });

  it("does not expose or mutate the supplied ticket collection", () => {
    const original = [...tickets];
    filterSupportTickets(tickets, "بلاغ", "all");
    expect(tickets).toEqual(original);
  });
});

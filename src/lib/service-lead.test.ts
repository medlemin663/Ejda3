import { describe, expect, it } from "vitest";
import {
  canTransitionServiceLead,
  filterProviderLeads,
  validateProviderQuote,
  validateServiceLeadInput,
} from "./service-lead";

const serviceId = "77777777-7777-4777-8777-777777777777";
const leadId = "88888888-8888-4888-8888-888888888888";
const biz = "99999999-9999-4999-8999-999999999999";

describe("service lead and quote", () => {
  it("validates a future preferred appointment request", () => {
    expect(
      validateServiceLeadInput(
        {
          serviceId,
          customerNote: "صيانة مكيف",
          preferredStartsAt: "2027-02-01T10:00:00Z",
          contactPhone: "22123456",
        },
        "2027-01-01T00:00:00Z",
      ),
    ).toEqual([]);
  });

  it("rejects past times and invalid prices", () => {
    expect(
      validateServiceLeadInput(
        { serviceId, preferredStartsAt: "2020-01-01T00:00:00Z" },
        "2027-01-01T00:00:00Z",
      ),
    ).toContain("preferred_time_in_past");
    expect(validateProviderQuote({ leadId, priceMru: -5 })).toContain("invalid_price");
  });

  it("allows quote then accept, not skip to accept without quote path rules", () => {
    expect(canTransitionServiceLead("submitted", "quoted")).toBe(true);
    expect(canTransitionServiceLead("quoted", "accepted")).toBe(true);
    expect(canTransitionServiceLead("rejected", "accepted")).toBe(false);
  });

  it("isolates provider inbox by business", () => {
    const rows = [
      { businessId: biz, status: "submitted" as const },
      { businessId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", status: "quoted" as const },
      { businessId: biz, status: "accepted" as const },
    ];
    expect(filterProviderLeads(rows, biz, "open")).toHaveLength(1);
    expect(filterProviderLeads(rows, biz)).toHaveLength(2);
  });
});

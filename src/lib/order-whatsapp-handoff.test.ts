import { describe, expect, it } from "vitest";
import { buildOrderWhatsAppHandoff } from "./order-whatsapp-handoff";

describe("order WhatsApp handoff", () => {
  it("builds a wa.me link for a confirmed order", () => {
    const result = buildOrderWhatsAppHandoff({
      merchantPhone: "22123456",
      orderReference: "TM-ABC123",
      orderStatus: "confirmed",
      itemSummary: "أرز × 2",
      totalMru: 680,
    });
    expect(result.issues).toEqual([]);
    expect(result.url).toMatch(/^https:\/\/wa\.me\/22222123456\?text=/);
    expect(result.message).toContain("TM-ABC123");
    expect(result.message).not.toMatch(/\+222|auth|password/i);
  });

  it("blocks pending orders and missing phone", () => {
    expect(
      buildOrderWhatsAppHandoff({
        merchantPhone: null,
        orderReference: "TM-1",
        orderStatus: "pending",
      }).issues,
    ).toEqual(expect.arrayContaining(["order_not_confirmed", "missing_merchant_phone"]));
  });
});

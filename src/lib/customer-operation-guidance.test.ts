import { describe, expect, it } from "vitest";
import { getCustomerOperationGuidance } from "./customer-operation-guidance";

describe("customer operation guidance", () => {
  it.each([
    ["order", "/market"],
    ["appointment", "/services"],
    ["rental", "/rental"],
    ["trip", "/transport"],
  ] as const)(
    "returns a relevant discovery destination for completed %s operations",
    (type, route) => {
      const guidance = getCustomerOperationGuidance("completed", type);
      expect(guidance.destination).toBe(route);
      expect(guidance.actionLabel).toBe("استكشف المزيد");
    },
  );

  it("suggests finding an alternative after cancellation", () => {
    const guidance = getCustomerOperationGuidance("cancelled", "rental");
    expect(guidance.destination).toBe("/rental");
    expect(guidance.actionLabel).toBe("ابحث عن بديل");
  });

  it.each(["refunded", "disputed"])("routes %s operations to support", (status) => {
    const guidance = getCustomerOperationGuidance(status, "order");
    expect(guidance.destination).toBe("/support");
    expect(guidance.actionLabel).toBe("مركز الدعم");
  });

  it.each(["created", "pending", "confirmed", "paid", "in_progress"])(
    "does not offer a premature repeat action for %s operations",
    (status) => {
      const guidance = getCustomerOperationGuidance(status, "order");
      expect(guidance.destination).toBeNull();
      expect(guidance.actionLabel).toBeNull();
      expect(guidance.message.length).toBeGreaterThan(10);
    },
  );

  it("provides a safe support fallback for an unknown status", () => {
    expect(getCustomerOperationGuidance("unknown", "order").destination).toBe("/support");
  });
});

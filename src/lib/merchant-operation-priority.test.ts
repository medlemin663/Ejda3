import { describe, expect, it } from "vitest";
import { prioritizeMerchantOperations } from "./merchant-operation-priority";

const now = Date.parse("2026-12-31T12:00:00.000Z");
const rows = [
  { id: "new", status: "pending", created_at: "2026-12-31T10:00:00.000Z" },
  { id: "old-pending", status: "pending", created_at: "2026-12-30T10:00:00.000Z" },
  { id: "old-active", status: "in_progress", created_at: "2026-12-28T10:00:00.000Z" },
  { id: "completed", status: "completed", created_at: "2026-12-20T10:00:00.000Z" },
  { id: "invalid-date", status: "pending", created_at: "invalid" },
];

describe("merchant operation follow-up priority", () => {
  it("marks pending requests after 24 hours for follow-up", () => {
    const result = prioritizeMerchantOperations(rows, now);
    expect(result.operations.find((item) => item.id === "old-pending")?.needsFollowUp).toBe(true);
    expect(result.operations.find((item) => item.id === "new")?.needsFollowUp).toBe(false);
  });

  it("marks active requests after 48 hours but never terminal requests", () => {
    const result = prioritizeMerchantOperations(rows, now);
    expect(result.operations.find((item) => item.id === "old-active")?.needsFollowUp).toBe(true);
    expect(result.operations.find((item) => item.id === "completed")?.needsFollowUp).toBe(false);
  });

  it("puts follow-up items first and returns accurate summary counts", () => {
    const result = prioritizeMerchantOperations(rows, now);
    expect(result.operations.slice(0, 2).map((item) => item.id)).toEqual([
      "old-active",
      "old-pending",
    ]);
    expect(result.needsFollowUpCount).toBe(2);
    expect(result.pendingCount).toBe(3);
  });

  it("handles invalid timestamps without falsely flagging an operation", () => {
    const result = prioritizeMerchantOperations(rows, now);
    const invalid = result.operations.find((item) => item.id === "invalid-date");
    expect(invalid?.ageHours).toBeNull();
    expect(invalid?.needsFollowUp).toBe(false);
  });
});


describe("merchant operation next action", () => {
  it("guides the merchant to the action supported by each active status", async () => {
    const { getMerchantOperationNextAction } = await import("./merchant-operation-priority");
    expect(getMerchantOperationNextAction("pending")).toContain("أكّده");
    expect(getMerchantOperationNextAction("confirmed")).toContain("ابدأ");
    expect(getMerchantOperationNextAction("paid")).toContain("ابدأ");
    expect(getMerchantOperationNextAction("in_progress")).toContain("الإكمال");
  });

  it("does not suggest an active action for terminal or unknown statuses", async () => {
    const { getMerchantOperationNextAction } = await import("./merchant-operation-priority");
    expect(getMerchantOperationNextAction("completed")).toContain("اكتملت");
    expect(getMerchantOperationNextAction("cancelled")).toContain("أُلغيت");
    expect(getMerchantOperationNextAction("unknown")).toContain("راجع");
  });
});

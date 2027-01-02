import { describe, expect, it } from "vitest";
import { summarizeMerchantOperations } from "./merchant-analytics";

describe("merchant analytics breakdown", () => {
  it("separates completed, pending and cancelled operation value", () => {
    expect(
      summarizeMerchantOperations([
        { status: "completed", amount_mru: 100 },
        { status: "confirmed", amount_mru: "50" },
        { status: "in_progress", amount_mru: 25 },
        { status: "cancelled", amount_mru: 20 },
      ]),
    ).toEqual({
      operationCount: 4,
      completedCount: 1,
      pendingCount: 2,
      cancelledCount: 1,
      totalValueMru: 195,
      completedValueMru: 100,
      pendingValueMru: 75,
      averageOperationMru: 48.75,
      completionRatePercent: 25,
    });
  });

  it("returns safe zero metrics for an empty period", () => {
    expect(summarizeMerchantOperations([])).toEqual({
      operationCount: 0,
      completedCount: 0,
      pendingCount: 0,
      cancelledCount: 0,
      totalValueMru: 0,
      completedValueMru: 0,
      pendingValueMru: 0,
      averageOperationMru: 0,
      completionRatePercent: 0,
    });
  });

  it("does not let invalid or negative amounts corrupt totals", () => {
    const result = summarizeMerchantOperations([
      { status: "completed", amount_mru: "invalid" },
      { status: "pending", amount_mru: -100 },
    ]);
    expect(result.totalValueMru).toBe(0);
    expect(result.completedValueMru).toBe(0);
    expect(result.pendingValueMru).toBe(0);
  });
});

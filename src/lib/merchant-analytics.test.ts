import { describe, expect, it } from "vitest";
import {
  buildMerchantAnalyticsDetail,
  summarizeMerchantOperations,
} from "./merchant-analytics";

describe("summarizeMerchantOperations", () => {
  it("separates completed, pending and cancelled value", () => {
    const summary = summarizeMerchantOperations([
      { status: "completed", amount_mru: 1200 },
      { status: "confirmed", amount_mru: "300" },
      { status: "cancelled", amount_mru: 500 },
      { status: "in_progress", amount_mru: 200 },
    ]);

    expect(summary).toMatchObject({
      operationCount: 4,
      completedCount: 1,
      pendingCount: 2,
      cancelledCount: 1,
      totalValueMru: 2200,
      completedValueMru: 1200,
      pendingValueMru: 500,
      completionRate: 50,
      cancellationRate: 50,
      averageOperationMru: 550,
    });
  });

  it("does not divide by zero when there are no decided operations", () => {
    const summary = summarizeMerchantOperations([{ status: "pending", amount_mru: 100 }]);

    expect(summary.completionRate).toBe(0);
    expect(summary.cancellationRate).toBe(0);
  });

  it("ignores invalid and negative amounts without losing operation counts", () => {
    const summary = summarizeMerchantOperations([
      { status: "completed", amount_mru: "not-a-number" },
      { status: "cancelled", amount_mru: -50 },
    ]);

    expect(summary.operationCount).toBe(2);
    expect(summary.completedValueMru).toBe(0);
    expect(summary.totalValueMru).toBe(0);
  });
});

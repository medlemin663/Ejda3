import { describe, expect, it } from "vitest";
import { buildMerchantAnalyticsDetail, summarizeMerchantOperations } from "./merchant-analytics";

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

  it("builds daily, hourly, median and pending-age analytics", () => {
    const detail = buildMerchantAnalyticsDetail(
      [
        { status: "completed", amount_mru: 100, created_at: "2027-01-01T09:00:00.000Z" },
        { status: "pending", amount_mru: 200, created_at: "2027-01-01T10:00:00.000Z" },
      ],
      7,
      new Date("2027-01-02T00:00:00.000Z"),
    );

    expect(detail.medianOperationMru).toBe(150);
    expect(detail.dailyTrend).toMatchObject([
      { day: "2027-01-01", count: 2, completed: 1, valueMru: 300 },
    ]);
    expect(detail.hourlyStats[9]).toBe(1);
    expect(detail.hourlyStats[10]).toBe(1);
    expect(detail.aging.underTwoDays).toBe(1);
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

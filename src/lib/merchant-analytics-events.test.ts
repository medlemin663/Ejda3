import { describe, expect, it } from "vitest";
import {
  dedupeAnalyticsEvents,
  isAdvancedMetricEnabled,
  summarizeAnalyticsEvents,
  validateAnalyticsEvent,
} from "./merchant-analytics-events";

const biz = "11111111-1111-4111-8111-111111111111";

describe("merchant analytics events", () => {
  it("validates a product click without PII", () => {
    expect(
      validateAnalyticsEvent({
        kind: "product_click",
        businessId: biz,
        occurredAt: "2026-12-30T12:00:00Z",
        subjectId: "22222222-2222-4222-8222-222222222222",
        customerKey: "cust_ab12",
      }),
    ).toEqual([]);
  });

  it("rejects email-like customer keys and missing subject", () => {
    expect(
      validateAnalyticsEvent({
        kind: "order_created",
        businessId: biz,
        occurredAt: "2026-12-30T12:00:00Z",
        customerKey: "a@b.com",
      }),
    ).toEqual(expect.arrayContaining(["missing_subject", "pii_not_allowed"]));
  });

  it("dedupes retries and gates advanced metrics", () => {
    const base = {
      kind: "listing_view" as const,
      businessId: biz,
      occurredAt: "2026-12-30T08:00:00Z",
      customerKey: "c1",
    };
    expect(dedupeAnalyticsEvents([base, { ...base, occurredAt: "2026-12-30T09:00:00Z" }])).toHaveLength(
      1,
    );
    expect(isAdvancedMetricEnabled("conversionRate", {})).toBe(false);
    expect(isAdvancedMetricEnabled("conversionRate", { advancedAnalytics: true })).toBe(true);
    expect(isAdvancedMetricEnabled("operationCount")).toBe(true);
  });

  it("summarizes conversion", () => {
    const summary = summarizeAnalyticsEvents([
      {
        kind: "order_created",
        businessId: biz,
        occurredAt: "2026-12-30T10:00:00Z",
        subjectId: "a",
      },
      {
        kind: "order_completed",
        businessId: biz,
        occurredAt: "2026-12-30T11:00:00Z",
        subjectId: "a",
      },
    ]);
    expect(summary.conversionRate).toBe(1);
  });
});

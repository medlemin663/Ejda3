/**
 * Batch 5 — Merchant analytics event semantics (#30).
 * Defines countable events and free vs advanced (flagged) metrics.
 * Does not instrument production or add billing.
 */

export type AnalyticsEventKind =
  | "listing_view"
  | "product_click"
  | "order_created"
  | "order_completed"
  | "repeat_customer";

export type AnalyticsEvent = {
  kind: AnalyticsEventKind;
  businessId: string;
  occurredAt: string;
  subjectId?: string | null;
  customerKey?: string | null; // opaque, never PII
  amountMru?: number | null;
};

export type AnalyticsIssue =
  | "invalid_business_id"
  | "invalid_kind"
  | "invalid_timestamp"
  | "missing_subject"
  | "pii_not_allowed"
  | "invalid_amount";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const kinds = new Set<AnalyticsEventKind>([
  "listing_view",
  "product_click",
  "order_created",
  "order_completed",
  "repeat_customer",
]);

export function validateAnalyticsEvent(event: AnalyticsEvent): AnalyticsIssue[] {
  const issues: AnalyticsIssue[] = [];
  if (!event.businessId || !UUID_RE.test(event.businessId)) issues.push("invalid_business_id");
  if (!kinds.has(event.kind)) issues.push("invalid_kind");
  if (!Number.isFinite(Date.parse(event.occurredAt))) issues.push("invalid_timestamp");
  if (
    (event.kind === "product_click" || event.kind === "order_created" || event.kind === "order_completed") &&
    !event.subjectId
  ) {
    issues.push("missing_subject");
  }
  if (event.customerKey && /@|\+\d{6,}|\s/.test(event.customerKey)) {
    issues.push("pii_not_allowed");
  }
  if (
    event.amountMru != null &&
    (!Number.isFinite(event.amountMru) || event.amountMru < 0)
  ) {
    issues.push("invalid_amount");
  }
  return [...new Set(issues)];
}

/** Deduplicate by kind+business+subject+day+customerKey for retries. */
export function analyticsDedupeKey(event: AnalyticsEvent): string {
  const day = event.occurredAt.slice(0, 10);
  return [event.kind, event.businessId, event.subjectId ?? "-", day, event.customerKey ?? "-"].join(
    "|",
  );
}

export function dedupeAnalyticsEvents(events: readonly AnalyticsEvent[]): AnalyticsEvent[] {
  const seen = new Set<string>();
  const out: AnalyticsEvent[] = [];
  for (const event of events) {
    const key = analyticsDedupeKey(event);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(event);
  }
  return out;
}

export type MetricTier = {
  free: readonly string[];
  advanced: readonly string[]; // require feature flag; no billing in this batch
};

export const MERCHANT_METRIC_TIERS: MetricTier = {
  free: ["operationCount", "completedCount", "pendingCount", "totalValueMru"],
  advanced: ["conversionRate", "repeatCustomerRate", "listingViews", "productClicks"],
};

export function isAdvancedMetricEnabled(
  metric: string,
  flags: { advancedAnalytics?: boolean } = {},
): boolean {
  if ((MERCHANT_METRIC_TIERS.free as readonly string[]).includes(metric)) return true;
  if ((MERCHANT_METRIC_TIERS.advanced as readonly string[]).includes(metric)) {
    return Boolean(flags.advancedAnalytics);
  }
  return false;
}

export function summarizeAnalyticsEvents(events: readonly AnalyticsEvent[]) {
  const unique = dedupeAnalyticsEvents(events);
  const counts: Record<AnalyticsEventKind, number> = {
    listing_view: 0,
    product_click: 0,
    order_created: 0,
    order_completed: 0,
    repeat_customer: 0,
  };
  for (const e of unique) counts[e.kind] += 1;
  const conversionRate =
    counts.order_created > 0 ? counts.order_completed / counts.order_created : 0;
  return { counts, conversionRate, eventCount: unique.length };
}

/**
 * Batch 5 — Sponsored placement campaign validation (#33).
 * No charging or activation until a real payment path is approved.
 */

export type CampaignPlacement = "home_hero" | "discover_row" | "category_top" | "search_boost";

export type SponsoredCampaignInput = {
  businessId: string;
  listingId: string;
  placement: CampaignPlacement;
  title: string;
  budgetMru: number;
  startsAt: string;
  endsAt: string;
  creativeUrl?: string | null;
};

export type CampaignStatus = "draft" | "pending_approval" | "approved" | "rejected" | "running" | "ended";

export type CampaignIssue =
  | "invalid_business_id"
  | "invalid_listing_id"
  | "invalid_placement"
  | "title_required"
  | "title_too_long"
  | "invalid_budget"
  | "invalid_schedule"
  | "schedule_inverted"
  | "creative_required";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const placements = new Set<CampaignPlacement>([
  "home_hero",
  "discover_row",
  "category_top",
  "search_boost",
]);

export function validateSponsoredCampaign(input: SponsoredCampaignInput): CampaignIssue[] {
  const issues: CampaignIssue[] = [];
  if (!input.businessId || !UUID_RE.test(input.businessId)) issues.push("invalid_business_id");
  if (!input.listingId || !UUID_RE.test(input.listingId)) issues.push("invalid_listing_id");
  if (!placements.has(input.placement)) issues.push("invalid_placement");
  const title = input.title.trim();
  if (!title) issues.push("title_required");
  else if (title.length > 80) issues.push("title_too_long");
  if (!Number.isFinite(input.budgetMru) || input.budgetMru < 100 || input.budgetMru > 1_000_000) {
    issues.push("invalid_budget");
  }
  const start = Date.parse(input.startsAt);
  const end = Date.parse(input.endsAt);
  if (!Number.isFinite(start) || !Number.isFinite(end)) issues.push("invalid_schedule");
  else if (end <= start) issues.push("schedule_inverted");
  if (input.placement === "home_hero" && !input.creativeUrl?.trim()) {
    issues.push("creative_required");
  }
  return [...new Set(issues)];
}

const campaignTransitions: Record<CampaignStatus, readonly CampaignStatus[]> = {
  draft: ["pending_approval"],
  pending_approval: ["approved", "rejected"],
  approved: ["running", "ended"],
  rejected: ["draft"],
  running: ["ended"],
  ended: [],
};

export function canTransitionCampaign(current: CampaignStatus, next: CampaignStatus): boolean {
  return campaignTransitions[current].includes(next);
}

/** Paid activation is forbidden until settlement exists. */
export function canActivateCampaign(status: CampaignStatus, paymentSettled: boolean): boolean {
  return status === "approved" && paymentSettled;
}

export function sponsoredLabelRequired(isSponsored: boolean): string | null {
  return isSponsored ? "مموّل" : null;
}

export type ImpressionClickEvent = {
  campaignId: string;
  viewerKey: string;
  kind: "impression" | "click";
  occurredAt: string;
};

export function metricDedupeKey(event: ImpressionClickEvent): string {
  return [event.campaignId, event.kind, event.viewerKey, event.occurredAt.slice(0, 13)].join("|");
}

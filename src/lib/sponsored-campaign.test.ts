import { describe, expect, it } from "vitest";
import {
  canActivateCampaign,
  canTransitionCampaign,
  sponsoredLabelRequired,
  validateSponsoredCampaign,
} from "./sponsored-campaign";

const biz = "11111111-1111-4111-8111-111111111111";
const listing = "22222222-2222-4222-8222-222222222222";

describe("sponsored campaigns", () => {
  it("validates a scheduled discover campaign", () => {
    expect(
      validateSponsoredCampaign({
        businessId: biz,
        listingId: listing,
        placement: "discover_row",
        title: "عرض رمضان",
        budgetMru: 500,
        startsAt: "2027-01-01T00:00:00Z",
        endsAt: "2027-01-15T00:00:00Z",
      }),
    ).toEqual([]);
  });

  it("requires creative for home hero and blocks unpaid activation", () => {
    expect(
      validateSponsoredCampaign({
        businessId: biz,
        listingId: listing,
        placement: "home_hero",
        title: "بانر",
        budgetMru: 500,
        startsAt: "2027-01-01T00:00:00Z",
        endsAt: "2027-01-02T00:00:00Z",
      }),
    ).toContain("creative_required");
    expect(canActivateCampaign("approved", false)).toBe(false);
    expect(canActivateCampaign("approved", true)).toBe(true);
    expect(canTransitionCampaign("pending_approval", "approved")).toBe(true);
    expect(sponsoredLabelRequired(true)).toBe("مموّل");
  });
});

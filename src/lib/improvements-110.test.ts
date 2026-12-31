import { describe, expect, it } from "vitest";
import {
  assertImprovementsCatalogComplete,
  IMPROVEMENTS_110,
  improvementsByDomain,
} from "./improvements-110-catalog";
import {
  assertSingleStoreCart,
  normalizeProductSlug,
  productPublishChecklist,
  sanitizeSearchQuery,
  validateCartLineQty,
  validateProductPrice,
  validateRecipientPhone,
} from "./improvements/catalog-cart-search";
import {
  averageRating,
  canReviewOrder,
  deliveryFeeTier,
  rangesOverlap,
  validateRating,
  validateRentalRange,
} from "./improvements/reviews-rentals-delivery";
import {
  canStaffPerform,
  haversineKm,
  isKnownMauritaniaCity,
  moderationPriority,
  validateSeoTitle,
} from "./improvements/staff-content-geo-mod";
import {
  evaluateFlag,
  formatMru,
  mapOpsError,
  onboardingCompletion,
  passwordStrength,
  safeDeepLink,
  validatePwaManifest,
} from "./improvements/exports-flags-ops";

describe("110 improvements catalog", () => {
  it("has exactly 110 unique ids and keys", () => {
    const summary = assertImprovementsCatalogComplete();
    expect(summary).toEqual({ count: 110, uniqueKeys: 110, uniqueIds: 110, ok: true });
    expect(IMPROVEMENTS_110[0]?.id).toBe(1);
    expect(IMPROVEMENTS_110[109]?.id).toBe(110);
  });

  it("groups by domain without empties", () => {
    expect(improvementsByDomain("catalog").length).toBe(10);
    expect(improvementsByDomain("ops").length).toBeGreaterThanOrEqual(10);
  });
});

describe("catalog cart search helpers", () => {
  it("normalizes slug and validates commerce basics", () => {
    expect(normalizeProductSlug("  أرز ذهبي!! ")).toMatch(/[\w\p{L}-]/u);
    expect(validateProductPrice(100, 80)).toContain("compare_at_invalid");
    expect(validateCartLineQty(0)).toContain("qty_min");
    expect(assertSingleStoreCart(["a", "b"])).toContain("multi_store_not_allowed");
    expect(validateRecipientPhone("22123456")).toEqual([]);
    expect(sanitizeSearchQuery("<b>أرز</b>")).toBe("bأرز/b");
    expect(
      productPublishChecklist({ title: "x", priceMru: 1, imageCount: 0 }),
    ).toContain("image");
  });
});

describe("reviews rentals delivery", () => {
  it("enforces review and rental rules", () => {
    expect(validateRating(6)).toContain("rating_out_of_bounds");
    expect(canReviewOrder("pending", false)).toContain("order_not_complete");
    expect(averageRating([5, 4, 5])).toBeCloseTo(4.666, 2);
    expect(validateRentalRange("2027-01-01", "2027-01-03")).toEqual([]);
    expect(rangesOverlap("2027-01-01", "2027-01-05", "2027-01-04", "2027-01-06")).toBe(true);
    expect(deliveryFeeTier(5)).toBe(100);
  });
});

describe("staff content geo mod", () => {
  it("applies role matrix and geo checks", () => {
    expect(canStaffPerform("readonly", "edit")).toBe(false);
    expect(canStaffPerform("manager", "publish")).toBe(true);
    expect(validateSeoTitle("قصير")).toContain("seo_title_short");
    expect(isKnownMauritaniaCity("نواكشوط")).toBe(true);
    expect(haversineKm(18.07, -15.96, 18.1, -15.9)).toBeGreaterThan(0);
    expect(moderationPriority(90)).toBe("high");
  });
});

describe("exports flags ops", () => {
  it("covers flags onboarding security ops", () => {
    expect(evaluateFlag({ enabled: true, percentage: 0 }, "user-1")).toBe(false);
    expect(onboardingCompletion(["profile", "business"])).toBe(0.4);
    expect(passwordStrength("Aa1!aaaa")).not.toBe("weak");
    expect(formatMru(1500)).toContain("أوقية");
    expect(safeDeepLink("/orders/1", ["/orders"])).toBe("/orders/1");
    expect(safeDeepLink("https://evil.com", ["/orders"])).toBeNull();
    expect(validatePwaManifest({ name: "TIMINIT", short_name: "TIM", start_url: "/" })).toEqual(
      [],
    );
    expect(mapOpsError("SEAT_TAKEN")).toContain("المقعد");
  });
});

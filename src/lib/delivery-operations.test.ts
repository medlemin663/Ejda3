import { describe, expect, it } from "vitest";
import {
  canTransitionDeliveryStatus,
  getAllowedDeliveryTransitions,
  matchDeliveryPartner,
  scoreDeliveryPartner,
  sellerNetFromRecordedCommission,
  type DeliveryPartnerCandidate,
} from "./delivery-operations";

const partner = (overrides: Partial<DeliveryPartnerCandidate> = {}): DeliveryPartnerCandidate => ({
  id: "general",
  rating: 4.5,
  ratingCount: 20,
  slaHours: 24,
  basePriceMru: 300,
  maxWeightKg: 50,
  coverageWilayas: ["Nouakchott"],
  coverageCommunes: ["Tevragh Zeina"],
  active: true,
  ...overrides,
});

describe("delivery state machine", () => {
  it("allows only sequential transitions", () => {
    expect(canTransitionDeliveryStatus("pending", "assigned")).toBe(true);
    expect(canTransitionDeliveryStatus("assigned", "picked_up")).toBe(true);
    expect(canTransitionDeliveryStatus("picked_up", "in_transit")).toBe(true);
    expect(canTransitionDeliveryStatus("in_transit", "out_for_delivery")).toBe(true);
    expect(canTransitionDeliveryStatus("out_for_delivery", "delivered", true)).toBe(true);
  });

  it("requires verified proof and prevents reopening terminal states", () => {
    expect(canTransitionDeliveryStatus("out_for_delivery", "delivered")).toBe(false);
    expect(canTransitionDeliveryStatus("delivered", "failed", true)).toBe(false);
    expect(canTransitionDeliveryStatus("returned", "assigned", true)).toBe(false);
    expect(getAllowedDeliveryTransitions("failed")).toEqual(["returned"]);
  });
});

describe("delivery partner matching", () => {
  it("filters inactive, non-covering and overweight partners", () => {
    const match = matchDeliveryPartner(
      [
        partner(),
        partner({ id: "inactive", active: false }),
        partner({ id: "wrong-area", coverageWilayas: ["Adrar"] }),
        partner({ id: "too-small", maxWeightKg: 2 }),
      ],
      { wilaya: "Nouakchott", commune: "Tevragh Zeina", weightKg: 10 },
    );
    expect(match?.id).toBe("general");
  });

  it("returns null when no active partner covers the destination", () => {
    expect(
      matchDeliveryPartner([partner({ active: false })], {
        wilaya: "Nouadhibou",
        commune: "Centre",
      }),
    ).toBeNull();
  });

  it("selects the highest weighted score deterministically", () => {
    const slower = partner({ id: "slower", rating: 3.5, slaHours: 72, basePriceMru: 500 });
    const faster = partner({ id: "faster", rating: 4.8, slaHours: 12, basePriceMru: 350 });
    expect(scoreDeliveryPartner(faster)).toBeGreaterThan(scoreDeliveryPartner(slower));
    expect(
      matchDeliveryPartner([slower, faster], {
        wilaya: "Nouakchott",
        commune: "Tevragh Zeina",
      })?.id,
    ).toBe("faster");
  });
});

describe("seller settlement preview math", () => {
  it("uses only recorded commission components and never goes negative", () => {
    expect(
      sellerNetFromRecordedCommission({
        eligibleAmountMru: 10000,
        platformAmountMru: 500,
        customerReferralAmountMru: 100,
        merchantReferralAmountMru: 100,
      }),
    ).toBe(9300);
  });

  it("rejects invalid or over-allocated ledger values", () => {
    expect(() =>
      sellerNetFromRecordedCommission({
        eligibleAmountMru: 100,
        platformAmountMru: 101,
        customerReferralAmountMru: 0,
        merchantReferralAmountMru: 0,
      }),
    ).toThrow(RangeError);
  });
});

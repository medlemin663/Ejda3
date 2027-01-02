import { describe, expect, it } from "vitest";
import {
  estimateShipmentFee,
  validateShipmentInput,
  validateShipmentRequestDetails,
  canTransitionShipmentStatus,
  getAllowedShipmentStatusTransitions,
  shipmentStatusLabels,
  normalizePublicShipmentTrackingEvents,
  type ShipmentEstimateInput,
  type ShipmentRateCard,
} from "./transport-shipping";

const input: ShipmentEstimateInput = {
  origin: "نواكشوط",
  destination: "أطار",
  packageType: "parcel",
  actualWeightKg: 2,
  dimensionsCm: { length: 30, width: 20, height: 10 },
};

const rateCard: ShipmentRateCard = {
  origin: "نواكشوط",
  destination: "أطار",
  packageType: "parcel",
  baseFeeMru: 100,
  perKgMru: 25,
  minimumFeeMru: 120,
  maximumWeightKg: 20,
  volumetricDivisorCm3PerKg: 5000,
  isActive: true,
  validUntil: null,
};

describe("shipment request validation", () => {
  it("requires distinct origin and destination", () => {
    expect(validateShipmentInput({ ...input, origin: "" })).toContain("origin_required");
    expect(validateShipmentInput({ ...input, destination: "نواكشوط" })).toContain("same_city");
  });

  it("rejects invalid weight and dimensions", () => {
    expect(validateShipmentInput({ ...input, actualWeightKg: 0 })).toContain("invalid_weight");
    expect(
      validateShipmentInput({
        ...input,
        dimensionsCm: { length: -1, width: 10, height: 10 },
      }),
    ).toContain("invalid_dimensions");
  });
});

describe("shipment tariff estimate", () => {
  it("uses the greater of actual and volumetric weight", () => {
    const estimate = estimateShipmentFee(
      { ...input, actualWeightKg: 1 },
      [rateCard],
      new Date("2026-12-30T12:00:00Z"),
    );

    expect(estimate?.chargeableWeightKg).toBe(1.2);
    expect(estimate?.estimatedFeeMru).toBe(130);
  });

  it("does not invent a price when no matching active tariff exists", () => {
    expect(estimateShipmentFee(input, [])).toBeNull();
    expect(estimateShipmentFee(input, [{ ...rateCard, isActive: false }])).toBeNull();
  });

  it("does not use expired or malformed tariffs or exceed the tariff weight limit", () => {
    expect(
      estimateShipmentFee(
        input,
        [{ ...rateCard, validUntil: "2026-01-01T00:00:00Z" }],
        new Date("2026-12-30T12:00:00Z"),
      ),
    ).toBeNull();
    expect(estimateShipmentFee(input, [{ ...rateCard, validUntil: "not-a-date" }])).toBeNull();
    expect(estimateShipmentFee({ ...input, actualWeightKg: 25 }, [rateCard])).toBeNull();
  });

  it("applies the minimum fee and rounds to two decimal places", () => {
    const estimateInput = { ...input, actualWeightKg: 0.1, dimensionsCm: null };
    const estimateRateCards = [{ ...rateCard, baseFeeMru: 1, perKgMru: 1 }];
    const estimate = estimateShipmentFee(estimateInput, estimateRateCards);
    expect(estimate?.estimatedFeeMru).toBe(120);
  });
});

describe("shipment request details", () => {
  const details = {
    senderName: "مرسل تجريبي",
    senderPhone: "+222 12345678",
    recipientName: "مستلم تجريبي",
    recipientPhone: "12345678",
    originLandmark: "قرب السوق",
    destinationLandmark: "بجانب المستشفى",
    contentsDescription: "ملابس",
    pickupMode: "office" as const,
    deliveryMode: "door" as const,
    serviceLevel: "standard" as const,
  };

  it("accepts valid sender, recipient, landmark and handoff details", () => {
    expect(validateShipmentRequestDetails(details)).toEqual([]);
  });

  it("requires recipient contacts and both address landmarks", () => {
    expect(
      validateShipmentRequestDetails({
        ...details,
        recipientName: " ",
        recipientPhone: "invalid",
        originLandmark: "",
        destinationLandmark: " ",
      }),
    ).toEqual([
      "recipient_name_required",
      "recipient_phone_invalid",
      "origin_landmark_required",
      "destination_landmark_required",
    ]);
  });

  it("rejects unknown handoff or service levels", () => {
    expect(
      validateShipmentRequestDetails({
        ...details,
        pickupMode: "unknown" as "office",
        deliveryMode: "unknown" as "door",
        serviceLevel: "express" as "standard",
      }),
    ).toEqual(["invalid_pickup_mode", "invalid_delivery_mode", "invalid_service_level"]);
  });
});

describe("parcel shipment lifecycle", () => {
  it("allows the expected carrier handoff and delivery path", () => {
    expect(canTransitionShipmentStatus("awaiting_carrier", "accepted")).toBe(true);
    expect(canTransitionShipmentStatus("accepted", "picked_up")).toBe(true);
    expect(canTransitionShipmentStatus("picked_up", "in_transit")).toBe(true);
    expect(canTransitionShipmentStatus("in_transit", "at_destination")).toBe(true);
    expect(canTransitionShipmentStatus("at_destination", "out_for_delivery")).toBe(true);
    expect(canTransitionShipmentStatus("at_destination", "delivered")).toBe(false);
    expect(canTransitionShipmentStatus("out_for_delivery", "delivered")).toBe(false);
  });

  it("prevents cancellation after carrier pickup and prevents skipped stages", () => {
    expect(canTransitionShipmentStatus("awaiting_quote", "cancelled")).toBe(true);
    expect(canTransitionShipmentStatus("awaiting_carrier", "cancelled")).toBe(true);
    expect(canTransitionShipmentStatus("picked_up", "cancelled")).toBe(false);
    expect(canTransitionShipmentStatus("awaiting_quote", "in_transit")).toBe(false);
    expect(canTransitionShipmentStatus("in_transit", "delivered")).toBe(false);
  });

  it("supports retry, return and exception handling without reopening terminal states", () => {
    expect(canTransitionShipmentStatus("delivery_failed", "out_for_delivery")).toBe(true);
    expect(canTransitionShipmentStatus("delivery_failed", "returned")).toBe(true);
    expect(canTransitionShipmentStatus("damaged", "disputed")).toBe(true);
    expect(canTransitionShipmentStatus("lost", "disputed")).toBe(true);
    expect(getAllowedShipmentStatusTransitions("delivered")).toEqual([]);
    expect(getAllowedShipmentStatusTransitions("cancelled")).toEqual([]);
    expect(Object.keys(shipmentStatusLabels)).toHaveLength(14);
  });
});


describe("public shipment tracking timeline", () => {
  it("keeps only known statuses and valid timestamps in chronological order", () => {
    expect(
      normalizePublicShipmentTrackingEvents([
        { status: "in_transit", created_at: "2027-01-02T12:00:00Z" },
        { status: "picked_up", created_at: "2027-01-02T10:00:00Z" },
        { status: "unknown", created_at: "2027-01-02T11:00:00Z" },
        { status: "delivered", created_at: "invalid-date" },
        null,
      ]),
    ).toEqual([
      { status: "picked_up", created_at: "2027-01-02T10:00:00Z" },
      { status: "in_transit", created_at: "2027-01-02T12:00:00Z" },
    ]);
  });

  it("returns an empty list for malformed payloads", () => {
    expect(normalizePublicShipmentTrackingEvents(null)).toEqual([]);
    expect(normalizePublicShipmentTrackingEvents({ events: [] })).toEqual([]);
  });
});

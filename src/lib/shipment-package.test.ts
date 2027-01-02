import { describe, expect, it } from "vitest";
import { estimateShipmentWeight, validateShipmentPackage } from "./shipment-package";

const parcel = { lengthCm: 50, widthCm: 40, heightCm: 30, actualWeightKg: 8 };

describe("shipment package weight contract", () => {
  it("accepts positive finite dimensions and actual weight", () => {
    expect(validateShipmentPackage(parcel)).toEqual([]);
  });

  it("rejects zero, negative, non-finite values and invalid divisor", () => {
    expect(
      validateShipmentPackage(
        {
          lengthCm: 0,
          widthCm: -2,
          heightCm: Number.NaN,
          actualWeightKg: Number.POSITIVE_INFINITY,
        },
        0,
      ),
    ).toEqual([
      "invalid_length",
      "invalid_width",
      "invalid_height",
      "invalid_actual_weight",
      "invalid_volumetric_divisor",
    ]);
  });

  it("uses actual weight when it exceeds volumetric weight", () => {
    expect(estimateShipmentWeight({ ...parcel, actualWeightKg: 18 })).toEqual({
      volumeCm3: 60000,
      volumetricWeightKg: 12,
      actualWeightKg: 18,
      billableWeightKg: 18,
    });
  });

  it("uses volumetric weight when it exceeds actual weight", () => {
    expect(estimateShipmentWeight(parcel)).toEqual({
      volumeCm3: 60000,
      volumetricWeightKg: 12,
      actualWeightKg: 8,
      billableWeightKg: 12,
    });
  });

  it("supports a carrier-provided divisor without embedding a tariff", () => {
    expect(estimateShipmentWeight(parcel, 6000).billableWeightKg).toBe(10);
  });

  it("rejects arithmetic overflow in the dimensional weight calculation", () => {
    expect(
      validateShipmentPackage({
        lengthCm: Number.MAX_VALUE,
        widthCm: 2,
        heightCm: 2,
        actualWeightKg: 1,
      }),
    ).toEqual(["invalid_calculated_weight"]);
  });

  it("throws a stable validation error instead of returning an invalid estimate", () => {
    expect(() => estimateShipmentWeight({ ...parcel, heightCm: 0 })).toThrow(
      "invalid_shipment_package:invalid_height",
    );
  });
});

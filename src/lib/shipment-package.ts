export type ShipmentPackage = {
  lengthCm: number;
  widthCm: number;
  heightCm: number;
  actualWeightKg: number;
};

export type ShipmentPackageIssue =
  | "invalid_length"
  | "invalid_width"
  | "invalid_height"
  | "invalid_actual_weight"
  | "invalid_volumetric_divisor"
  | "invalid_calculated_weight";

export type ShipmentWeightEstimate = {
  volumeCm3: number;
  volumetricWeightKg: number;
  actualWeightKg: number;
  billableWeightKg: number;
};

/**
 * Validates a parcel and calculates its dimensional/billable weight.
 * This is a logistics estimate only: it does not calculate a price or reserve capacity.
 * The divisor is carrier-specific; 5000 is a common configurable starting value,
 * not a TIMINIT tariff or a universal carrier rule.
 */
export function validateShipmentPackage(
  parcel: ShipmentPackage,
  volumetricDivisor = 5000,
): ShipmentPackageIssue[] {
  const issues: ShipmentPackageIssue[] = [];
  if (!Number.isFinite(parcel.lengthCm) || parcel.lengthCm <= 0) {
    issues.push("invalid_length");
  }
  if (!Number.isFinite(parcel.widthCm) || parcel.widthCm <= 0) {
    issues.push("invalid_width");
  }
  if (!Number.isFinite(parcel.heightCm) || parcel.heightCm <= 0) {
    issues.push("invalid_height");
  }
  if (!Number.isFinite(parcel.actualWeightKg) || parcel.actualWeightKg <= 0) {
    issues.push("invalid_actual_weight");
  }
  if (!Number.isFinite(volumetricDivisor) || volumetricDivisor <= 0) {
    issues.push("invalid_volumetric_divisor");
  }
  const dimensionsValid =
    Number.isFinite(parcel.lengthCm) &&
    parcel.lengthCm > 0 &&
    Number.isFinite(parcel.widthCm) &&
    parcel.widthCm > 0 &&
    Number.isFinite(parcel.heightCm) &&
    parcel.heightCm > 0;
  if (
    dimensionsValid &&
    Number.isFinite(volumetricDivisor) &&
    volumetricDivisor > 0 &&
    !Number.isFinite((parcel.lengthCm * parcel.widthCm * parcel.heightCm) / volumetricDivisor)
  ) {
    issues.push("invalid_calculated_weight");
  }
  return issues;
}

export function estimateShipmentWeight(
  parcel: ShipmentPackage,
  volumetricDivisor = 5000,
): ShipmentWeightEstimate {
  const issues = validateShipmentPackage(parcel, volumetricDivisor);
  if (issues.length > 0) {
    throw new Error(`invalid_shipment_package:${issues.join(",")}`);
  }
  const volumeCm3 = parcel.lengthCm * parcel.widthCm * parcel.heightCm;
  const volumetricWeightKg = volumeCm3 / volumetricDivisor;
  return {
    volumeCm3,
    volumetricWeightKg,
    actualWeightKg: parcel.actualWeightKg,
    billableWeightKg: Math.max(parcel.actualWeightKg, volumetricWeightKg),
  };
}

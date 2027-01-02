export const shipmentPackageTypes = ["envelope", "parcel", "goods"] as const;

export type ShipmentPackageType = (typeof shipmentPackageTypes)[number];

export type ShipmentDimensionsCm = {
  length: number;
  width: number;
  height: number;
};

export type ShipmentRateCard = {
  origin: string;
  destination: string;
  packageType: ShipmentPackageType;
  baseFeeMru: number;
  perKgMru: number;
  minimumFeeMru: number;
  maximumWeightKg: number;
  volumetricDivisorCm3PerKg: number | null;
  isActive: boolean;
  validUntil: string | null;
};

export type ShipmentEstimateInput = {
  origin: string;
  destination: string;
  packageType: ShipmentPackageType;
  actualWeightKg: number;
  dimensionsCm?: ShipmentDimensionsCm | null;
};

export type ShipmentEstimate = {
  chargeableWeightKg: number;
  estimatedFeeMru: number;
  rateCard: ShipmentRateCard;
};

export type ShipmentInputIssue =
  | "origin_required"
  | "destination_required"
  | "same_city"
  | "invalid_package_type"
  | "invalid_weight"
  | "invalid_dimensions";

export function validateShipmentInput(input: ShipmentEstimateInput): ShipmentInputIssue[] {
  const issues: ShipmentInputIssue[] = [];
  const origin = input.origin.trim();
  const destination = input.destination.trim();

  if (!origin) issues.push("origin_required");
  if (!destination) issues.push("destination_required");
  if (
    origin &&
    destination &&
    origin.localeCompare(destination, undefined, { sensitivity: "base" }) === 0
  ) {
    issues.push("same_city");
  }
  if (!shipmentPackageTypes.includes(input.packageType)) {
    issues.push("invalid_package_type");
  }
  if (
    !Number.isFinite(input.actualWeightKg) ||
    input.actualWeightKg <= 0 ||
    input.actualWeightKg > 10000
  ) {
    issues.push("invalid_weight");
  }

  if (input.dimensionsCm) {
    const values = [input.dimensionsCm.length, input.dimensionsCm.width, input.dimensionsCm.height];
    if (values.some((value) => !Number.isFinite(value) || value <= 0 || value > 2000)) {
      issues.push("invalid_dimensions");
    }
  }

  return issues;
}

export function estimateShipmentFee(
  input: ShipmentEstimateInput,
  rateCards: readonly ShipmentRateCard[],
  now: Date = new Date(),
): ShipmentEstimate | null {
  if (validateShipmentInput(input).length > 0) return null;

  const origin = input.origin.trim().toLocaleLowerCase();
  const destination = input.destination.trim().toLocaleLowerCase();

  const rateCard = rateCards.find((card) => {
    if (!card.isActive) return false;
    if (
      card.origin.trim().toLocaleLowerCase() !== origin ||
      card.destination.trim().toLocaleLowerCase() !== destination ||
      card.packageType !== input.packageType
    ) {
      return false;
    }
    if (card.validUntil) {
      const validUntilTime = new Date(card.validUntil).getTime();
      if (!Number.isFinite(validUntilTime) || validUntilTime < now.getTime()) return false;
    }
    return (
      Number.isFinite(card.baseFeeMru) &&
      card.baseFeeMru >= 0 &&
      Number.isFinite(card.perKgMru) &&
      card.perKgMru >= 0 &&
      Number.isFinite(card.minimumFeeMru) &&
      card.minimumFeeMru >= 0 &&
      Number.isFinite(card.maximumWeightKg) &&
      card.maximumWeightKg > 0 &&
      (card.volumetricDivisorCm3PerKg === null ||
        (Number.isFinite(card.volumetricDivisorCm3PerKg) && card.volumetricDivisorCm3PerKg > 0))
    );
  });

  if (!rateCard || input.actualWeightKg > rateCard.maximumWeightKg) return null;

  const volumeCm3 = input.dimensionsCm
    ? input.dimensionsCm.length * input.dimensionsCm.width * input.dimensionsCm.height
    : 0;
  const volumetricWeightKg =
    rateCard.volumetricDivisorCm3PerKg && volumeCm3 > 0
      ? volumeCm3 / rateCard.volumetricDivisorCm3PerKg
      : 0;
  const chargeableWeightKg = Math.max(input.actualWeightKg, volumetricWeightKg);
  const rawFee = rateCard.baseFeeMru + rateCard.perKgMru * chargeableWeightKg;
  const estimatedFeeMru = Math.round(Math.max(rateCard.minimumFeeMru, rawFee) * 100) / 100;

  return { chargeableWeightKg, estimatedFeeMru, rateCard };
}

export type ShipmentHandoffMode = "door" | "office";
export type ShipmentServiceLevel = "standard" | "urgent";

export type ShipmentRequestDetails = {
  senderName: string;
  senderPhone: string;
  recipientName: string;
  recipientPhone: string;
  originLandmark: string;
  destinationLandmark: string;
  contentsDescription: string;
  pickupMode: ShipmentHandoffMode;
  deliveryMode: ShipmentHandoffMode;
  serviceLevel: ShipmentServiceLevel;
};

export type ShipmentRequestIssue =
  | "sender_name_required"
  | "sender_phone_invalid"
  | "recipient_name_required"
  | "recipient_phone_invalid"
  | "origin_landmark_required"
  | "destination_landmark_required"
  | "contents_description_required"
  | "invalid_pickup_mode"
  | "invalid_delivery_mode"
  | "invalid_service_level";

function isValidContactPhone(value: string): boolean {
  const compact = value.replace(/[\s()-]/g, "");
  return /^\+?[0-9]{7,20}$/.test(compact);
}

/** Validates shipment form details; persistence and authorization remain server-side. */
export function validateShipmentRequestDetails(
  details: ShipmentRequestDetails,
): ShipmentRequestIssue[] {
  const issues: ShipmentRequestIssue[] = [];
  if (!details.senderName.trim()) issues.push("sender_name_required");
  if (!isValidContactPhone(details.senderPhone)) issues.push("sender_phone_invalid");
  if (!details.recipientName.trim()) issues.push("recipient_name_required");
  if (!isValidContactPhone(details.recipientPhone)) issues.push("recipient_phone_invalid");
  if (!details.originLandmark.trim()) issues.push("origin_landmark_required");
  if (!details.destinationLandmark.trim()) issues.push("destination_landmark_required");
  if (!details.contentsDescription.trim()) issues.push("contents_description_required");
  if (!["door", "office"].includes(details.pickupMode)) issues.push("invalid_pickup_mode");
  if (!["door", "office"].includes(details.deliveryMode)) issues.push("invalid_delivery_mode");
  if (!["standard", "urgent"].includes(details.serviceLevel)) issues.push("invalid_service_level");
  return issues;
}

export const shipmentStatusLabels = {
  awaiting_quote: "بانتظار التسعير",
  awaiting_carrier: "بانتظار الناقل",
  accepted: "قبلها الناقل",
  picked_up: "استُلمت",
  in_transit: "في الطريق",
  at_destination: "وصلت إلى المدينة",
  out_for_delivery: "خرجت للتسليم",
  delivered: "تم التسليم",
  delivery_failed: "تعذر التسليم",
  cancelled: "ملغاة",
  returned: "أُعيدت إلى المرسل",
  lost: "مفقودة",
  damaged: "متضررة",
  disputed: "قيد النزاع",
} as const;

export type ShipmentStatus = keyof typeof shipmentStatusLabels;

const allowedShipmentTransitions: Record<ShipmentStatus, readonly ShipmentStatus[]> = {
  awaiting_quote: ["cancelled"],
  awaiting_carrier: ["accepted", "cancelled"],
  accepted: ["picked_up"],
  picked_up: ["in_transit", "damaged", "lost", "disputed"],
  in_transit: ["at_destination", "damaged", "lost", "disputed"],
  at_destination: ["out_for_delivery", "returned", "disputed"],
  out_for_delivery: ["delivery_failed", "disputed"],
  delivery_failed: ["out_for_delivery", "returned", "disputed"],
  delivered: [],
  cancelled: [],
  returned: [],
  lost: ["disputed"],
  damaged: ["disputed", "returned"],
  disputed: ["returned"],
};

/** Client-side domain guard; the database RPC remains the authorization boundary. */
export function canTransitionShipmentStatus(
  current: ShipmentStatus,
  next: ShipmentStatus,
): boolean {
  return allowedShipmentTransitions[current].includes(next);
}

export function getAllowedShipmentStatusTransitions(
  current: ShipmentStatus,
): readonly ShipmentStatus[] {
  return allowedShipmentTransitions[current];
}


export type ShipmentPublicTrackingEvent = {
  status: ShipmentStatus;
  created_at: string;
};

/** Accept only the minimal public status/timestamp shape returned by the tracking RPC. */
export function normalizePublicShipmentTrackingEvents(
  value: unknown,
): ShipmentPublicTrackingEvent[] {
  if (!Array.isArray(value)) return [];
  return value
    .flatMap((item): ShipmentPublicTrackingEvent[] => {
      if (!item || typeof item !== "object") return [];
      const row = item as Record<string, unknown>;
      const status = row["status"];
      const createdAt = row["created_at"];
      if (
        typeof status !== "string" ||
        !Object.prototype.hasOwnProperty.call(shipmentStatusLabels, status) ||
        typeof createdAt !== "string" ||
        !Number.isFinite(new Date(createdAt).getTime())
      ) {
        return [];
      }
      return [{ status: status as ShipmentStatus, created_at: createdAt }];
    })
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
}

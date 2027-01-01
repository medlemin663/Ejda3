export const deliveryStatuses = [
  "pending",
  "assigned",
  "picked_up",
  "in_transit",
  "out_for_delivery",
  "delivered",
  "failed",
  "returned",
] as const;

export type DeliveryStatus = (typeof deliveryStatuses)[number];

const transitions: Record<DeliveryStatus, readonly DeliveryStatus[]> = {
  pending: ["assigned", "failed"],
  assigned: ["picked_up", "failed"],
  picked_up: ["in_transit", "failed"],
  in_transit: ["out_for_delivery", "failed"],
  out_for_delivery: ["delivered", "failed"],
  delivered: [],
  failed: ["returned"],
  returned: [],
};

export function canTransitionDeliveryStatus(
  current: DeliveryStatus,
  next: DeliveryStatus,
  hasVerifiedProof = false,
): boolean {
  if (next === "delivered" && !hasVerifiedProof) return false;
  return transitions[current].includes(next);
}

export function getAllowedDeliveryTransitions(current: DeliveryStatus): readonly DeliveryStatus[] {
  return transitions[current];
}

export type DeliveryPartnerCandidate = {
  id: string;
  rating: number;
  ratingCount: number;
  slaHours: number;
  basePriceMru: number;
  maxWeightKg: number | null;
  coverageWilayas: readonly string[];
  coverageCommunes: readonly string[];
  active: boolean;
};

export type DeliveryMatchInput = {
  wilaya: string;
  commune: string;
  weightKg?: number | null;
};

function normalized(value: string): string {
  return value.trim().toLocaleLowerCase("ar");
}

export function scoreDeliveryPartner(candidate: DeliveryPartnerCandidate): number {
  const rating = Math.max(0, Math.min(5, candidate.rating)) / 5;
  const sla = 1 / Math.max(1, candidate.slaHours);
  const price = 1 / Math.max(1, candidate.basePriceMru);
  return rating * 0.6 + sla * 24 * 0.25 + price * 100 * 0.15;
}

export function matchDeliveryPartner(
  candidates: readonly DeliveryPartnerCandidate[],
  input: DeliveryMatchInput,
): DeliveryPartnerCandidate | null {
  const wilaya = normalized(input.wilaya);
  const commune = normalized(input.commune);

  return (
    candidates
      .filter((candidate) => candidate.active)
      .filter(
        (candidate) =>
          candidate.maxWeightKg === null ||
          input.weightKg === null ||
          input.weightKg === undefined ||
          input.weightKg <= candidate.maxWeightKg,
      )
      .filter((candidate) =>
        candidate.coverageWilayas.some((value) => normalized(value) === wilaya),
      )
      .filter(
        (candidate) =>
          candidate.coverageCommunes.length === 0 ||
          candidate.coverageCommunes.some((value) => normalized(value) === commune),
      )
      .sort(
        (a, b) =>
          scoreDeliveryPartner(b) - scoreDeliveryPartner(a) ||
          b.ratingCount - a.ratingCount ||
          a.id.localeCompare(b.id),
      )[0] ?? null
  );
}

export function sellerNetFromRecordedCommission(input: {
  eligibleAmountMru: number;
  platformAmountMru: number;
  customerReferralAmountMru: number;
  merchantReferralAmountMru: number;
}): number {
  const values = Object.values(input);
  if (values.some((value) => !Number.isFinite(value) || value < 0)) {
    throw new RangeError("Commission values must be finite non-negative MRU amounts");
  }

  const net =
    Math.round(
      (input.eligibleAmountMru -
        input.platformAmountMru -
        input.customerReferralAmountMru -
        input.merchantReferralAmountMru) *
        100,
    ) / 100;

  if (net < 0) throw new RangeError("Recorded commission exceeds eligible amount");
  return net;
}

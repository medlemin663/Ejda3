export const commissionByCategory = {
  ecommerce: 0.04,
  food: 0.04,
  restaurants: 0.07,
  transport_local: 0.07,
  transport_intercity: 0.04,
  logistics: 0.04,
  realestate_sale: 0.01,
  realestate_rent: 0.04,
  vehicles: 0.02,
  home_services: 0.06,
  health: 0.04,
  education: 0.04,
  finance: 0.01,
  events: 0.04,
  other: 0.05,
} as const;

export const geoFactor = {
  nouakchott: 1,
  nouadhibou: 1,
  wilaya_capital: 0.8,
  moughataa: 0.7,
  remote: 0.6,
} as const;

export type PricingCategory = keyof typeof commissionByCategory;
export type CommuneTier = keyof typeof geoFactor;

export type PricingInput = {
  categoryKey: string;
  communeTier: string;
  amount: number;
};

export type PricingBreakdown = {
  amount: number;
  commission: number;
  vat: number;
  sellerNet: number;
  platformNet: number;
  commissionRate: number;
  geoFactor: number;
  vatRate: number;
};

export const PRICING_VAT_RATE = 0.16;
const MAX_AMOUNT_MRU = 1_000_000_000;

/**
 * Calculates a deterministic M2 estimate in MRU.
 *
 * Rates are the initial product configuration supplied for M2. They are not
 * evidence of tax/legal approval and must not be activated for live charging
 * until Finance/Legal validates the applicable VAT treatment and rate schedule.
 */
export function computeBreakdown(input: PricingInput): PricingBreakdown {
  if (!Number.isFinite(input.amount) || input.amount < 0 || input.amount > MAX_AMOUNT_MRU) {
    throw new RangeError("amount must be a finite MRU value between 0 and 1,000,000,000");
  }

  const amountCents = Math.round(input.amount * 100);
  if (!Number.isSafeInteger(amountCents)) {
    throw new RangeError("amount exceeds the safe MRU precision range");
  }

  const category = input.categoryKey as PricingCategory;
  const tier = input.communeTier as CommuneTier;
  const commissionRate = commissionByCategory[category] ?? commissionByCategory.other;
  const factor = geoFactor[tier] ?? 1;

  const commissionCents = Math.round(amountCents * commissionRate * factor);
  const vatCents = Math.round(commissionCents * PRICING_VAT_RATE);
  const sellerNetCents = amountCents - commissionCents - vatCents;

  if (sellerNetCents < 0) {
    throw new RangeError("pricing breakdown cannot produce a negative seller net");
  }

  return {
    amount: amountCents / 100,
    commission: commissionCents / 100,
    vat: vatCents / 100,
    sellerNet: sellerNetCents / 100,
    platformNet: commissionCents / 100,
    commissionRate,
    geoFactor: factor,
    vatRate: PRICING_VAT_RATE,
  };
}

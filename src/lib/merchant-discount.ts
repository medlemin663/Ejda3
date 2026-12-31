export type MerchantDiscountRule = {
  kind: "percentage" | "fixed";
  value: number;
  minimumSubtotalMru?: number;
  maximumDiscountMru?: number;
  startsAt?: string;
  endsAt?: string;
  active?: boolean;
};

export type MerchantDiscountResult =
  | { eligible: true; subtotalMru: number; discountMru: number; totalMru: number }
  | { eligible: false; reason: "invalid_rule" | "inactive" | "not_started" | "expired" | "below_minimum" };

const validMoney = (value: number): boolean =>
  Number.isFinite(value) && value >= 0 && Number.isSafeInteger(Math.round(value * 100));

const cents = (value: number): number => Math.round(value * 100);

export function calculateMerchantDiscount(
  subtotalMru: number,
  rule: MerchantDiscountRule,
  now: Date = new Date(),
): MerchantDiscountResult {
  if (
    !validMoney(subtotalMru) ||
    !Number.isFinite(rule.value) ||
    rule.value <= 0 ||
    (rule.kind === "percentage" && rule.value > 100) ||
    (rule.kind !== "percentage" && rule.kind !== "fixed") ||
    (rule.minimumSubtotalMru !== undefined &&
      (!validMoney(rule.minimumSubtotalMru) || rule.minimumSubtotalMru < 0)) ||
    (rule.maximumDiscountMru !== undefined &&
      (!validMoney(rule.maximumDiscountMru) || rule.maximumDiscountMru <= 0)) ||
    (rule.startsAt !== undefined && !Number.isFinite(Date.parse(rule.startsAt))) ||
    (rule.endsAt !== undefined && !Number.isFinite(Date.parse(rule.endsAt))) ||
    (rule.startsAt !== undefined &&
      rule.endsAt !== undefined &&
      Date.parse(rule.endsAt) <= Date.parse(rule.startsAt)) ||
    !Number.isFinite(now.getTime())
  ) {
    return { eligible: false, reason: "invalid_rule" };
  }

  if (rule.active === false) return { eligible: false, reason: "inactive" };
  if (rule.startsAt && now.getTime() < Date.parse(rule.startsAt)) {
    return { eligible: false, reason: "not_started" };
  }
  if (rule.endsAt && now.getTime() >= Date.parse(rule.endsAt)) {
    return { eligible: false, reason: "expired" };
  }

  const subtotalCents = cents(subtotalMru);
  if (
    rule.minimumSubtotalMru !== undefined &&
    subtotalCents < cents(rule.minimumSubtotalMru)
  ) {
    return { eligible: false, reason: "below_minimum" };
  }

  const rawDiscountCents =
    rule.kind === "percentage"
      ? Math.round((subtotalCents * rule.value) / 100)
      : cents(rule.value);
  const cappedDiscountCents =
    rule.maximumDiscountMru === undefined
      ? rawDiscountCents
      : Math.min(rawDiscountCents, cents(rule.maximumDiscountMru));
  const discountCents = Math.min(subtotalCents, cappedDiscountCents);

  return {
    eligible: true,
    subtotalMru: subtotalCents / 100,
    discountMru: discountCents / 100,
    totalMru: (subtotalCents - discountCents) / 100,
  };
}

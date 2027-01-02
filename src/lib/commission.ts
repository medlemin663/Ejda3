export type CommissionSplit = {
  eligible: number;
  platform: number;
  customerReferral: number;
  merchantReferral: number;
  total: number;
};

/**
 * The platform's base commission is 5% of eligible collected value.
 * Each independently qualified referral adds a 1% reward on top of that
 * base commission. Therefore total commission is 5%, 6%, or 7%.
 *
 * This calculation is only a split preview. It does not authorize earning,
 * posting, or paying a commission; those actions must remain transaction-
 * verified and idempotent in the server/database layer.
 */
export function calculateCommission(
  eligibleCollected: number,
  hasCustomerReferral: boolean,
  hasMerchantReferral: boolean,
): CommissionSplit {
  if (
    !Number.isFinite(eligibleCollected) ||
    eligibleCollected <= 0 ||
    eligibleCollected > Number.MAX_SAFE_INTEGER / 100
  ) {
    throw new Error("Eligible collected amount must be a positive safe monetary amount");
  }
  if (typeof hasCustomerReferral !== "boolean" || typeof hasMerchantReferral !== "boolean") {
    throw new Error("Referral eligibility flags must be boolean");
  }

  const roundMoney = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;
  const eligible = roundMoney(eligibleCollected);
  if (eligible <= 0) throw new Error("Eligible collected amount must be greater than zero");

  const platform = roundMoney(eligible * 0.05);
  const customerReferral = hasCustomerReferral ? roundMoney(eligible * 0.01) : 0;
  const merchantReferral = hasMerchantReferral ? roundMoney(eligible * 0.01) : 0;

  return {
    eligible,
    platform,
    customerReferral,
    merchantReferral,
    total: roundMoney(platform + customerReferral + merchantReferral),
  };
}

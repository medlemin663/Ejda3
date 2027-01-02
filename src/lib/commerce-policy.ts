/**
 * Pure commerce-domain policies shared by checkout and operation workflows.
 *
 * Monetary values in this module are integer minor units (MRU centimes), never
 * floating-point MRU. Persistence, authorization and locking remain server-side.
 */

export type CartLine = { productId: string; quantity: number };
export type PricedCartLine = CartLine & { unitPriceMinor: number };
export type DiscountPolicy = {
  active: boolean;
  startsAt?: number;
  endsAt?: number;
  minimumSubtotalMinor?: number;
  maximumDiscountMinor?: number;
  percentage: number;
  maxRedemptions?: number;
  redemptionCount?: number;
  maxPerCustomer?: number;
  customerRedemptionCount?: number;
};
export type OrderTotals = {
  subtotalMinor: number;
  discountMinor: number;
  totalMinor: number;
};
export type PaymentStatus = "unpaid" | "partially_paid" | "paid";
export type OperationStatus =
  | "created"
  | "pending"
  | "confirmed"
  | "paid"
  | "in_progress"
  | "completed"
  | "cancelled"
  | "refunded"
  | "disputed";

const MAX_CART_LINES = 50;
const MAX_QUANTITY = 999;
const BUSINESS_TRANSITIONS: Record<OperationStatus, readonly OperationStatus[]> = {
  created: ["pending", "cancelled"],
  pending: ["confirmed", "cancelled"],
  confirmed: ["paid", "in_progress", "completed", "cancelled"],
  paid: ["in_progress", "completed"],
  in_progress: ["completed"],
  completed: ["refunded", "disputed"],
  cancelled: [],
  refunded: [],
  disputed: ["refunded"],
};

function assertNonNegativeInteger(value: number, field: string): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new Error(`${field} must be a non-negative safe integer`);
  }
}

/** 1. Convert an MRU decimal amount to exact integer minor units. */
export function toMinorUnits(amount: number): number {
  if (!Number.isFinite(amount) || amount < 0) {
    throw new Error("Amount must be a finite non-negative number");
  }
  const scaled = amount * 100;
  if (Math.abs(scaled - Math.round(scaled)) > 1e-7) {
    throw new Error("Amount cannot have more than two decimal places");
  }
  const minor = Math.round(scaled);
  assertNonNegativeInteger(minor, "Amount");
  return minor;
}

/** 2. Convert exact integer minor units to a display/storage decimal. */
export function fromMinorUnits(minor: number): number {
  assertNonNegativeInteger(minor, "Minor amount");
  return minor / 100;
}

/** 3. Calculate a line total without floating-point currency arithmetic. */
export function calculateLineTotal(unitPriceMinor: number, quantity: number): number {
  assertNonNegativeInteger(unitPriceMinor, "Unit price");
  if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY) {
    throw new Error(`Quantity must be between 1 and ${MAX_QUANTITY}`);
  }
  const total = unitPriceMinor * quantity;
  if (!Number.isSafeInteger(total)) throw new Error("Line total exceeds safe monetary range");
  return total;
}

/** 4. Merge duplicate product rows while preserving first-seen order. */
export function mergeCartLines(lines: readonly CartLine[]): CartLine[] {
  const merged = new Map<string, number>();
  for (const line of lines) {
    if (!line.productId.trim()) throw new Error("Product ID is required");
    if (!Number.isSafeInteger(line.quantity) || line.quantity < 1) {
      throw new Error("Cart quantity must be a positive integer");
    }
    const next = (merged.get(line.productId) ?? 0) + line.quantity;
    if (next > MAX_QUANTITY) throw new Error("Merged product quantity exceeds limit");
    merged.set(line.productId, next);
  }
  return [...merged].map(([productId, quantity]) => ({ productId, quantity }));
}

/** 5. Validate cart size and reject an empty checkout. */
export function validateCart(lines: readonly CartLine[]): void {
  if (lines.length === 0) throw new Error("Cart cannot be empty");
  if (lines.length > MAX_CART_LINES) {
    throw new Error("Cart exceeds the maximum line count");
  }
  const normalized = mergeCartLines(lines);
  if (normalized.length > MAX_CART_LINES) {
    throw new Error("Cart exceeds the maximum unique products");
  }
}

/** 6. Validate a promotion's date, redemption and customer eligibility. */
export function validateDiscountPolicy(
  policy: DiscountPolicy,
  subtotalMinor: number,
  now: number,
): void {
  assertNonNegativeInteger(subtotalMinor, "Subtotal");
  if (!policy.active) throw new Error("Promotion is inactive");
  if (policy.startsAt !== undefined && now < policy.startsAt) {
    throw new Error("Promotion has not started");
  }
  if (policy.endsAt !== undefined && now >= policy.endsAt) {
    throw new Error("Promotion has expired");
  }
  if (policy.minimumSubtotalMinor !== undefined && subtotalMinor < policy.minimumSubtotalMinor) {
    throw new Error("Order does not meet the promotion minimum");
  }
  if (
    policy.maxRedemptions !== undefined &&
    (policy.redemptionCount ?? 0) >= policy.maxRedemptions
  ) {
    throw new Error("Promotion redemption limit reached");
  }
  if (
    policy.maxPerCustomer !== undefined &&
    (policy.customerRedemptionCount ?? 0) >= policy.maxPerCustomer
  ) {
    throw new Error("Customer promotion limit reached");
  }
  if (!Number.isFinite(policy.percentage) || policy.percentage < 0 || policy.percentage > 100) {
    throw new Error("Promotion percentage must be between 0 and 100");
  }
}

/** 7. Calculate a percentage discount with a hard monetary cap. */
export function calculateDiscount(
  subtotalMinor: number,
  percentage: number,
  maximumDiscountMinor = Number.MAX_SAFE_INTEGER,
): number {
  assertNonNegativeInteger(subtotalMinor, "Subtotal");
  assertNonNegativeInteger(maximumDiscountMinor, "Maximum discount");
  if (!Number.isFinite(percentage) || percentage < 0 || percentage > 100) {
    throw new Error("Discount percentage must be between 0 and 100");
  }
  return Math.min(
    subtotalMinor,
    maximumDiscountMinor,
    Math.round((subtotalMinor * percentage) / 100),
  );
}

/** 8. Calculate immutable order totals; discount can never make an order negative. */
export function calculateOrderTotals(
  lines: readonly PricedCartLine[],
  discountMinor = 0,
): OrderTotals {
  if (lines.length === 0) throw new Error("Order requires at least one line");
  const subtotalMinor = lines.reduce(
    (sum, line) => sum + calculateLineTotal(line.unitPriceMinor, line.quantity),
    0,
  );
  if (!Number.isSafeInteger(subtotalMinor)) throw new Error("Order subtotal exceeds safe range");
  assertNonNegativeInteger(discountMinor, "Discount");
  if (discountMinor > subtotalMinor) throw new Error("Discount cannot exceed subtotal");
  return { subtotalMinor, discountMinor, totalMinor: subtotalMinor - discountMinor };
}

/** 9. Check whether a requested quantity can be fulfilled from current stock. */
export function hasInventory(available: number, requested: number): boolean {
  assertNonNegativeInteger(available, "Available inventory");
  if (!Number.isSafeInteger(requested) || requested < 1) {
    throw new Error("Requested quantity must be a positive integer");
  }
  return available >= requested;
}

/** 10. Produce a reservation plan without mutating inventory. */
export function planInventoryReservation(
  available: number,
  requested: number,
): { before: number; reserved: number; after: number } {
  if (!hasInventory(available, requested)) throw new Error("Insufficient inventory");
  return { before: available, reserved: requested, after: available - requested };
}

/** 11. Release inventory only once for an active reservation. */
export function planInventoryRelease(
  currentStock: number,
  reservedQuantity: number,
  reservationState: "reserved" | "released" | "consumed",
): { stockAfter: number; released: boolean } {
  assertNonNegativeInteger(currentStock, "Current stock");
  if (!Number.isSafeInteger(reservedQuantity) || reservedQuantity < 1) {
    throw new Error("Reserved quantity must be positive");
  }
  if (reservationState !== "reserved") return { stockAfter: currentStock, released: false };
  const stockAfter = currentStock + reservedQuantity;
  if (!Number.isSafeInteger(stockAfter)) throw new Error("Inventory exceeds safe range");
  return { stockAfter, released: true };
}

/** 12. Calculate the amount still due from confirmed collections. */
export function calculateOutstanding(totalMinor: number, collectedMinor: number): number {
  assertNonNegativeInteger(totalMinor, "Order total");
  assertNonNegativeInteger(collectedMinor, "Collected amount");
  if (collectedMinor > totalMinor) throw new Error("Collected amount exceeds order total");
  return totalMinor - collectedMinor;
}

/** 13. Validate a new collection against the outstanding amount. */
export function validatePaymentCollection(
  totalMinor: number,
  collectedMinor: number,
  newCollectionMinor: number,
): number {
  if (!Number.isSafeInteger(newCollectionMinor) || newCollectionMinor < 1) {
    throw new Error("Collection must be a positive amount");
  }
  const outstanding = calculateOutstanding(totalMinor, collectedMinor);
  if (newCollectionMinor > outstanding) throw new Error("Collection exceeds outstanding balance");
  return outstanding - newCollectionMinor;
}

/** 14. Derive payment state from confirmed collections only. */
export function derivePaymentStatus(totalMinor: number, collectedMinor: number): PaymentStatus {
  if (totalMinor <= 0) throw new Error("Order total must be positive");
  const outstanding = calculateOutstanding(totalMinor, collectedMinor);
  if (outstanding === totalMinor) return "unpaid";
  return outstanding === 0 ? "paid" : "partially_paid";
}

/** 15. Calculate the remaining refundable balance, never the original order total. */
export function calculateRefundableAmount(
  collectedMinor: number,
  alreadyRefundedMinor: number,
): number {
  assertNonNegativeInteger(collectedMinor, "Collected amount");
  assertNonNegativeInteger(alreadyRefundedMinor, "Already refunded amount");
  if (alreadyRefundedMinor > collectedMinor) {
    throw new Error("Refunded amount exceeds confirmed collections");
  }
  return collectedMinor - alreadyRefundedMinor;
}

/** 16. Validate a full or partial refund against the remaining refundable balance. */
export function validateRefund(
  collectedMinor: number,
  alreadyRefundedMinor: number,
  requestedRefundMinor: number,
): number {
  if (!Number.isSafeInteger(requestedRefundMinor) || requestedRefundMinor < 1) {
    throw new Error("Refund must be a positive amount");
  }
  const refundable = calculateRefundableAmount(collectedMinor, alreadyRefundedMinor);
  if (requestedRefundMinor > refundable) throw new Error("Refund exceeds refundable balance");
  return refundable - requestedRefundMinor;
}

/** 17. Return the only allowed business transitions for the current operation state. */
export function getBusinessOperationTransitions(
  current: OperationStatus,
): readonly OperationStatus[] {
  return BUSINESS_TRANSITIONS[current];
}

/** 18. Authorize a requested lifecycle transition by actor and current state. */
export function canTransitionOperation(
  current: OperationStatus,
  next: OperationStatus,
  actor: "customer" | "business",
): boolean {
  if (actor === "customer") {
    return (current === "pending" || current === "confirmed") && next === "cancelled";
  }
  return BUSINESS_TRANSITIONS[current].includes(next);
}

/** 19. Referral rewards are eligible only for paid activity and a non-self referrer. */
export function isReferralRewardEligible(
  paymentConfirmed: boolean,
  beneficiaryId: string,
  referrerId: string | null | undefined,
): boolean {
  return (
    paymentConfirmed &&
    beneficiaryId.trim().length > 0 &&
    Boolean(referrerId?.trim()) &&
    referrerId !== beneficiaryId
  );
}

/** 20. Build a deterministic idempotency fingerprint for the same business intent. */
export function createIdempotencyFingerprint(
  input: Record<string, string | number | boolean | null>,
): string {
  const entries = Object.entries(input).sort(([left], [right]) => left.localeCompare(right));
  for (const [key, value] of entries) {
    if (!key.trim() || (typeof value === "number" && !Number.isFinite(value))) {
      throw new Error("Idempotency payload contains an invalid field");
    }
  }
  return JSON.stringify(entries);
}

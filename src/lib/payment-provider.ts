export type PaymentWebhookPayload = {
  provider: string;
  providerRef: string;
  merchantReference: string;
  status: "pending" | "completed" | "failed" | "cancelled";
  amount: number;
  currency: "MRU";
  deliveryId: string;
};

export type CheckoutInput = {
  orderId: string;
  amount: number;
  currency: "MRU";
  idempotencyKey: string;
};

export type CheckoutSession = {
  checkoutUrl: string;
  providerRef: string;
  expiresAt: string;
};

/**
 * Server-only provider boundary. Implementations must never accept a client
 * supplied amount as authoritative; the caller obtains it from the locked
 * order/operation row before creating checkout.
 */
export interface PaymentProvider {
  readonly name: "fake" | "moosyl";
  createCheckout(input: CheckoutInput): Promise<CheckoutSession>;
  verifyWebhook(
    rawBody: Uint8Array,
    signature: string | null,
    timestamp: string | null,
  ): Promise<PaymentWebhookPayload | null>;
}

/** Rejects timestamps outside the allowed replay window. */
export function isWebhookTimestampFresh(
  timestamp: string | null,
  nowSeconds = Math.floor(Date.now() / 1000),
  toleranceSeconds = 300,
): boolean {
  if (!timestamp || !/^[0-9]{1,12}$/.test(timestamp)) return false;
  const value = Number(timestamp);
  return Number.isSafeInteger(value) && Math.abs(nowSeconds - value) <= toleranceSeconds;
}

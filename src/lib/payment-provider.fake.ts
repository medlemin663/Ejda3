import {
  isWebhookTimestampFresh,
  type CheckoutInput,
  type CheckoutSession,
  type PaymentProvider,
  type PaymentWebhookPayload,
} from "./payment-provider";

/**
 * Deterministic provider for CI/unit tests only. It has no network capability
 * and is intentionally not selected by runtime environment configuration.
 */
export class FakePaymentProvider implements PaymentProvider {
  readonly name = "fake" as const;

  async createCheckout(input: CheckoutInput): Promise<CheckoutSession> {
    if (!input.orderId || !Number.isFinite(input.amount) || input.amount <= 0) {
      throw new Error("Invalid fake checkout input");
    }
    return {
      checkoutUrl: `https://fake.test/checkout/${encodeURIComponent(input.orderId)}`,
      providerRef: `fake_${input.idempotencyKey}`,
      expiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
    };
  }

  async verifyWebhook(
    rawBody: Uint8Array,
    signature: string | null,
    timestamp: string | null,
  ): Promise<PaymentWebhookPayload | null> {
    // Enforce the same five-minute replay window expected of real providers.
    if (!isWebhookTimestampFresh(timestamp)) return null;
    if (!signature?.startsWith("sha256=")) return null;
    const secret = process.env["TIMINIT_FAKE_WEBHOOK_SECRET"];
    if (!secret) return null;
    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"],
    );
    const hex = signature.slice(7);
    if (!/^[0-9a-f]{64}$/i.test(hex)) return null;
    const matchedBytes = hex.match(/.{2}/g);
    if (!matchedBytes) return null;
    const bytes = new Uint8Array(matchedBytes.map((part) => Number.parseInt(part, 16)));
    const signatureBuffer = new ArrayBuffer(bytes.byteLength);
    new Uint8Array(signatureBuffer).set(bytes);
    const bodyBuffer = new ArrayBuffer(rawBody.byteLength);
    new Uint8Array(bodyBuffer).set(rawBody);
    if (!(await crypto.subtle.verify("HMAC", key, signatureBuffer, bodyBuffer))) return null;

    let parsed: unknown;
    try {
      parsed = JSON.parse(new TextDecoder().decode(rawBody));
    } catch {
      return null;
    }
    if (!parsed || typeof parsed !== "object") return null;
    const event = parsed as Record<string, unknown>;
    if (
      event["provider"] !== "fake" ||
      typeof event["providerRef"] !== "string" ||
      typeof event["merchantReference"] !== "string" ||
      !["pending", "completed", "failed", "cancelled"].includes(String(event["status"])) ||
      typeof event["amount"] !== "number" ||
      !Number.isFinite(event["amount"]) ||
      event["amount"] <= 0 ||
      event["currency"] !== "MRU" ||
      typeof event["deliveryId"] !== "string"
    ) {
      return null;
    }

    return event as PaymentWebhookPayload;
  }
}

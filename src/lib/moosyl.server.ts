const MOOSYL_API_BASE_URL = "https://api.moosyl.com";
const MOOSYL_CHECKOUT_HOST = "payments.moosyl.com";

export type MoosylCheckoutInput = {
  /** Decrypted merchant-specific Sandbox secret; pass only from server code. */
  secretKey: string;
  transactionId: string;
  amountMru: number;
  successUrl: string;
  cancelUrl: string;
  expiresInMinutes?: number;
};

export type MoosylCheckoutSession = {
  id: string;
  paymentRequestId: string;
  checkoutUrl: string;
  expiresAt: string;
};

/**
 * Creates a Moosyl hosted checkout using a Sandbox key only.
 * This helper deliberately refuses production credentials/configuration.
 * Keep it in a server-only module; never pass the secret key to a browser.
 */
export async function createMoosylSandboxCheckoutSession(
  input: MoosylCheckoutInput,
  options: { fetchImpl?: typeof fetch; env?: Record<string, string | undefined> } = {},
): Promise<MoosylCheckoutSession> {
  const env = options.env ?? process.env;
  if (env["MOOSYL_ENVIRONMENT"] !== "sandbox") {
    throw new Error("Moosyl production payments are disabled for TIMINIT");
  }

  const secretKey = input.secretKey;
  if (!secretKey || secretKey.length < 8) {
    throw new Error("A valid merchant Sandbox key is required");
  }

  if (
    !Number.isSafeInteger(input.amountMru) ||
    input.amountMru <= 0 ||
    input.amountMru > 100_000_000
  ) {
    throw new Error("Invalid payment amount");
  }
  if (!/^[A-Za-z0-9_-]{8,120}$/.test(input.transactionId)) {
    throw new Error("Invalid payment transaction reference");
  }

  const successUrl = new URL(input.successUrl);
  const cancelUrl = new URL(input.cancelUrl);
  if (successUrl.protocol !== "https:" || cancelUrl.protocol !== "https:") {
    throw new Error("Moosyl return URLs must use HTTPS");
  }

  const expiresInMinutes = input.expiresInMinutes ?? 30;
  if (!Number.isInteger(expiresInMinutes) || expiresInMinutes < 5 || expiresInMinutes > 1440) {
    throw new Error("Invalid checkout expiry");
  }

  const fetchImpl = options.fetchImpl ?? fetch;
  const response = await fetchImpl(`${MOOSYL_API_BASE_URL}/checkout-session`, {
    method: "POST",
    headers: {
      Authorization: secretKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      transactionId: input.transactionId,
      amount: input.amountMru,
      successUrl: successUrl.toString(),
      cancelUrl: cancelUrl.toString(),
      expiresInMinutes,
    }),
  });

  if (!response.ok) {
    // Do not include the provider body: it may contain internal identifiers.
    throw new Error(`Moosyl sandbox checkout failed with HTTP ${response.status}`);
  }

  const payload = (await response.json()) as {
    data?: { id?: string; paymentRequestId?: string; expiresAt?: string };
    checkoutUrl?: string;
  };
  const checkoutUrl = payload.checkoutUrl;
  if (
    !payload.data?.id ||
    !payload.data.paymentRequestId ||
    !payload.data.expiresAt ||
    !checkoutUrl
  ) {
    throw new Error("Moosyl returned an incomplete checkout session");
  }

  const parsedCheckoutUrl = new URL(checkoutUrl);
  if (
    parsedCheckoutUrl.protocol !== "https:" ||
    parsedCheckoutUrl.hostname !== MOOSYL_CHECKOUT_HOST
  ) {
    throw new Error("Moosyl returned an untrusted checkout URL");
  }

  return {
    id: payload.data.id,
    paymentRequestId: payload.data.paymentRequestId,
    checkoutUrl: parsedCheckoutUrl.toString(),
    expiresAt: payload.data.expiresAt,
  };
}

/**
 * Verifies the HMAC-SHA256 signature over the exact raw webhook bytes.
 * Use the merchant-specific webhook secret from Moosyl Platform Connect.
 */
export async function verifyMoosylWebhookSignature(
  rawBody: Uint8Array,
  signatureHeader: string | null | undefined,
  webhookSecret: string,
): Promise<boolean> {
  if (!signatureHeader || !webhookSecret || !signatureHeader.startsWith("sha256=")) {
    return false;
  }

  const hex = signatureHeader.slice("sha256=".length);
  if (!/^[0-9a-f]{64}$/i.test(hex)) return false;

  const signatureBytes = hex.match(/.{2}/g);
  if (!signatureBytes) return false;
  const signature = new Uint8Array(
    signatureBytes.map((byte) => Number.parseInt(byte, 16)),
  );
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(webhookSecret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  );

  const signatureBuffer = new ArrayBuffer(signature.byteLength);
  new Uint8Array(signatureBuffer).set(signature);
  const bodyBuffer = new ArrayBuffer(rawBody.byteLength);
  new Uint8Array(bodyBuffer).set(rawBody);

  return crypto.subtle.verify("HMAC", key, signatureBuffer, bodyBuffer);
}

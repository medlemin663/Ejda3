import { afterEach, describe, expect, it, vi } from "vitest";
import { FakePaymentProvider } from "./payment-provider.fake";
import { isWebhookTimestampFresh } from "./payment-provider";

const secret = "ci-only-webhook-secret";

async function sign(body: Uint8Array): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const bodyBuffer = new ArrayBuffer(body.byteLength);
  new Uint8Array(bodyBuffer).set(body);
  const digest = new Uint8Array(await crypto.subtle.sign("HMAC", key, bodyBuffer));
  return `sha256=${Array.from(digest, (v) => v.toString(16).padStart(2, "0")).join("")}`;
}

describe("M2 payment provider contract", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("creates a deterministic fake checkout without network access", async () => {
    const provider = new FakePaymentProvider();
    const result = await provider.createCheckout({
      orderId: "order-123",
      amount: 10000,
      currency: "MRU",
      idempotencyKey: "ci-order-123",
    });
    expect(result.checkoutUrl).toBe("https://fake.test/checkout/order-123");
    expect(result.providerRef).toBe("fake_ci-order-123");
    expect(result.expiresAt).toBeTruthy();
  });

  it("verifies a correctly signed fake webhook within the replay window", async () => {
    vi.stubEnv("TIMINIT_FAKE_WEBHOOK_SECRET", secret);
    const body = new TextEncoder().encode(
      JSON.stringify({
        provider: "fake",
        providerRef: "fake_ci-order-123",
        merchantReference: "order-123",
        status: "completed",
        amount: 10000,
        currency: "MRU",
        deliveryId: "delivery-123",
      }),
    );
    const provider = new FakePaymentProvider();
    await expect(
      provider.verifyWebhook(body, await sign(body), String(Math.floor(Date.now() / 1000))),
    ).resolves.toMatchObject({ providerRef: "fake_ci-order-123", status: "completed" });
  });

  it("rejects expired timestamps even when the body signature is valid", async () => {
    vi.stubEnv("TIMINIT_FAKE_WEBHOOK_SECRET", secret);
    const body = new TextEncoder().encode(
      JSON.stringify({
        provider: "fake",
        providerRef: "fake_ci-order-123",
        merchantReference: "order-123",
        status: "completed",
        amount: 10000,
        currency: "MRU",
        deliveryId: "delivery-123",
      }),
    );
    const provider = new FakePaymentProvider();
    await expect(provider.verifyWebhook(body, await sign(body), "1")).resolves.toBeNull();
  });

  it("rejects a bad signature and malformed payload", async () => {
    vi.stubEnv("TIMINIT_FAKE_WEBHOOK_SECRET", secret);
    const provider = new FakePaymentProvider();
    const body = new TextEncoder().encode("{}");
    await expect(
      provider.verifyWebhook(
        body,
        `sha256=${"0".repeat(64)}`,
        String(Math.floor(Date.now() / 1000)),
      ),
    ).resolves.toBeNull();
    await expect(
      provider.verifyWebhook(body, null, String(Math.floor(Date.now() / 1000))),
    ).resolves.toBeNull();
  });

  it("checks webhook timestamp syntax and replay tolerance", () => {
    expect(isWebhookTimestampFresh("1000", 1000)).toBe(true);
    expect(isWebhookTimestampFresh("700", 1000, 300)).toBe(true);
    expect(isWebhookTimestampFresh("699", 1000, 300)).toBe(false);
    expect(isWebhookTimestampFresh("not-a-time", 1000)).toBe(false);
    expect(isWebhookTimestampFresh(null, 1000)).toBe(false);
  });
});

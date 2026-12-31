import { describe, expect, it, vi } from "vitest";
import { createMoosylSandboxCheckoutSession, verifyMoosylWebhookSignature } from "./moosyl.server";

describe("Moosyl sandbox payment adapter", () => {
  it("refuses production mode before making a network request", async () => {
    const fetchImpl = vi.fn<typeof fetch>();
    await expect(
      createMoosylSandboxCheckoutSession(
        {
          secretKey: "sandbox-secret",
          transactionId: "tm-order-123456",
          amountMru: 2500,
          successUrl: "https://timinitt.ink/account",
          cancelUrl: "https://timinitt.ink/market",
        },
        { env: { MOOSYL_ENVIRONMENT: "production" }, fetchImpl },
      ),
    ).rejects.toThrow("production payments are disabled");
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("creates a hosted checkout only with a sandbox key and validates the provider URL", async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          data: {
            id: "session-123",
            paymentRequestId: "request-123",
            expiresAt: "2026-12-31T23:59:00.000Z",
          },
          checkoutUrl: "https://payments.moosyl.com/checkout/session-123",
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );

    const session = await createMoosylSandboxCheckoutSession(
      {
        secretKey: "sandbox-secret",
        transactionId: "tm-order-123456",
        amountMru: 2500,
        successUrl: "https://timinitt.ink/account",
        cancelUrl: "https://timinitt.ink/market",
      },
      { env: { MOOSYL_ENVIRONMENT: "sandbox" }, fetchImpl },
    );

    expect(session.checkoutUrl).toBe("https://payments.moosyl.com/checkout/session-123");
    expect(fetchImpl).toHaveBeenCalledOnce();
    const firstCall = fetchImpl.mock.calls.at(0);
    expect(firstCall).toBeDefined();
    const request = firstCall?.[1];
    expect(new Headers(request?.headers).get("Authorization")).toBe("sandbox-secret");
    expect(String(request?.body)).toContain('"amount":2500');
  });

  it("rejects a checkout URL outside the official Moosyl checkout host", async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          data: { id: "session-123", paymentRequestId: "request-123", expiresAt: "later" },
          checkoutUrl: "https://attacker.example/checkout",
        }),
        { status: 200 },
      ),
    );
    await expect(
      createMoosylSandboxCheckoutSession(
        {
          secretKey: "sandbox-secret",
          transactionId: "tm-order-123456",
          amountMru: 2500,
          successUrl: "https://timinitt.ink/account",
          cancelUrl: "https://timinitt.ink/market",
        },
        { env: { MOOSYL_ENVIRONMENT: "sandbox" }, fetchImpl },
      ),
    ).rejects.toThrow("untrusted checkout URL");
  });

  it("verifies HMAC-SHA256 against the exact raw webhook body", async () => {
    const secret = "test-webhook-secret";
    const body = new TextEncoder().encode(
      '{"event":"payment-created","data":{"status":"completed"}}',
    );
    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );
    const signature = new Uint8Array(await crypto.subtle.sign("HMAC", key, body));
    const hex = Array.from(signature, (byte) => byte.toString(16).padStart(2, "0")).join("");

    await expect(verifyMoosylWebhookSignature(body, `sha256=${hex}`, secret)).resolves.toBe(true);
    await expect(verifyMoosylWebhookSignature(body, `sha256=${hex}`, "wrong-secret")).resolves.toBe(
      false,
    );
    await expect(verifyMoosylWebhookSignature(body, "bad-signature", secret)).resolves.toBe(false);
  });
});

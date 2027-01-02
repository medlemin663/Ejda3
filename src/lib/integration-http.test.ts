import { afterEach, describe, expect, it, vi } from "vitest";
import { IntegrationHttpError, requestIntegrationJson } from "./integration-http";

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("requestIntegrationJson", () => {
  it("sends a stable request correlation ID and JSON accept header", async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 200 }));
    const result = await requestIntegrationJson<{ ok: boolean }>(
      "https://api.example.test/status",
      {
        fetcher,
        requestId: "req-123",
      },
    );
    const init = fetcher.mock.calls[0]?.[1];
    const headers = new Headers(init?.headers);

    expect(result.data.ok).toBe(true);
    expect(result.requestId).toBe("req-123");
    expect(headers.get("x-request-id")).toBe("req-123");
    expect(headers.get("accept")).toBe("application/json");
  });

  it("retries a transient GET response and succeeds", async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response("busy", { status: 503 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ ready: true }), { status: 200 }));
    const result = await requestIntegrationJson<{ ready: boolean }>(
      "https://api.example.test/health",
      {
        fetcher,
        retries: 1,
        retryBaseMs: 1,
      },
    );

    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(result.data.ready).toBe(true);
  });

  it("does not retry unsafe methods even when retries are configured", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response("busy", { status: 503 }));
    await expect(
      requestIntegrationJson("https://api.example.test/write", {
        method: "POST",
        body: JSON.stringify({ value: 1 }),
        fetcher,
        retries: 3,
      }),
    ).rejects.toMatchObject({ code: "http", status: 503 });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("normalizes HTTP failures without exposing provider response bodies", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ message: "private provider detail", code: "bad_gateway" }), {
        status: 502,
        headers: { "content-type": "application/json" },
      }),
    );
    try {
      await requestIntegrationJson("https://api.example.test/status", { fetcher, retries: 0 });
      throw new Error("Expected request to fail");
    } catch (error) {
      expect(error).toBeInstanceOf(IntegrationHttpError);
      expect((error as Error).message).not.toContain("private provider detail");
      expect(error).toMatchObject({ status: 502, code: "http" });
    }
  });

  it("supports a 204 response without attempting JSON parsing", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 204 }));
    const result = await requestIntegrationJson<void>("https://api.example.test/empty", {\n      fetcher,\n    });
    expect(result.status).toBe(204);
    expect(result.data).toBeUndefined();
  });

  it("rejects malformed JSON with a stable error code", async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValue(
        new Response("not-json", { status: 200, headers: { "content-type": "application/json" } }),
      );
    await expect(
      requestIntegrationJson("https://api.example.test/status", { fetcher }),
    ).rejects.toMatchObject({ code: "invalid_json", status: 200 });
  });

  it("uses the provider request ID returned by the response", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "x-request-id": "provider-456" },
      }),
    );
    const result = await requestIntegrationJson("https://api.example.test/status", {
      fetcher,
      requestId: "client-123",
    });
    expect(result.requestId).toBe("provider-456");
  });

  it("honors Retry-After when the provider asks for an immediate retry", async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response("busy", { status: 429, headers: { "retry-after": "0" } }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ ok: true }), { status: 200 }));
    const result = await requestIntegrationJson<{ ok: boolean }>(
      "https://api.example.test/limited",
      {
        fetcher,
        retries: 1,
      },
    );
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(result.data.ok).toBe(true);
  });

  it("does not retry authentication and permission failures", async () => {
    const fetcher = vi\n      .fn<typeof fetch>()\n      .mockResolvedValue(new Response("denied", { status: 401 }));
    await expect(
      requestIntegrationJson("https://api.example.test/private", { fetcher, retries: 3 }),
    ).rejects.toMatchObject({ code: "http", status: 401 });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("retries transient network failures for safe requests", async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockRejectedValueOnce(new TypeError("socket closed"))
      .mockResolvedValueOnce(new Response(JSON.stringify({ ok: true }), { status: 200 }));
    const result = await requestIntegrationJson<{ ok: boolean }>(
      "https://api.example.test/health",
      {
        fetcher,
        retries: 1,
        retryBaseMs: 1,
      },
    );
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(result.data.ok).toBe(true);
  });

  it("does not start a request when the caller has already cancelled it", async () => {
    const controller = new AbortController();
    controller.abort();
    const fetcher = vi.fn<typeof fetch>();
    await expect(
      requestIntegrationJson("https://api.example.test/health", {
        fetcher,
        signal: controller.signal,
      }),
    ).rejects.toMatchObject({ code: "aborted" });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("preserves caller headers while adding correlation metadata", async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 200 }));
    await requestIntegrationJson("https://api.example.test/health", {
      fetcher,
      headers: { Authorization: "Bearer test-token", "X-Client": "timinit-web" },
    });
    const headers = new Headers(fetcher.mock.calls[0]?.[1]?.headers);
    expect(headers.get("authorization")).toBe("Bearer test-token");
    expect(headers.get("x-client")).toBe("timinit-web");
    expect(headers.get("x-request-id")).toBeTruthy();
  });
});

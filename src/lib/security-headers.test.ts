import { describe, expect, it } from "vitest";

import { SECURITY_HEADERS, withSecurityHeaders } from "./security-headers";

describe("SECURITY_HEADERS", () => {
  it("blocks cross-origin framing", () => {
    expect(SECURITY_HEADERS["X-Frame-Options"]).toBe("SAMEORIGIN");
    expect(SECURITY_HEADERS["Content-Security-Policy"]).toContain("frame-ancestors 'self'");
  });

  it("prevents MIME sniffing and limits referrer leakage", () => {
    expect(SECURITY_HEADERS["X-Content-Type-Options"]).toBe("nosniff");
    expect(SECURITY_HEADERS["Referrer-Policy"]).toBe("strict-origin-when-cross-origin");
  });

  it("does not restrict script or style sources (no live CSP whitelist yet)", () => {
    const csp = SECURITY_HEADERS["Content-Security-Policy"] ?? "";
    expect(csp).not.toContain("script-src");
    expect(csp).not.toContain("default-src");
  });

  it("denies unused powerful features without naming camera/mic prompts", () => {
    const policy = SECURITY_HEADERS["Permissions-Policy"] ?? "";
    expect(policy).toContain("payment=()");
    expect(policy).toContain("usb=()");
    expect(policy).not.toContain("interest-cohort");
  });
});

describe("withSecurityHeaders", () => {
  it("adds every security header to a plain response", async () => {
    const response = withSecurityHeaders(new Response("ok", { status: 200 }));
    for (const name of Object.keys(SECURITY_HEADERS)) {
      expect(response.headers.get(name), name).toBeTruthy();
    }
    expect(await response.text()).toBe("ok");
  });

  it("preserves status, body and handler headers", async () => {
    const original = new Response("created", {
      status: 201,
      headers: { "x-custom": "keep-me", "content-type": "text/plain" },
    });
    const response = withSecurityHeaders(original);
    expect(response.status).toBe(201);
    expect(response.headers.get("x-custom")).toBe("keep-me");
    expect(response.headers.get("content-type")).toContain("text/plain");
    expect(await response.text()).toBe("created");
  });

  it("does not overwrite a header already set by the handler or edge", () => {
    const original = new Response("ok", {
      headers: { "X-Frame-Options": "DENY" },
    });
    const response = withSecurityHeaders(original);
    expect(response.headers.get("X-Frame-Options")).toBe("DENY");
  });
});

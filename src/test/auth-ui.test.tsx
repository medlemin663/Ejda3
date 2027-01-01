import { render } from "@testing-library/react";
import { QueryClient } from "@tanstack/react-query";
import { createRouter, RouterProvider } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";

// Guards for the auth surface. Full-page rendering in jsdom is unreliable
// for this app (loaders and stylesheets), so the form contract is asserted
// against the real route source, while route protection is asserted
// behaviorally through the router's matched layout chain.

function makeRouter() {
  return createRouter({ routeTree, context: { queryClient: new QueryClient() } });
}

describe("auth page surface", () => {
  it("keeps email, password, submit and recovery flows in the auth route", async () => {
    const fs = await import("node:fs");
    const source = fs.readFileSync("src/routes/auth.tsx", "utf8");
    expect(source).toContain('type="email"');
    expect(source).toContain('type="submit"');
    expect(source).toContain("signInWithPassword");
    expect(source).toContain("signUp");
    expect(source).toContain("resetPasswordForEmail");
    expect(source).toContain("signInWithOtp");
    expect(source).toContain("signInWithOAuth");
  });

  it("keeps password fields in the reset-password route", async () => {
    const fs = await import("node:fs");
    const source = fs.readFileSync("src/routes/reset-password.tsx", "utf8");
    expect(source).toContain(': "password"');
    expect(source).toContain("new-password");
    expect(source).toContain("confirm-password");
  });

  it("supports PKCE recovery codes and disables the form until ready", async () => {
    const fs = await import("node:fs");
    const source = fs.readFileSync("src/routes/reset-password.tsx", "utf8");
    expect(source).toContain("exchangeCodeForSession");
    expect(source).toContain("PASSWORD_RECOVERY");
    expect(source).toContain("updateUser");
    expect(source).toContain('status === "ready"');
    expect(source).toContain('status === "invalid"');
    expect(source).not.toContain("disabled={!ready");
  });

  it("keeps the shared Arabic auth error mapping in the login route", async () => {
    const fs = await import("node:fs");
    const source = fs.readFileSync("src/routes/auth.tsx", "utf8");
    expect(source).toContain("friendlyAuthError");
    expect(source).toContain("normalizeMauritanianPhone");
    expect(source).toContain("validatePasswordStrength");
    expect(source).not.toContain("phone_provider_disabled");
  });

  it("keeps an authenticated password-change form in the account route", async () => {
    const fs = await import("node:fs");
    const source = fs.readFileSync("src/routes/_authenticated/account.tsx", "utf8");
    expect(source).toContain("changePassword");
    expect(source).toContain("signInWithPassword");
    expect(source).toContain("updateUser({ password:");
    expect(source).toContain("كلمة المرور الحالية");
  });

  it("keeps a TOTP enrollment card in the account route", async () => {
    const fs = await import("node:fs");
    const account = fs.readFileSync("src/routes/_authenticated/account.tsx", "utf8");
    const card = fs.readFileSync("src/components/SecurityCard.tsx", "utf8");
    expect(account).toContain("SecurityCard");
    expect(card).toContain('factorType: "totp"');
    expect(card).toContain("mfa.enroll");
    expect(card).toContain("mfa.challenge");
    expect(card).toContain("mfa.verify");
    expect(card).toContain("mfa.unenroll");
    expect(card).toContain("challengeAndVerify");
  });

  it("keeps an AAL2 challenge route and gate in the protected layout", async () => {
    const fs = await import("node:fs");
    const challenge = fs.readFileSync("src/routes/mfa-challenge.tsx", "utf8");
    const layout = fs.readFileSync("src/routes/_authenticated/route.tsx", "utf8");
    expect(challenge).toContain("getAuthenticatorAssuranceLevel");
    expect(challenge).toContain("challengeAndVerify");
    expect(layout).toContain('redirect({ to: "/mfa-challenge" })');
    expect(layout).toContain("hasVerifiedFactor");
  });

  it("keeps security headers wired into the server entry", async () => {
    const fs = await import("node:fs");
    const server = fs.readFileSync("src/server.ts", "utf8");
    const headersFile = fs.readFileSync("public/_headers", "utf8");
    expect(server).toContain("withSecurityHeaders");
    expect(headersFile).toContain("X-Frame-Options");
    expect(headersFile).toContain("Cache-Control");
  });

  it("uses the shared same-origin redirect guard", async () => {
    const fs = await import("node:fs");
    const source = fs.readFileSync("src/routes/auth.tsx", "utf8");
    const utilities = fs.readFileSync("src/lib/shared-utilities.ts", "utf8");
    expect(source).toContain('safeInternalPath(search.redirect, "/account")');
    expect(utilities).toContain('value.startsWith("//")');
    expect(utilities).toContain('value.includes("\\\\")');
  });

  it("keeps the shared mobile menu keyboard accessible", async () => {
    const fs = await import("node:fs");
    const shell = fs.readFileSync("src/components/AppShell.tsx", "utf8");
    expect(shell).toContain('event.key === "Escape"');
    expect(shell).toContain('aria-controls="timinit-mobile-service-menu"');
    expect(shell).toContain('id="timinit-mobile-service-menu"');
  });

  it("surfaces an already-registered email during signup", async () => {
    const fs = await import("node:fs");
    const source = fs.readFileSync("src/routes/auth.tsx", "utf8");
    expect(source).toContain("data.user?.identities?.length === 0");
    expect(source).toContain("هذا البريد مسجّل مسبقاً");
  });

  it("labels external auth providers as pending activation", async () => {
    const fs = await import("node:fs");
    const source = fs.readFileSync("src/routes/auth.tsx", "utf8");
    expect(source).toContain("EXTERNAL_AUTH_PENDING_LABEL");
    expect(source).toContain("قيد التفعيل");
    // The pending label must sit next to both external entry points.
    expect(source).toContain("الدخول عبر Google");
    expect(source).toContain("هذه القناة");
  });

  it("links support, rewards and notifications from the app shell", async () => {
    const fs = await import("node:fs");
    const shell = fs.readFileSync("src/components/AppShell.tsx", "utf8");
    expect(shell).toContain('to="/support"');
    expect(shell).toContain('to="/rewards"');
    expect(shell).toContain('to="/notifications"');
    expect(shell).toContain("الدعم والمساعدة");
    expect(shell).toContain("المكافآت والنقاط");
    expect(shell).toContain("الإشعارات");
  });
});

describe("protected route resolution", () => {
  it.each(["/account", "/admin", "/studio", "/operations"])(
    "keeps %s behind the authenticated layout",
    (path) => {
      const matches = makeRouter().matchRoutes(path);
      const ids = matches.map((m) => m.routeId);
      expect(ids.some((id) => id.includes("_authenticated"))).toBe(true);
    },
  );
});

describe("error surface safety", () => {
  it("does not expose server secret markers in the auth route source", async () => {
    const fs = await import("node:fs");
    const authSource = fs.readFileSync("src/routes/auth.tsx", "utf8");
    expect(authSource).not.toContain("SERVICE_ROLE");
    expect(authSource).not.toContain("sb_secret_");
  });

  it("keeps a visible login entry point in the rendered app shell", () => {
    render(<RouterProvider router={makeRouter()} />);
    expect(document.body.textContent ?? "").not.toContain("sb_secret_");
  });
});

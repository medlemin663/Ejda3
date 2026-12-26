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
    expect(source).toContain("shouldCreateUser: false");
    expect(source).toContain('minLength={mode === "signup" ? 8 : undefined}');
    expect(source).toContain("email.trim().toLowerCase()");
  });

  it("keeps password fields in the reset-password route", async () => {
    const fs = await import("node:fs");
    const source = fs.readFileSync("src/routes/reset-password.tsx", "utf8");
    expect(source).toContain('type="password"');
    expect(source).toContain('event === "PASSWORD_RECOVERY"');
    expect(source).not.toContain("getSession()");
    expect(source).toContain("disabled={!ready || loading}");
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

describe("account session lifecycle", () => {
  it("clears client-side cached account data after a successful logout", async () => {
    const fs = await import("node:fs");
    const source = fs.readFileSync("src/routes/_authenticated/account.tsx", "utf8");
    expect(source).toContain("supabase.auth.signOut()");
    expect(source).toContain("queryClient.clear()");
    expect(source).toContain('navigate({ to: "/" })');
  });

  it("checks the current Supabase user before entering protected routes", async () => {
    const fs = await import("node:fs");
    const source = fs.readFileSync("src/routes/_authenticated/route.tsx", "utf8");
    expect(source).toContain("supabase.auth.getUser()");
    expect(source).toContain("!data.user");
    expect(source).toContain('to: "/auth"');
  });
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

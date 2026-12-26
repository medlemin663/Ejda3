import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";

// Coverage for every public page and every authenticated area.
// Loaders are not executed (same approach as app-routing.test.tsx):
// matching only proves the route exists and resolves to a real page
// instead of falling back to the root not-found route.

const PUBLIC_PATHS = [
  "/",
  "/discover",
  "/market",
  "/services",
  "/rental",
  "/transport",
  "/support",
  "/legal",
  "/download",
  "/auth",
  "/reset-password",
];

const AUTHENTICATED_PATHS = [
  "/account",
  "/admin",
  "/brokerage",
  "/moderation-support",
  "/notifications",
  "/operations",
  "/referrals",
  "/rewards",
  "/studio",
  "/security-center",
  "/queues",
];

function makeRouter() {
  return createRouter({ routeTree, context: { queryClient: new QueryClient() } });
}

describe("routing coverage — public pages", () => {
  it.each(PUBLIC_PATHS)("resolves %s to a real page", (path) => {
    const matches = makeRouter().matchRoutes(path);
    expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
    expect(matches.length).toBeGreaterThan(1);
  });
});

describe("routing coverage — authenticated areas", () => {
  it.each(AUTHENTICATED_PATHS)("resolves %s to a protected page", (path) => {
    const matches = makeRouter().matchRoutes(path);
    expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
    expect(matches.length).toBeGreaterThan(1);
  });
});

describe("routing coverage — unknown paths", () => {
  it("falls back to the root route for a clearly unknown path", () => {
    const matches = makeRouter().matchRoutes("/this-path-does-not-exist-timinit");
    expect(matches.at(-1)?.routeId).toBe(rootRouteId);
  });
});

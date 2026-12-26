// @lovable.dev/vite-tanstack-config already provides:
// - TanStack Start
// - React
// - Tailwind CSS
// - TypeScript path aliases
// - Nitro (Cloudflare default target)
// - VITE_* environment injection
// - React/TanStack dependency deduplication
// - Error logging
// - Lovable sandbox configuration
//
// Do not register these plugins manually.
// Do not configure ssr.external or resolve.external.
// Do not add compression plugins.

import { defineConfig } from "@lovable.dev/vite-tanstack-config";

export default defineConfig({
  tanstackStart: {
    // Use src/server.ts as the custom SSR server entry.
    server: {
      entry: "server",
    },
  },
});
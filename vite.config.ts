import { defineConfig, type LovableViteTanstackOptions } from "@lovable.dev/vite-tanstack-config";
import type { UserConfig } from "vite";
import netlify from "@netlify/vite-plugin-tanstack-start";

const isNetlifyBuild = process.env["NETLIFY"] === "true";

// Nitro supports cloudflare.wrangler; the wrapper passes through this config
// at runtime but intentionally omits the beta Nitro field from its public type.
const cloudflareNitroOptions = {
  cloudflare: {
    wrangler: { previews: {} },
  },
} as unknown as NonNullable<LovableViteTanstackOptions["nitro"]>;

// Keep Vite's native options under the wrapper's typed `vite` property.
const cssOverrides: Pick<UserConfig, "css"> = {
  css: {
    transformer: "postcss",
  },
};

export default defineConfig({
  // The Lovable wrapper includes Nitro for its normal deployment path.
  // Netlify uses its own TanStack Start adapter instead, so disable Nitro
  // only for Netlify builds. Vercel and Lovable keep their existing path.
  nitro: isNetlifyBuild ? false : cloudflareNitroOptions,
  vite: {
    ...cssOverrides,
    plugins: isNetlifyBuild ? [netlify()] : [],
    build: {
      cssMinify: "esbuild",
    },
  },
  tanstackStart: {
    server: {
      entry: "server",
    },
  },
});

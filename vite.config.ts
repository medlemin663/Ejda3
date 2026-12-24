import { defineConfig, type LovableViteTanstackOptions } from "@lovable.dev/vite-tanstack-config";
import type { UserConfig } from "vite";
import netlify from "@netlify/vite-plugin-tanstack-start";

const isNetlifyBuild = process.env["NETLIFY"] === "true";

// Wrangler preview builds require a previews block in the generated config.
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
  // Keep the existing Netlify adapter path; Cloudflare needs Nitro's preview config.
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

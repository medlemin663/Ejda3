import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import type { UserConfig } from "vite";
import netlify from "@netlify/vite-plugin-tanstack-start";

const isNetlifyBuild = process.env["NETLIFY"] === "true";

// Keep Vite's native options under the wrapper's typed `vite` property.
const cssOverrides: Pick<UserConfig, "css"> = {
  css: {
    transformer: "postcss",
  },
};

export default defineConfig({
  // Netlify uses its own TanStack Start adapter. Cloudflare's Nitro output
  // must include the previews block so Wrangler can create branch previews.
  ...(isNetlifyBuild
    ? { nitro: false }
    : { nitro: { cloudflare: { wrangler: { previews: {} } } } }),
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

import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import type { UserConfig } from "vite";
import netlify from "@netlify/vite-plugin-tanstack-start";

const isNetlifyBuild = process.env.NETLIFY === "true";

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
  // @ts-expect-error The wrapper supports this runtime option; its published
  // TypeScript declaration does not currently expose it.
  ...(isNetlifyBuild ? { nitro: false } : {}),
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

import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import type { UserConfig } from "vite";
import netlify from "@netlify/vite-plugin-tanstack-start";

// Keep Vite's native options under the wrapper's typed `vite` property.
const cssOverrides: Pick<UserConfig, "css"> = {
  css: {
    transformer: "postcss",
  },
};

export default defineConfig({
  vite: {
    ...cssOverrides,
    plugins: [netlify()],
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

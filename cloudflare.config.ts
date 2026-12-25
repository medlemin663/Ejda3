import { defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "ejda3",
    compatibilityDate: "2026-12-24",
    compatibilityFlags: ["nodejs_compat"],
    entrypoint: "@tanstack/react-start/server-entry",
    observability: {
      enabled: true,
    },
  },
});

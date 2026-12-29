import { cloudflare } from "@cloudflare/vite-plugin";
import netlify from "@netlify/vite-plugin-tanstack-start";
import { nitro } from "nitro/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath } from "node:url";

const isNetlifyBuild = process.env["NETLIFY"] === "true";
const isVercelBuild = process.env["VERCEL"] === "1";
const mode = process.env["NODE_ENV"] === "production" ? "production" : "development";
const env = loadEnv(mode, process.cwd(), "");
const publicSupabaseUrl =
  process.env["VITE_SUPABASE_URL"] ||
  process.env["SUPABASE_URL"] ||
  env["VITE_SUPABASE_URL"] ||
  env["SUPABASE_URL"] ||
  "";
const publicSupabaseKey =
  process.env["VITE_SUPABASE_PUBLISHABLE_KEY"] ||
  process.env["SUPABASE_PUBLISHABLE_KEY"] ||
  env["VITE_SUPABASE_PUBLISHABLE_KEY"] ||
  env["SUPABASE_PUBLISHABLE_KEY"] ||
  "";

if (publicSupabaseKey.startsWith("sb_secret_")) {
  throw new Error(
    "TIMINIT requires a Supabase publishable key; secret keys must stay server-side.",
  );
}

const tanstackStartPlugin = tanstackStart({
  server: {
    entry: "server",
  },
});

const sharedPlugins = [react(), tailwindcss()];

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  plugins: isNetlifyBuild
    ? [tanstackStartPlugin, ...sharedPlugins, netlify()]
    : isVercelBuild
      ? [tanstackStartPlugin, nitro(), ...sharedPlugins]
      : [cloudflare({ viteEnvironment: { name: "ssr" } }), tanstackStartPlugin, ...sharedPlugins],
  define: {
    "import.meta.env.VITE_SUPABASE_URL": JSON.stringify(publicSupabaseUrl),
    "import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY": JSON.stringify(publicSupabaseKey),
  },
  css: {
    transformer: "postcss",
  },
  build: {
    cssMinify: "esbuild",
  },
});

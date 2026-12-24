import { defineConfig, type LovableViteTanstackOptions } from "@lovable.dev/vite-tanstack-config";
import { loadEnv, type UserConfig } from "vite";
import netlify from "@netlify/vite-plugin-tanstack-start";

const isNetlifyBuild = process.env["NETLIFY"] === "true";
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

// A publishable key is safe in the browser bundle; a secret key never is.
if (publicSupabaseKey.startsWith("sb_secret_")) {
  throw new Error(
    "TIMINIT requires a Supabase publishable key; secret keys must stay server-side.",
  );
}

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
  // Netlify uses its own TanStack Start adapter; other platforms retain the Cloudflare-aware defaults.
  nitro: isNetlifyBuild ? false : cloudflareNitroOptions,
  vite: {
    ...cssOverrides,
    // Normalize the public Supabase values across Netlify and Cloudflare builds.
    define: {
      "import.meta.env.VITE_SUPABASE_URL": JSON.stringify(publicSupabaseUrl),
      "import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY": JSON.stringify(publicSupabaseKey),
    },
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

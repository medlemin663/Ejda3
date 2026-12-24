import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { loadEnv, type UserConfig } from "vite";
import netlify from "@netlify/vite-plugin-tanstack-start";

const isNetlifyBuild = process.env["NETLIFY"] === "true";

// Keep Vite's native options under the wrapper's typed `vite` property.
const cssOverrides: Pick<UserConfig, "css"> = {
  css: {
    transformer: "postcss",
  },
};

export default defineConfig(({ mode }) => {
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
    throw new Error("TIMINIT requires a Supabase publishable key; secret keys must stay server-side.");
  }

  return {
    // Netlify uses its own TanStack Start adapter. Cloudflare's Nitro output
    // must include the previews block so Wrangler can create branch previews.
    ...(isNetlifyBuild
      ? { nitro: false }
      : {
          // The wrapper's public type omits Nitro's supported wrangler passthrough.
          nitro: { cloudflare: { wrangler: { previews: {} } } } as never,
        }),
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
  };
});

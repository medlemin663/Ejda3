/**
 * Public Supabase configuration shared by server functions.
 *
 * VITE_* values are injected by Vite into both the browser and SSR bundles.
 * Cloudflare Worker bindings are not automatically exposed through process.env,
 * so the build-time public values are the reliable fallback for SSR.
 * These are the project's public URL and publishable key, never a service-role key.
 */
export function getPublicSupabaseConfig() {
  const runtimeEnv = typeof process === "undefined" ? undefined : process.env;
  return {
    url: import.meta.env["VITE_SUPABASE_URL"] || runtimeEnv?.["SUPABASE_URL"],
    key:
      import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] ||
      runtimeEnv?.["SUPABASE_PUBLISHABLE_KEY"],
  };
}

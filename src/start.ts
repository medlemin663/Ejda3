import { createStart, createCsrfMiddleware, createMiddleware } from "@tanstack/react-start";

import { renderErrorPage } from "./lib/error-page";
import { attachSupabaseAuth } from "@/integrations/supabase/auth-attacher";
import { withSecurityHeaders } from "./lib/security-headers";

const errorMiddleware = createMiddleware().server(async ({ next }) => {
  try {
    return await next();
  } catch (error) {
    if (
      error !== null &&
      error !== undefined &&
      typeof error === "object" &&
      "statusCode" in error
    ) {
      throw error;
    }
    console.error(error);
    return new Response(renderErrorPage(), {
      status: 500,
      headers: { "content-type": "text/html; charset=utf-8" },
    });
  }
});

// Applies the conservative security headers to every response produced by the
// Start handler (pages, redirects and server functions) on every host. This
// is the supported interception point: src/server.ts is only used by some
// deployments, while this middleware runs wherever Start serves the request.
// withSecurityHeaders never overwrites headers already set by the handler or
// the hosting edge, so Vercel/Netlify/Cloudflare values stay authoritative.
const securityHeadersMiddleware = createMiddleware().server(async ({ next }) => {
  const result = await next();
  return { ...result, response: withSecurityHeaders(result.response) };
});

// Start installs this automatically when src/start.ts is absent; defining the
// file opts out, so re-add it explicitly to keep server functions protected
// from cross-site requests.
const csrfMiddleware = createCsrfMiddleware({
  filter: (ctx) => ctx.handlerType === "serverFn",
});

// requestMiddleware runs on every request; functionMiddleware only on server functions, where
// client sendContext is unvalidated input. Append to these arrays, never replace them.
// Attach the signed-in Supabase session token to protected server functions.
// Keep this middleware registered globally; client-supplied sendContext is not an auth source.
export const startInstance = createStart(() => ({
  functionMiddleware: [attachSupabaseAuth],
  requestMiddleware: [securityHeadersMiddleware, errorMiddleware, csrfMiddleware],
}));

// Security response headers applied to every server response.
//
// Deliberately conservative: these headers block framing/clickjacking,
// MIME sniffing, referrer leakage and unwanted browser features, but they do
// NOT restrict script/style/connect sources. A Content-Security-Policy that
// whitelists origins must be tested against the live site first (inline
// bootstrap scripts, Supabase, fonts, maps), otherwise it can break the app.
// HSTS is already set by the hosting edges (Vercel/Cloudflare) and is not
// duplicated here.

export const SECURITY_HEADERS: Readonly<Record<string, string>> = {
  // Block all framing of this origin (clickjacking) while still allowing
  // same-origin embedding of our own pages if ever needed.
  "X-Frame-Options": "SAMEORIGIN",
  // Modern equivalent of X-Frame-Options for framing ancestors.
  "Content-Security-Policy": "frame-ancestors 'self'",
  // Prevent MIME-type sniffing away from the declared content type.
  "X-Content-Type-Options": "nosniff",
  // Send only the origin on cross-origin navigation; full URL same-origin.
  "Referrer-Policy": "strict-origin-when-cross-origin",
  // Deny powerful browser features the current app does not use, including
  // camera, microphone and geolocation. If a future feature needs one, update
  // this policy deliberately and test its permission flow before release.
  "Permissions-Policy":
    "accelerometer=(), autoplay=(), browsing-topics=(), camera=(), clipboard-read=(), clipboard-write=(self), display-capture=(), encrypted-media=(), fullscreen=(self), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), midi=(), payment=(), picture-in-picture=(self), publickey-credentials-get=(), screen-wake-lock=(), sync-xhr=(), usb=(), web-share=(self), xr-spatial-tracking=()",
  // Isolate the browsing context from cross-origin windows.
  "Cross-Origin-Opener-Policy": "same-origin-allow-popups",
};

/**
 * Returns a new Response carrying the security headers. Existing headers set
 * by handlers or the hosting edge are preserved; security headers already
 * present are not overwritten.
 */
export function withSecurityHeaders(response: Response): Response {
  const headers = new Headers(response.headers);
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    if (!headers.has(name)) headers.set(name, value);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

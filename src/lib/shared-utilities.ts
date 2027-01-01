/**
 * Cross-cutting validation helpers shared by routes and server functions.
 * Keep these pure so they can be tested without a browser or Supabase.
 */
export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

/** Accept only same-origin absolute paths; reject protocol-relative and control-character tricks. */
export function safeInternalPath(value: string | null | undefined, fallback = "/account"): string {
  if (!value || value !== value.trim() || !value.startsWith("/") || value.startsWith("//")) {
    return fallback;
  }
  if (
    value.includes("\\") ||
    [...value].some((character) => {
      const code = character.charCodeAt(0);
      return code < 32 || code === 127;
    })
  ) {
    return fallback;
  }
  try {
    const parsed = new URL(value, "https://timinit.invalid");
    if (parsed.origin !== "https://timinit.invalid") return fallback;
    return parsed.pathname + parsed.search + parsed.hash;
  } catch {
    return fallback;
  }
}

export function isValidTimeZone(value: string): boolean {
  if (!value || value.length > 60) return false;
  try {
    new Intl.DateTimeFormat("en", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export function validateQuietHours(start: string | null, end: string | null): string | null {
  if (start === null && end === null) return null;
  const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
  if (!start || !end || !timePattern.test(start) || !timePattern.test(end)) {
    return "أدخل بداية ونهاية صحيحتين لساعات الهدوء، أو اتركهما فارغين معاً.";
  }
  if (start === end) return "يجب أن تختلف بداية ساعات الهدوء عن نهايتها.";
  return null;
}

export function normalizeReminderOffsets(offsets: readonly number[]): number[] {
  return [
    ...new Set(
      offsets.filter((value) => Number.isInteger(value) && value > 0 && value <= 43200),
    ),
  ]
    .sort((a, b) => a - b)
    .slice(0, 5);
}

const SECRET_PATTERNS: readonly RegExp[] = [
  /Bearer\s+\S+/gi,
  /\b(?:sb_secret_|service_role)[A-Za-z0-9_-]*/gi,
  /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g,
  /([?&](?:access_token|refresh_token|token|password|code)=)[^&#\s]*/gi,
];

export function redactSensitiveText(value: string): string {
  return SECRET_PATTERNS.reduce(
    (text, pattern) =>
      text.replace(pattern, (...args: unknown[]) => {
        const prefix = args[1];
        return typeof prefix === "string" ? `${prefix}[REDACTED]` : "[REDACTED]";
      }),
    value,
  );
}

export type SharedErrorCategory =
  | "network"
  | "authentication"
  | "permission"
  | "validation"
  | "not-found"
  | "unknown";

export function classifySharedError(error: unknown): SharedErrorCategory {
  const value =
    error instanceof Error
      ? error.message
      : typeof error === "object" && error !== null && "message" in error
        ? String((error as { message?: unknown }).message ?? "")
        : String(error ?? "");
  const message = value.toLowerCase();
  if (/failed to fetch|network|timeout|connection|load failed/.test(message)) return "network";
  if (/unauthorized|invalid token|session.*(missing|expired)|not authenticated/.test(message)) {
    return "authentication";
  }
  if (/forbidden|permission|not allowed|row-level security/.test(message)) return "permission";
  if (/invalid|validation|required|must be|expected/.test(message)) return "validation";
  if (/not found|does not exist|missing record/.test(message)) return "not-found";
  return "unknown";
}

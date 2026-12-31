/** Improvements 81–110: exports, flags, onboarding, a11y, security, ops. */

export function validateExportRange(fromIso: string, toIso: string, maxDays = 90): string[] {
  const from = Date.parse(fromIso);
  const to = Date.parse(toIso);
  if (!Number.isFinite(from) || !Number.isFinite(to) || to < from) return ["invalid_range"];
  const days = (to - from) / (24 * 60 * 60 * 1000);
  if (days > maxDays) return ["range_too_wide"];
  return [];
}

export function capExportRows(count: number, max = 5000): number {
  return Math.min(Math.max(count, 0), max);
}

export function exportFilename(prefix: string, date = new Date()): string {
  const d = date.toISOString().slice(0, 10);
  return `${prefix.replace(/[^\w-]+/g, "_")}_${d}.csv`;
}

export function evaluateFlag(
  flag: { enabled: boolean; percentage?: number; allowlist?: string[] },
  userId?: string,
): boolean {
  if (!flag.enabled) return false;
  if (userId && flag.allowlist?.includes(userId)) return true;
  if (flag.percentage == null) return true;
  if (!userId) return flag.percentage >= 100;
  let hash = 0;
  for (let i = 0; i < userId.length; i++) hash = (hash * 31 + userId.charCodeAt(i)) >>> 0;
  return hash % 100 < flag.percentage;
}

export const ONBOARDING_STEPS = [
  "profile",
  "business",
  "catalog",
  "payout",
  "verify",
] as const;

export function onboardingCompletion(done: string[]): number {
  const set = new Set(done);
  const n = ONBOARDING_STEPS.filter((s) => set.has(s)).length;
  return n / ONBOARDING_STEPS.length;
}

export function canSkipOnboardingStep(step: string, role: string): boolean {
  return step === "payout" && role === "employee";
}

export function passwordStrength(pw: string): "weak" | "ok" | "strong" {
  if (pw.length < 8) return "weak";
  const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^\w\s]/].filter((r) => r.test(pw)).length;
  if (pw.length >= 12 && classes >= 3) return "strong";
  if (classes >= 2) return "ok";
  return "weak";
}

export function sessionTtlValid(seconds: number): boolean {
  return seconds >= 300 && seconds <= 86_400 * 14;
}

export function rateLimitAllow(
  hits: number,
  limit: number,
): boolean {
  return hits < limit;
}

export function buildCacheKey(parts: (string | number)[]): string {
  return parts.map(String).join(":").slice(0, 200);
}

export function paginate(page: number, pageSize: number, total: number) {
  const size = Math.min(Math.max(pageSize, 1), 100);
  const p = Math.max(page, 1);
  const offset = (p - 1) * size;
  return { page: p, pageSize: size, offset, totalPages: Math.ceil(total / size) || 1 };
}

export function stableSortBy<T>(
  rows: readonly T[],
  key: (row: T) => string | number,
  dir: "asc" | "desc" = "asc",
): T[] {
  return [...rows].sort((a, b) => {
    const ka = key(a);
    const kb = key(b);
    if (ka < kb) return dir === "asc" ? -1 : 1;
    if (ka > kb) return dir === "asc" ? 1 : -1;
    return 0;
  });
}

export function capIdList(ids: string[], max = 100): string[] {
  return ids.slice(0, max);
}

export function formatMru(amount: number): string {
  return `${Math.round(amount).toLocaleString("ar-MR")} أوقية`;
}

export const NKC_TIMEZONE = "Africa/Nouakchott";

export function safeDeepLink(path: string, allowedPrefixes: string[]): string | null {
  if (!path.startsWith("/") || path.startsWith("//")) return null;
  if (path.includes("..")) return null;
  if (!allowedPrefixes.some((p) => path === p || path.startsWith(p + "/"))) return null;
  return path;
}

export function validatePwaManifest(m: {
  name?: string;
  short_name?: string;
  start_url?: string;
  display?: string;
}): string[] {
  const issues: string[] = [];
  if (!m.name?.trim()) issues.push("name_required");
  if (!m.short_name?.trim()) issues.push("short_name_required");
  if (!m.start_url?.startsWith("/")) issues.push("start_url_invalid");
  if (m.display && !["standalone", "minimal-ui", "browser", "fullscreen"].includes(m.display))
    issues.push("display_invalid");
  return issues;
}

export function retryBackoffMs(attempt: number, base = 250, max = 10_000): number {
  return Math.min(max, base * 2 ** Math.max(0, attempt));
}

export function maintenanceBanner(active: boolean, message?: string): string | null {
  if (!active) return null;
  return message?.trim() || "المنصة تحت الصيانة مؤقتاً";
}

export const OPS_ERROR_CODES: Record<string, string> = {
  INSUFFICIENT_STOCK: "المخزون غير كافٍ",
  SEAT_TAKEN: "المقعد محجوز",
  CROSS_TENANT: "غير مصرح لهذا النشاط",
  RATE_LIMITED: "محاولات كثيرة، حاول لاحقاً",
  TERMS_REQUIRED: "يجب قبول الشروط",
};

export function mapOpsError(code: string): string {
  return OPS_ERROR_CODES[code] ?? "حدث خطأ غير متوقع";
}

export function healthPayload(parts: {
  db: boolean;
  auth: boolean;
  worker: boolean;
}) {
  const ok = parts.db && parts.auth && parts.worker;
  return { status: ok ? "ok" : "degraded", ...parts, checkedAt: new Date().toISOString() };
}

export function featureKillSwitch(name: string, killed: Set<string>): boolean {
  return killed.has(name);
}

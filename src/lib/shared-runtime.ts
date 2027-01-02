import { classifySharedError } from "@/lib/shared-utilities";

export function shouldRetrySharedQuery(failureCount: number, error: unknown): boolean {
  if (failureCount >= 2) return false;
  const category = classifySharedError(error);
  return category === "network" || category === "unknown";
}

export function sharedRetryDelay(failureCount: number): number {
  return Math.min(1_000 * 2 ** Math.max(0, failureCount), 8_000);
}

export async function withTimeout<T>(
  task: Promise<T>,
  timeoutMs: number,
  message = "انتهت مهلة العملية.",
): Promise<T> {
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    throw new RangeError("timeoutMs must be positive");
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      task,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(message)), timeoutMs);
      }),
    ]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

export async function withRetry<T>(
  operation: (attempt: number) => Promise<T>,
  options: {
    attempts?: number;
    delayMs?: (failureCount: number, error: unknown) => number;
    shouldRetry?: (failureCount: number, error: unknown) => boolean;
    sleep?: (milliseconds: number) => Promise<void>;
  } = {},
): Promise<T> {
  const attempts = Math.max(1, Math.floor(options.attempts ?? 3));
  const sleep =
    options.sleep ??
    ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  for (let attempt = 1; ; attempt++) {
    try {
      return await operation(attempt);
    } catch (error) {
      const failureCount = attempt;
      if (attempt >= attempts || !(options.shouldRetry?.(failureCount, error) ?? true)) {
        throw error;
      }
      const delay = Math.max(
        0,
        options.delayMs?.(failureCount, error) ?? 250 * 2 ** (failureCount - 1),
      );
      if (delay > 0) await sleep(delay);
    }
  }
}

export function createSingleFlight<TArgs extends readonly unknown[], TResult>(
  operation: (...args: TArgs) => Promise<TResult>,
  keyOf: (...args: TArgs) => string = (...args) => JSON.stringify(args),
): (...args: TArgs) => Promise<TResult> {
  const pending = new Map<string, Promise<TResult>>();
  return (...args) => {
    const key = keyOf(...args);
    const existing = pending.get(key);
    if (existing) return existing;
    const request = Promise.resolve().then(() => operation(...args));
    pending.set(key, request);
    void request
      .finally(() => {
        if (pending.get(key) === request) pending.delete(key);
      })
      .catch(() => undefined);
    return request;
  };
}

export async function mapWithConcurrency<T, R>(
  items: readonly T[],
  concurrency: number,
  mapper: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  if (!Number.isInteger(concurrency) || concurrency < 1) {
    throw new RangeError("concurrency must be >= 1");
  }
  const results = new Array<R>(items.length);
  let nextIndex = 0;
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (true) {
      const index = nextIndex++;
      if (index >= items.length) return;
      results[index] = await mapper(items[index] as T, index);
    }
  });
  await Promise.all(workers);
  return results;
}

export function safeJsonParse<T>(value: string | null | undefined, fallback: T): T {
  if (value === null || value === undefined) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

export function namespacedStorageKey(namespace: string, key: string, version = 1): string {
  const clean = (part: string) =>
    part
      .trim()
      .replace(/[^a-zA-Z0-9:_-]/g, "_")
      .slice(0, 80);
  if (!Number.isInteger(version) || version < 1) {
    throw new RangeError("version must be a positive integer");
  }
  return `timinit:${clean(namespace)}:v${version}:${clean(key)}`;
}

export function safeStorageGet(storage: Storage | undefined, key: string): string | null {
  try {
    return storage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

export function safeStorageSet(storage: Storage | undefined, key: string, value: string): boolean {
  try {
    if (!storage) return false;
    storage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function safeStorageRemove(storage: Storage | undefined, key: string): boolean {
  try {
    if (!storage) return false;
    storage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

function replaceControlCharacters(value: string, replacement: string): string {
  return Array.from(value, (character) => {
    const code = character.charCodeAt(0);
    return code < 32 || code === 127 ? replacement : character;
  }).join("");
}

export function normalizeSearchText(value: string, maxLength = 120): string {
  return replaceControlCharacters(value.normalize("NFKC"), " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}

export function clampPageSize(value: number, minimum = 1, maximum = 100): number {
  if (!Number.isFinite(value)) return minimum;
  return Math.min(maximum, Math.max(minimum, Math.floor(value)));
}

export function normalizePage(value: number): number {
  return Number.isFinite(value) ? Math.max(1, Math.floor(value)) : 1;
}

export function dedupeBy<T, K>(items: readonly T[], keyOf: (item: T) => K): T[] {
  const seen = new Set<K>();
  return items.filter((item) => {
    const key = keyOf(item);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function mergePageItems<T, K>(
  current: readonly T[],
  incoming: readonly T[],
  keyOf: (item: T) => K,
): T[] {
  const merged = new Map<K, T>();
  for (const item of current) merged.set(keyOf(item), item);
  for (const item of incoming) merged.set(keyOf(item), item);
  return [...merged.values()];
}

export function safeExternalUrl(value: string, allowedHosts?: readonly string[]): string | null {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (url.username || url.password) return null;
    if (allowedHosts && !allowedHosts.includes(url.hostname)) return null;
    return url.toString();
  } catch {
    return null;
  }
}

export function sanitizeFilename(value: string, maxLength = 120): string {
  const normalized = replaceControlCharacters(value.normalize("NFKC"), "_")
    .replace(/[\\/]/g, "_")
    .replace(/\.\./g, "_");
  const cleaned = normalized.replace(/[^\p{L}\p{N}._ -]/gu, "_").trim();
  return (cleaned || "file").slice(0, maxLength);
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "—";
  if (bytes < 1024) return `${Math.floor(bytes)} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let amount = bytes / 1024;
  let unit = 0;
  while (amount >= 1024 && unit < units.length - 1) {
    amount /= 1024;
    unit++;
  }
  return `${new Intl.NumberFormat("ar-MR-u-nu-latn", { maximumFractionDigits: 1 }).format(amount)} ${units[unit]}`;
}

export function formatRelativeTime(
  value: string | Date,
  now = Date.now(),
  locale = "ar-MR",
): string {
  const timestamp = value instanceof Date ? value.getTime() : Date.parse(value);
  if (!Number.isFinite(timestamp)) return "—";
  const seconds = Math.round((timestamp - now) / 1000);
  const formatter = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  if (Math.abs(seconds) < 60) return formatter.format(seconds, "second");
  const minutes = Math.round(seconds / 60);
  if (Math.abs(minutes) < 60) return formatter.format(minutes, "minute");
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) return formatter.format(hours, "hour");
  return formatter.format(Math.round(hours / 24), "day");
}

export function getNetworkState(): "online" | "offline" | "unknown" {
  if (typeof navigator === "undefined" || typeof navigator.onLine !== "boolean") {
    return "unknown";
  }
  return navigator.onLine ? "online" : "offline";
}

export function subscribeToNetwork(
  listener: (state: "online" | "offline") => void,
  target: Pick<Window, "addEventListener" | "removeEventListener"> | undefined = typeof window ===
    "undefined"
    ? undefined
    : window,
): () => void {
  if (!target) return () => undefined;
  const online = () => listener("online");
  const offline = () => listener("offline");
  target.addEventListener("online", online);
  target.addEventListener("offline", offline);
  return () => {
    target.removeEventListener("online", online);
    target.removeEventListener("offline", offline);
  };
}

export function normalizePhoneDigits(value: string): string {
  return value.replace(/[^\d]/g, "");
}

export function maskContact(value: string, visibleStart = 2, visibleEnd = 2): string {
  const clean = value.trim();
  if (!clean) return "";
  const start = Math.max(0, Math.min(clean.length, visibleStart));
  const end = Math.max(0, Math.min(clean.length - start, visibleEnd));
  if (start + end >= clean.length) return clean;
  const masked = "•".repeat(Math.max(3, clean.length - start - end));
  return `${clean.slice(0, start)}${masked}${end ? clean.slice(-end) : ""}`;
}

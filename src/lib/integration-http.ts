export type IntegrationHttpErrorCode =
  | "aborted"
  | "timeout"
  | "network"
  | "http"
  | "invalid_json";

export class IntegrationHttpError extends Error {
  readonly name = "IntegrationHttpError";

  constructor(
    message: string,
    readonly code: IntegrationHttpErrorCode,
    readonly requestId: string,
    readonly status: number | null = null,
    readonly retryable = false,
  ) {
    super(message);
  }
}

export type IntegrationJsonResult<T> = {
  data: T;
  requestId: string;
  status: number;
  headers: Headers;
};

export type IntegrationRequestOptions = Omit<RequestInit, "signal"> & {
  signal?: AbortSignal;
  timeoutMs?: number;
  retries?: number;
  retryBaseMs?: number;
  retryMaxMs?: number;
  requestId?: string;
  fetcher?: typeof fetch;
};

const RETRYABLE_STATUS = new Set([408, 425, 429, 500, 502, 503, 504]);
const SAFE_RETRY_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

function createRequestId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `timinit-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function retryAfterMs(value: string | null, now = Date.now()): number | undefined {
  if (!value) return undefined;
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) return Math.min(seconds * 1000, 30_000);
  const date = Date.parse(value);
  return Number.isFinite(date) ? Math.max(0, Math.min(date - now, 30_000)) : undefined;
}

function delay(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new IntegrationHttpError("تم إلغاء طلب التكامل", "aborted", "unknown"));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", abort);
      resolve();
    }, ms);
    const abort = () => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", abort);
      reject(new IntegrationHttpError("تم إلغاء طلب التكامل", "aborted", "unknown"));
    };
    signal?.addEventListener("abort", abort, { once: true });
  });
}

function responseErrorCode(body: unknown): string | undefined {
  if (typeof body !== "object" || body === null || !("code" in body)) return undefined;
  const code = (body as { code?: unknown }).code;
  return typeof code === "string" && /^[a-z0-9_.-]{1,80}$/i.test(code) ? code : undefined;
}

async function readErrorBody(response: Response): Promise<unknown> {
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("json")) return undefined;
  try {
    return await response.clone().json();
  } catch {
    return undefined;
  }
}

/**
 * Small server/client integration boundary:
 * - bounded per-attempt timeout and caller cancellation;
 * - retry only for safe methods and transient HTTP/network failures;
 * - Retry-After support with capped exponential backoff;
 * - request correlation ID on every attempt;
 * - normalized, provider-safe errors and JSON parsing.
 */
export async function requestIntegrationJson<T>(
  input: string | URL,
  options: IntegrationRequestOptions = {},
): Promise<IntegrationJsonResult<T>> {
  const {
    signal: callerSignal,
    timeoutMs = 8_000,
    retries = 2,
    retryBaseMs = 250,
    retryMaxMs = 4_000,
    requestId = createRequestId(),
    fetcher = fetch,
    ...init
  } = options;
  const method = (init.method ?? "GET").toUpperCase();
  const canRetry = SAFE_RETRY_METHODS.has(method);
  const maxAttempts = canRetry ? Math.max(1, Math.min(4, Math.floor(retries) + 1)) : 1;
  const headers = new Headers(init.headers);
  if (!headers.has("accept")) headers.set("accept", "application/json");
  headers.set("x-request-id", requestId);

  let lastError: IntegrationHttpError | undefined;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    if (callerSignal?.aborted) {
      throw new IntegrationHttpError("تم إلغاء طلب التكامل", "aborted", requestId);
    }

    const controller = new AbortController();
    const abortFromCaller = () => controller.abort(callerSignal?.reason);
    callerSignal?.addEventListener("abort", abortFromCaller, { once: true });
    const timer = setTimeout(() => controller.abort("timeout"), Math.max(1, timeoutMs));

    try {
      const response = await fetcher(input, { ...init, method, headers, signal: controller.signal });
      if (!response.ok) {
        const body = await readErrorBody(response);
        const retryable = RETRYABLE_STATUS.has(response.status);
        lastError = new IntegrationHttpError(
          `فشل الاتصال بالخدمة الخارجية (HTTP ${response.status})`,
          "http",
          response.headers.get("x-request-id") || requestId,
          response.status,
          retryable,
        );
        if (!retryable || attempt + 1 >= maxAttempts) throw lastError;
        const serverDelay = retryAfterMs(response.headers.get("retry-after"));
        const backoff = Math.min(retryBaseMs * 2 ** attempt, retryMaxMs);
        await delay(serverDelay ?? backoff, callerSignal);
        void responseErrorCode(body);
        continue;
      }

      if (response.status === 204 || method === "HEAD") {
        return { data: undefined as T, requestId, status: response.status, headers: response.headers };
      }
      try {
        const data = (await response.json()) as T;
        return {
          data,
          requestId: response.headers.get("x-request-id") || requestId,
          status: response.status,
          headers: response.headers,
        };
      } catch {
        throw new IntegrationHttpError(
          "استجابت الخدمة ببيانات غير صالحة",
          "invalid_json",
          requestId,
          response.status,
        );
      }
    } catch (error) {
      if (error instanceof IntegrationHttpError) {
        if (error.code === "http" || error.code === "invalid_json" || error.code === "aborted") {
          throw error;
        }
        lastError = error;
      } else if (callerSignal?.aborted) {
        throw new IntegrationHttpError("تم إلغاء طلب التكامل", "aborted", requestId);
      } else if (controller.signal.aborted) {
        lastError = new IntegrationHttpError(
          "انتهت مهلة الاتصال بالخدمة الخارجية",
          "timeout",
          requestId,
          null,
          true,
        );
      } else {
        lastError = new IntegrationHttpError(
          "تعذر الاتصال بالخدمة الخارجية",
          "network",
          requestId,
          null,
          true,
        );
      }

      if (attempt + 1 >= maxAttempts) throw lastError;
      await delay(Math.min(retryBaseMs * 2 ** attempt, retryMaxMs), callerSignal);
    } finally {
      clearTimeout(timer);
      callerSignal?.removeEventListener("abort", abortFromCaller);
    }
  }

  throw lastError ?? new IntegrationHttpError("تعذر الاتصال بالخدمة الخارجية", "network", requestId);
}

export function integrationErrorMessage(error: unknown): string {
  if (error instanceof IntegrationHttpError) return error.message;
  return "تعذر الاتصال بالخدمة الخارجية";
}

export interface HealthProbeResult {
  path: string;
  url: string;
  pass: boolean;
  attempts: number;
  latencyMs: number | null;
  status: number;
  contentType?: string;
  isHtml?: boolean;
  bodyValid?: boolean;
  bodyDetail?: string;
  cacheControl?: string | null;
  edgeCacheStatus?: string | null;
  requestId?: string | null;
  serverTiming?: string | null;
  missingSecurityHeaders?: string[];
  error?: string;
}

export interface HealthReport {
  ok: boolean;
  origin: string;
  checkedAt: string;
  total: number;
  passed: number;
  failed: number;
  latencyMs: {
    p50: number | null;
    p95: number | null;
    max: number | null;
  };
  results: HealthProbeResult[];
}

export const DEFAULT_TARGETS: string[];

export function normalizeOrigin(value: string): string;
export function redactUrl(value: string): string;
export function percentile(values: number[], fraction: number): number | null;

export function mapLimit<T, R>(
  items: T[],
  limit: number,
  mapper: (item: T, index: number) => Promise<R>,
): Promise<R[]>;

export function isRetryableStatus(status: number): boolean;
export function validateBody(
  kind: string | undefined,
  body: Uint8Array,
): { ok: boolean; detail: string };

export function evaluateResponse(
  response: Pick<Response, "status" | "headers">,
  expected?: number[],
): {
  ok: boolean;
  status: number;
  contentType: string;
  isHtml: boolean;
  cacheControl: string | null;
  edgeCacheStatus: string | null;
  requestId: string | null;
  serverTiming: string | null;
  securityHeaders: Record<string, boolean>;
  missingSecurityHeaders: string[];
};

export function probeTarget(
  path: string,
  options?: {
    origin: string;
    fetchImpl?: typeof fetch;
    timeoutMs?: number;
    retries?: number;
    expectedStatuses?: number[];
    expectedKind?: string;
    strictHeaders?: boolean;
    now?: () => number;
    sleep?: (milliseconds: number) => Promise<void>;
  },
): Promise<HealthProbeResult>;

export function runHealthChecks(options?: {
  origin?: string;
  paths?: string[];
  concurrency?: number;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  retries?: number;
  strictHeaders?: boolean;
  now?: () => number;
  dateNow?: () => Date;
  sleep?: (milliseconds: number) => Promise<void>;
}): Promise<HealthReport>;

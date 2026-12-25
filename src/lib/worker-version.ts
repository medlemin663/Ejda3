function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function getWorkerVersionId(env: unknown): string | undefined {
  if (!isRecord(env)) return undefined;
  const metadata = env["CF_VERSION_METADATA"];
  if (!isRecord(metadata)) return undefined;
  const id = metadata["id"];
  return typeof id === "string" && id.length > 0 ? id : undefined;
}

export function withWorkerVersionHeader(response: Response, env: unknown): Response {
  const versionId = getWorkerVersionId(env);
  if (!versionId) return response;

  const headers = new Headers(response.headers);
  headers.set("x-timinit-worker-version", versionId);
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

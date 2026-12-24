const checks = [
  {
    name: "Cloudflare Worker",
    url: process.env.SMOKE_WORKER_URL ?? "https://ejda3.medlemin065.workers.dev",
    expected: [200],
  },
  {
    name: "Netlify",
    url: process.env.SMOKE_NETLIFY_URL ?? "https://ejda3.netlify.app",
    expected: [200],
  },
  {
    name: "Supabase Auth health",
    url:
      process.env.SMOKE_SUPABASE_AUTH_URL ??
      "https://jlnkknirtzpegoeoefva.supabase.co/auth/v1/health",
    expected: process.env.SMOKE_SUPABASE_PUBLISHABLE_KEY ? [200] : [200, 401],
    headers: process.env.SMOKE_SUPABASE_PUBLISHABLE_KEY
      ? { apikey: process.env.SMOKE_SUPABASE_PUBLISHABLE_KEY }
      : undefined,
  },
];

let failed = false;

for (const check of checks) {
  try {
    const response = await fetch(check.url, {
      method: "GET",
      redirect: "follow",
      headers: check.headers,
      signal: AbortSignal.timeout(15_000),
    });
    const result = `${response.status} ${response.statusText}`.trim();
    if (!check.expected.includes(response.status)) {
      failed = true;
      console.error(`FAIL ${check.name}: ${result} (${check.url})`);
    } else {
      const note = response.status === 401 ? " (endpoint reachable and protected)" : "";
      console.log(`PASS ${check.name}: ${result}${note}`);
    }
  } catch (error) {
    failed = true;
    console.error(`FAIL ${check.name}: ${error instanceof Error ? error.message : String(error)}`);
  }
}

if (failed) {
  process.exitCode = 1;
}

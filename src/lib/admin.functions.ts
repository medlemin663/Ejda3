import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const getAdminDashboard = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: roles, error } = await context.supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", context.userId)
      .in("role", ["platform_admin", "super_admin"]);
    if (error) throw new Error("تعذر التحقق من الصلاحية");
    if (!roles?.length) return { allowed: false as const };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const tables = [
      "profiles",
      "businesses",
      "stores",
      "products",
      "services",
      "operations",
      "referrals",
    ] as const;
    const results = await Promise.all(
      tables.map((table) => supabaseAdmin.from(table).select("id", { count: "exact", head: true })),
    );
    const failure = results.find((result) => result.error);
    if (failure?.error) throw new Error("تعذر تحميل مؤشرات الإدارة");
    return {
      allowed: true as const,
      metrics: Object.fromEntries(
        tables.map((table, index) => [table, results[index]?.count ?? 0]),
      ),
    };
  });

export const getSecurityCenterAccess = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: roles, error } = await context.supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", context.userId)
      .in("role", ["platform_admin", "super_admin"]);
    if (error) throw new Error("تعذر التحقق من صلاحية مركز الأمان");
    return { allowed: Boolean(roles?.length) };
  });

type GitHubCheckRun = {
  id: number;
  name: string;
  status: string;
  conclusion: string | null;
  html_url: string;
  started_at: string | null;
  completed_at: string | null;
};

export const getSecurityCenterLiveStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: roles, error } = await context.supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", context.userId)
      .in("role", ["platform_admin", "super_admin"]);
    if (error) throw new Error("تعذر التحقق من صلاحية مركز الأمان");
    if (!roles?.length) return { allowed: false as const };

    const headers = {
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
    };
    const repo = "medlemin663/Ejda3";
    const branchResponse = await fetch(`https://api.github.com/repos/${repo}/branches/main`, {
      headers,
      signal: AbortSignal.timeout(8_000),
    });
    if (!branchResponse.ok) {
      return {
        allowed: true as const,
        source: "github",
        available: false as const,
        reason: `GitHub API returned HTTP ${branchResponse.status}`,
        checkedAt: new Date().toISOString(),
      };
    }
    const branchData = (await branchResponse.json()) as { commit?: { sha?: string } };
    const sha = branchData.commit?.sha;
    if (!sha)
      return {
        allowed: true as const,
        source: "github",
        available: false as const,
        reason: "لم يرجع GitHub مرجع main صالحاً",
        checkedAt: new Date().toISOString(),
      };

    const checksResponse = await fetch(
      `https://api.github.com/repos/${repo}/commits/${sha}/check-runs?per_page=100`,
      { headers, signal: AbortSignal.timeout(8_000) },
    );
    if (!checksResponse.ok) {
      return {
        allowed: true as const,
        source: "github",
        available: false as const,
        sha,
        reason: `GitHub Checks API returned HTTP ${checksResponse.status}`,
        checkedAt: new Date().toISOString(),
      };
    }
    const checksData = (await checksResponse.json()) as { check_runs?: GitHubCheckRun[] };
    const runs = (checksData.check_runs ?? []).map((run) => ({
      id: run.id,
      name: run.name,
      status: run.status,
      conclusion: run.conclusion,
      url: run.html_url,
      startedAt: run.started_at,
      completedAt: run.completed_at,
    }));
    return {
      allowed: true as const,
      source: "github",
      available: true as const,
      reason: null,
      branch: "main",
      sha,
      checkedAt: new Date().toISOString(),
      checks: runs,
      summary: {
        total: runs.length,
        passed: runs.filter((run) => run.status === "completed" && run.conclusion === "success")
          .length,
        failed: runs.filter(
          (run) =>
            run.status === "completed" &&
            run.conclusion !== "success" &&
            run.conclusion !== "skipped",
        ).length,
        pending: runs.filter((run) => run.status !== "completed").length,
      },
    };
  });

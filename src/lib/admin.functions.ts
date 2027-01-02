import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  IntegrationHttpError,
  integrationErrorMessage,
  requestIntegrationJson,
} from "@/lib/integration-http";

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
    const checkedAt = () => new Date().toISOString();

    try {
      const branchResult = await requestIntegrationJson<{
        commit?: { sha?: string };
      }>(`https://api.github.com/repos/${repo}/branches/main`, {
        headers,
        timeoutMs: 8_000,
        retries: 1,
      });
      const sha = branchResult.data.commit?.sha;
      if (!sha) {
        return {
          allowed: true as const,
          source: "github",
          available: false as const,
          reason: "لم يرجع GitHub مرجع main صالحاً",
          requestId: branchResult.requestId,
          checkedAt: checkedAt(),
        };
      }

      const checksResult = await requestIntegrationJson<{
        check_runs?: GitHubCheckRun[];
      }>(`https://api.github.com/repos/${repo}/commits/${sha}/check-runs?per_page=100`, {
        headers,
        timeoutMs: 8_000,
        retries: 1,
      });
      const runs = (checksResult.data.check_runs ?? []).map((run) => ({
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
        requestId: checksResult.requestId,
        checkedAt: checkedAt(),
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
    } catch (error) {
      return {
        allowed: true as const,
        source: "github",
        available: false as const,
        reason: integrationErrorMessage(error),
        errorCode: error instanceof IntegrationHttpError ? error.code : "unknown",
        requestId: error instanceof IntegrationHttpError ? error.requestId : null,
        checkedAt: checkedAt(),
      };
    }
  });

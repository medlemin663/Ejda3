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

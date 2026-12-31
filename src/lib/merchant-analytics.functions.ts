import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { summarizeMerchantOperations } from "@/lib/merchant-analytics";

const input = z.object({ businessId: z.string().uuid().nullable().optional() });

export const getMerchantAnalytics = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator(input)
  .handler(async ({ context, data }) => {
    const { data: owned, error: businessesError } = await context.supabase
      .from("businesses")
      .select("id")
      .eq("owner_id", context.userId)
      .eq("is_active", true);
    if (businessesError) throw new Error("تعذر التحقق من الأنشطة التجارية");

    const ownedIds = (owned ?? []).map((item) => item.id);
    const businessIds = data.businessId
      ? ownedIds.includes(data.businessId)
        ? [data.businessId]
        : []
      : ownedIds;

    if (businessIds.length === 0) {
      return {
        periodDays: 30,
        operationCount: 0,
        completedCount: 0,
        pendingCount: 0,
        cancelledCount: 0,
        totalValueMru: 0,
        completedValueMru: 0,
        pendingValueMru: 0,
        averageOperationMru: 0,
        completionRatePercent: 0,
        capped: false,
      };
    }

    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const { data: operations, error: operationsError } = await context.supabase
      .from("operations")
      .select("id,status,amount_mru,created_at")
      .in("business_id", businessIds)
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(1000);
    if (operationsError) throw new Error("تعذر تحميل مؤشرات النشاط");

    const rows = operations ?? [];
    const summary = summarizeMerchantOperations(rows);

    return {
      periodDays: 30,
      ...summary,
      capped: rows.length === 1000,
    };
  });

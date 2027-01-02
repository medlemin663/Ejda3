import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  buildMerchantAnalyticsDetail,
  summarizeMerchantOperations,
} from "@/lib/merchant-analytics";

const input = z.object({
  businessId: z.string().uuid().nullable().optional(),
  periodDays: z.union([z.literal(7), z.literal(30), z.literal(90)]).default(30),
});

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

    const empty = buildMerchantAnalyticsDetail([], data.periodDays);
    if (businessIds.length === 0) {
      return {
        periodDays: data.periodDays,
        ...empty,
        previousPeriod: summarizeMerchantOperations([]),
        changePercent: null,
        capped: false,
      };
    }

    const now = Date.now();
    const periodMs = data.periodDays * 24 * 60 * 60 * 1000;
    const currentStart = now - periodMs;
    const previousStart = now - periodMs * 2;
    const { data: operations, error: operationsError } = await context.supabase
      .from("operations")
      .select("id,status,amount_mru,created_at")
      .in("business_id", businessIds)
      .gte("created_at", new Date(previousStart).toISOString())
      .order("created_at", { ascending: false })
      .limit(3000);
    if (operationsError) throw new Error("تعذر تحميل مؤشرات النشاط");

    const rows = operations ?? [];
    const currentRows = rows.filter((row) => new Date(row.created_at).getTime() >= currentStart);
    const previousRows = rows.filter((row) => {
      const timestamp = new Date(row.created_at).getTime();
      return timestamp >= previousStart && timestamp < currentStart;
    });
    const current = buildMerchantAnalyticsDetail(currentRows, data.periodDays);
    const previousPeriod = summarizeMerchantOperations(previousRows);
    const changePercent =
      previousPeriod.operationCount > 0
        ? ((current.operationCount - previousPeriod.operationCount) /
            previousPeriod.operationCount) *
          100
        : null;

    return {
      periodDays: data.periodDays,
      ...current,
      previousPeriod,
      changePercent,
      capped: rows.length === 3000,
    };
  });

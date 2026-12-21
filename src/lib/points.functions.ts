import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { createPointApproval, reauthenticateUser } from "./points.server";

const password = z.string().min(8).max(200);
const idempotencyKey = z.string().uuid();

export const getPointsData = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const [account, transfers, redemptions, policy] = await Promise.all([
      supabase
        .from("loyalty_accounts")
        .select("available_points,pending_points,redeemed_points")
        .eq("user_id", userId)
        .maybeSingle(),
      supabase
        .from("point_transfers")
        .select("id,reference,sender_id,recipient_id,points,created_at")
        .or(`sender_id.eq.${userId},recipient_id.eq.${userId}`)
        .order("created_at", { ascending: false })
        .limit(50),
      supabase
        .from("point_redemptions")
        .select(
          "id,points,amount_mru,bankily_phone,provider,status,provider_reference,failure_reason,created_at",
        )
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(50),
      supabase
        .from("point_policies")
        .select(
          "transfer_enabled,redemption_enabled,daily_transfer_limit,monthly_transfer_limit,minimum_transfer,redemption_mru_per_point",
        )
        .eq("id", true)
        .single(),
    ]);
    const failure = [account.error, transfers.error, redemptions.error, policy.error].find(Boolean);
    if (failure || !policy.data) throw new Error("تعذر تحميل محفظة النقاط");
    return {
      account: account.data,
      transfers: transfers.data ?? [],
      redemptions: redemptions.data ?? [],
      policy: policy.data,
      userId,
    };
  });

export const previewPointRecipient = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ identifier: z.string().trim().min(3).max(120) }))
  .handler(async ({ context, data }) => {
    const { data: recipient, error } = await context.supabase.rpc("resolve_point_recipient", {
      p_identifier: data.identifier,
    });
    if (error) throw new Error("تعذر البحث عن المستلم");
    return recipient[0] ?? null;
  });

export const transferPoints = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    z.object({
      recipientId: z.string().uuid(),
      points: z.number().int().positive().max(1_000_000),
      password,
      idempotencyKey,
    }),
  )
  .handler(async ({ context, data }) => {
    const { data: userData, error } = await context.supabase.auth.getUser();
    if (error || !userData.user?.email) throw new Error("تعذر التحقق من الحساب");
    await reauthenticateUser(context.userId, userData.user.email, data.password);
    const approvalId = await createPointApproval({
      senderId: context.userId,
      recipientId: data.recipientId,
      points: data.points,
      purpose: "transfer",
    });
    const { data: transferId, error: transferError } = await context.supabase.rpc(
      "execute_point_transfer",
      { p_approval_id: approvalId, p_idempotency_key: data.idempotencyKey },
    );
    if (transferError) throw new Error(transferError.message);
    return { id: transferId };
  });

export const redeemPoints = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    z.object({
      points: z.number().int().positive().max(1_000_000),
      bankilyPhone: z.string().regex(/^\+222[2-4]\d{7}$/),
      password,
      idempotencyKey,
    }),
  )
  .handler(async ({ context, data }) => {
    const { data: userData, error } = await context.supabase.auth.getUser();
    if (error || !userData.user?.email) throw new Error("تعذر التحقق من الحساب");
    await reauthenticateUser(context.userId, userData.user.email, data.password);
    const approvalId = await createPointApproval({
      senderId: context.userId,
      recipientId: context.userId,
      points: data.points,
      purpose: "redemption",
    });
    const { data: redemptionId, error: redemptionError } = await context.supabase.rpc(
      "request_point_redemption",
      {
        p_approval_id: approvalId,
        p_idempotency_key: data.idempotencyKey,
        p_bankily_phone: data.bankilyPhone,
      },
    );
    if (redemptionError) throw new Error(redemptionError.message);
    return { id: redemptionId };
  });

export const reviewRedemption = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    z.object({
      redemptionId: z.string().uuid(),
      status: z.enum(["processing", "completed", "rejected", "failed"]),
      reference: z.string().max(120),
      reason: z.string().max(1000),
    }),
  )
  .handler(async ({ context, data }) => {
    if (context.claims["aal"] !== "aal2") throw new Error("المصادقة متعددة العوامل مطلوبة");
    const { error: reviewError } = await context.supabase.rpc("review_point_redemption", {
      p_redemption_id: data.redemptionId,
      p_status: data.status,
      p_reference: data.reference,
      p_reason: data.reason,
    });
    if (reviewError) throw new Error(reviewError.message);
    return { success: true };
  });

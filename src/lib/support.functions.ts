import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";

const supportStaffRoles = ["super_admin", "moderator_support"] as const;
const supportStatuses = ["in_review", "waiting_user", "resolved", "closed"] as const;

async function hasSupportStaffRole(supabase: SupabaseClient<Database>, userId: string) {
  const { data, error } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .in("role", [...supportStaffRoles])
    .limit(1);
  if (error) throw new Error("تعذر التحقق من صلاحية الإشراف");
  return Boolean(data?.length);
}

export const getSupportTickets = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("support_tickets")
      .select("id,reference,category,subject,message,status,admin_response,created_at,updated_at")
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) throw new Error("تعذر تحميل طلبات الدعم");
    return data ?? [];
  });

export const createSupportTicket = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    z.object({
      category: z.enum(["support", "complaint", "report", "dispute"]),
      subject: z.string().trim().min(3).max(180),
      message: z.string().trim().min(10).max(5000),
    }),
  )
  .handler(async ({ context, data }) => {
    const { data: ticket, error } = await context.supabase
      .from("support_tickets")
      .insert({ ...data, user_id: context.userId })
      .select("id,reference")
      .single();
    if (error) throw new Error("تعذر إرسال الطلب");
    return ticket;
  });

export const getSupportModerationInbox = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    if (!(await hasSupportStaffRole(context.supabase, context.userId))) {
      return { allowed: false as const, tickets: [] };
    }
    const { data, error } = await context.supabase
      .from("support_tickets")
      .select("id,reference,category,subject,message,status,admin_response,created_at,updated_at")
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw new Error("تعذر تحميل صندوق الدعم");
    return { allowed: true as const, tickets: data ?? [] };
  });

export const respondToSupportTicket = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    z.object({
      ticketId: z.string().uuid(),
      response: z.string().trim().min(3).max(5000),
      status: z.enum(supportStatuses),
    }),
  )
  .handler(async ({ context, data }) => {
    if (!(await hasSupportStaffRole(context.supabase, context.userId))) {
      throw new Error("لا تملك صلاحية الرد على طلبات الدعم");
    }
    const { data: ticketId, error } = await context.supabase.rpc("respond_support_ticket", {
      p_ticket_id: data.ticketId,
      p_status: data.status,
      p_response: data.response,
    });
    if (error) throw new Error("تعذر إرسال الرد أو تحديث حالة الطلب");
    return ticketId;
  });

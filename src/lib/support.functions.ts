import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const getSupportTickets = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("support_tickets")
      .select("id,reference,category,subject,message,status,admin_response,created_at,updated_at")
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

import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

export async function reauthenticateUser(userId: string, email: string, password: string) {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) {
    throw new Error(
      "Missing Supabase environment variable(s): SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY",
    );
  }
  const client = createClient<Database>(url, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error || data.user?.id !== userId) throw new Error("كلمة المرور غير صحيحة");
}

export async function createPointApproval(input: {
  senderId: string;
  recipientId: string;
  points: number;
  purpose: "transfer" | "redemption";
}) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("point_transfer_approvals")
    .insert({
      sender_id: input.senderId,
      recipient_id: input.recipientId,
      points: input.points,
      purpose: input.purpose,
      expires_at: new Date(Date.now() + 2 * 60_000).toISOString(),
    })
    .select("id")
    .single();
  if (error || !data) throw new Error("تعذر إنشاء تأكيد العملية");
  return data.id;
}

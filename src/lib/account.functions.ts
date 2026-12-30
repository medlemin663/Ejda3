import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const getAccountData = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const [profile, roles, businesses, operations, loyalty, referrals, businessReferrals] =
      await Promise.all([
        supabase
          .from("profiles")
          .select(
            "id,full_name,phone,avatar_url,city,preferred_language,referral_code,terms_accepted_at",
          )
          .eq("id", userId)
          .single(),
        supabase.from("user_roles").select("id,role").eq("user_id", userId).order("created_at"),
        supabase
          .from("businesses")
          .select(
            "id,name,slug,business_type,description,city,phone,referral_code,verification_level,is_active,stores(id,name),services(id,name),rental_items(id,name),transport_companies(id)",
          )
          .eq("owner_id", userId)
          .order("created_at", { ascending: false })
          .limit(30),
        supabase
          .from("operations")
          .select(
            "id,reference,operation_type,amount_mru,status,created_at,businesses!operations_business_id_fkey(name)",
          )
          .eq("customer_id", userId)
          .order("created_at", { ascending: false })
          .limit(50),
        supabase
          .from("loyalty_accounts")
          .select("available_points,pending_points,redeemed_points")
          .eq("user_id", userId)
          .maybeSingle(),
        supabase
          .from("referrals")
          .select("id,status,created_at")
          .eq("referrer_id", userId)
          .order("created_at", { ascending: false })
          .limit(50),
        supabase
          .from("business_referrals")
          .select(
            "id,business_id,referral_code,status,created_at,businesses!business_referrals_business_id_fkey(name)",
          )
          .eq("referrer_id", userId)
          .order("created_at", { ascending: false })
          .limit(50),
      ]);
    const failure = [
      profile.error,
      roles.error,
      businesses.error,
      operations.error,
      loyalty.error,
      referrals.error,
      businessReferrals.error,
    ].find(Boolean);
    if (failure || !profile.data) throw new Error("تعذر تحميل بيانات حسابك");
    return {
      profile: profile.data,
      roles: roles.data ?? [],
      businesses: businesses.data ?? [],
      operations: operations.data ?? [],
      loyalty: loyalty.data,
      referrals: referrals.data ?? [],
      businessReferrals: businessReferrals.data ?? [],
    };
  });

import { Outlet, createFileRoute, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { hasVerifiedFactor, isAal2 } from "@/lib/mfa";

export const Route = createFileRoute("/_authenticated")({
  head: () => ({ meta: [{ name: "robots", content: "noindex,nofollow" }] }),
  ssr: false,
  beforeLoad: async ({ location }) => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) {
      throw redirect({ to: "/auth", search: { redirect: location.pathname } });
    }
    // Two-step gate: users with a verified factor must complete the second
    // step (AAL2) before entering protected pages. Users without any factor
    // pass through untouched, so nobody is locked out by this gate alone.
    try {
      const { data: aalData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (aalData && aalData.nextLevel === "aal2" && !isAal2(aalData.currentLevel)) {
        const { data: factors } = await supabase.auth.mfa.listFactors();
        if (hasVerifiedFactor(factors)) {
          throw redirect({ to: "/mfa-challenge" });
        }
      }
    } catch (caught) {
      // Re-throw router redirects; never block access on a checker hiccup.
      if (caught && typeof caught === "object" && "to" in caught) throw caught;
      console.error("[TIMINIT mfa gate]", caught);
    }
  },
  component: () => <Outlet />,
});

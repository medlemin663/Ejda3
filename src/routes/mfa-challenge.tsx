import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  friendlyMfaError,
  isAal2,
  isValidTotpCode,
  normalizeTotpCode,
  verifiedTotpFactor,
} from "@/lib/mfa";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/mfa-challenge")({
  head: () => ({
    meta: [
      { name: "robots", content: "noindex,nofollow" },
      { title: "التحقق بخطوتين | TIMINIT" },
      { name: "description", content: "أدخل رمز تطبيق المصادقة لإتمام تسجيل الدخول إلى TIMINIT." },
      { property: "og:title", content: "التحقق بخطوتين | TIMINIT" },
      { property: "og:description", content: "خطوة ثانية آمنة لإتمام تسجيل الدخول." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: MfaChallengePage,
});

function MfaChallengePage() {
  const navigate = useNavigate();
  const [checking, setChecking] = useState(true);
  const [factorId, setFactorId] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data: aalData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (cancelled) return;
      if (aalData && isAal2(aalData.currentLevel)) {
        await navigate({ to: "/account" });
        return;
      }
      const { data: factors } = await supabase.auth.mfa.listFactors();
      if (cancelled) return;
      const totp = verifiedTotpFactor(factors);
      if (!totp) {
        // Nothing to challenge against (no verified TOTP): do not trap the
        // user on this page.
        await navigate({ to: "/account" });
        return;
      }
      setFactorId(totp.id);
      setChecking(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [navigate]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!factorId) return;
    if (!isValidTotpCode(code)) {
      toast.error("أدخل رمز التحقق المكوّن من 6 أرقام الظاهر في تطبيق المصادقة");
      return;
    }
    setLoading(true);
    try {
      const { error } = await supabase.auth.mfa.challengeAndVerify({
        factorId,
        code: normalizeTotpCode(code),
      });
      if (error) throw error;
      toast.success("تم التحقق بنجاح");
      await navigate({ to: "/account" });
    } catch (error) {
      console.error("[TIMINIT mfa challenge]", error);
      toast.error(friendlyMfaError(error));
    } finally {
      setLoading(false);
    }
  }

  async function signOut() {
    await supabase.auth.signOut();
    await navigate({ to: "/auth" });
  }

  return (
    <div className="section-shell flex min-h-[70vh] items-center justify-center py-10">
      <form onSubmit={submit} className="surface-card w-full max-w-md rounded-3xl p-6 md:p-8">
        <h1 className="text-2xl font-extrabold">التحقق بخطوتين</h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          أدخل الرمز المكوّن من 6 أرقام الظاهر الآن في تطبيق المصادقة لإتمام تسجيل الدخول.
        </p>
        {checking ? (
          <p className="mt-5 rounded-xl bg-accent p-3 text-xs text-accent-foreground">
            جارٍ التحقق من حالة جلسة الدخول...
          </p>
        ) : (
          <>
            <div className="mt-6">
              <Label htmlFor="mfa-challenge-code">رمز تطبيق المصادقة</Label>
              <Input
                id="mfa-challenge-code"
                dir="ltr"
                required
                inputMode="numeric"
                pattern="[0-9 ]*"
                maxLength={7}
                autoComplete="one-time-code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="mt-2 h-11 text-left tracking-[.4em]"
                placeholder="000000"
              />
            </div>
            <Button type="submit" disabled={loading} className="mt-6 h-11 w-full">
              {loading ? "جارٍ التحقق..." : "تحقق وادخل"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={signOut}
              className="mt-2 h-11 w-full text-muted-foreground"
            >
              تسجيل الخروج
            </Button>
          </>
        )}
      </form>
    </div>
  );
}

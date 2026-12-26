import { useCallback, useEffect, useState } from "react";
import { Copy, KeyRound, ShieldCheck, ShieldOff } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  friendlyMfaError,
  hasVerifiedFactor,
  isValidTotpCode,
  normalizeTotpCode,
  verifiedTotpFactor,
} from "@/lib/mfa";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Phase = "idle" | "enrolling" | "verifying" | "done" | "challenge" | "busy";

interface TotpEnrollment {
  factorId: string;
  secret: string;
  qrCode: string;
  uri: string;
}

export function SecurityCard() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [verified, setVerified] = useState(false);
  const [factorId, setFactorId] = useState<string | null>(null);
  const [enrollment, setEnrollment] = useState<TotpEnrollment | null>(null);
  const [code, setCode] = useState("");
  const [disableCode, setDisableCode] = useState("");
  const [verifyingEnrollment, setVerifyingEnrollment] = useState(false);

  const refresh = useCallback(async () => {
    const { data, error } = await supabase.auth.mfa.listFactors();
    if (error) {
      console.error("[TIMINIT mfa listFactors]", error);
      return;
    }
    const totp = verifiedTotpFactor(data);
    setVerified(hasVerifiedFactor(data));
    setFactorId(totp?.id ?? null);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function startEnrollment() {
    setPhase("enrolling");
    try {
      const { data, error } = await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: "TIMINIT Authenticator",
      });
      if (error) throw error;
      const totp = data.totp;
      if (!totp) throw new Error("تعذر إنشاء عامل التحقق. حاول مجدداً.");
      setEnrollment({
        factorId: data.id,
        secret: totp.secret,
        qrCode: totp.qr_code,
        uri: totp.uri,
      });
      setCode("");
      setPhase("verifying");
    } catch (error) {
      console.error("[TIMINIT mfa enroll]", error);
      toast.error(friendlyMfaError(error));
      setPhase("idle");
    }
  }

  async function verifyEnrollment(event: React.FormEvent) {
    event.preventDefault();
    if (!enrollment) return;
    if (!isValidTotpCode(code)) {
      toast.error("أدخل رمز التحقق المكوّن من 6 أرقام الظاهر في تطبيق المصادقة");
      return;
    }
    setVerifyingEnrollment(true);
    try {
      const { data: challengeData, error: challengeError } = await supabase.auth.mfa.challenge({
        factorId: enrollment.factorId,
      });
      if (challengeError) throw challengeError;
      const { error } = await supabase.auth.mfa.verify({
        factorId: enrollment.factorId,
        challengeId: challengeData.id,
        code: normalizeTotpCode(code),
      });
      if (error) throw error;
      setEnrollment(null);
      setCode("");
      setPhase("done");
      await refresh();
      toast.success("تم تفعيل التحقق بخطوتين بنجاح");
    } catch (error) {
      console.error("[TIMINIT mfa verify enrollment]", error);
      toast.error(friendlyMfaError(error));
    } finally {
      setVerifyingEnrollment(false);
    }
  }

  async function copyText(value: string, label: string) {
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard API unavailable");
      await navigator.clipboard.writeText(value);
      toast.success(`تم نسخ ${label}`);
    } catch {
      toast.info("تعذر النسخ التلقائي؛ انسخ النص يدوياً");
    }
  }

  async function disableMfa(event: React.FormEvent) {
    event.preventDefault();
    if (!factorId) return;
    if (!isValidTotpCode(disableCode)) {
      toast.error("أدخل رمز التحقق الحالي المكوّن من 6 أرقام لإلغاء التحقق بخطوتين");
      return;
    }
    setPhase("busy");
    try {
      // Unenrolling a verified factor requires an AAL2 session, so prove the
      // second step first, then remove the factor.
      const { error: verifyError } = await supabase.auth.mfa.challengeAndVerify({
        factorId,
        code: normalizeTotpCode(disableCode),
      });
      if (verifyError) throw verifyError;
      const { error } = await supabase.auth.mfa.unenroll({ factorId });
      if (error) throw error;
      setDisableCode("");
      setPhase("idle");
      await refresh();
      toast.success("تم إلغاء التحقق بخطوتين");
    } catch (error) {
      console.error("[TIMINIT mfa disable]", error);
      toast.error(friendlyMfaError(error));
      setPhase("idle");
    }
  }

  return (
    <section className="surface-card rounded-2xl p-5" aria-label="أمان الحساب">
      <div className="flex items-center gap-2">
        <ShieldCheck className="size-5 text-primary" />
        <h2 className="font-extrabold">التحقق بخطوتين (تطبيق المصادقة)</h2>
      </div>
      <p className="mt-2 text-xs leading-6 text-muted-foreground">
        بعد تفعيل هذه الميزة، سيطلب النظام رمزاً إضافياً من تطبيق مثل Google Authenticator عند كل
        تسجيل دخول، إضافة إلى كلمة المرور. احفظ المفتاح السري في مكان آمن: ضياع الهاتف دونه قد يمنعك
        من الوصول الكامل لصلاحيات الحساب.
      </p>

      {verified && phase !== "done" && (
        <div className="mt-4 space-y-3">
          <p className="rounded-xl bg-accent p-3 text-xs leading-6 text-accent-foreground">
            التحقق بخطوتين مفعّل على حسابك. لإلغائه أدخل الرمز الحالي من تطبيق المصادقة.
          </p>
          <form onSubmit={disableMfa} className="flex flex-wrap items-end gap-2">
            <div className="min-w-44 flex-1">
              <Label htmlFor="mfa-disable-code">رمز التحقق الحالي</Label>
              <Input
                id="mfa-disable-code"
                dir="ltr"
                inputMode="numeric"
                pattern="[0-9 ]*"
                maxLength={7}
                autoComplete="one-time-code"
                value={disableCode}
                onChange={(e) => setDisableCode(e.target.value)}
                className="mt-2 h-11 text-left tracking-[.4em]"
                placeholder="000000"
              />
            </div>
            <Button type="submit" variant="outline" disabled={phase === "busy"}>
              <ShieldOff />
              {phase === "busy" ? "جارٍ التنفيذ..." : "إلغاء التحقق بخطوتين"}
            </Button>
          </form>
        </div>
      )}

      {!verified && phase === "idle" && (
        <div className="mt-4">
          <Button onClick={startEnrollment}>
            <KeyRound />
            تفعيل عبر تطبيق المصادقة
          </Button>
        </div>
      )}

      {phase === "enrolling" && (
        <p className="mt-4 text-xs text-muted-foreground">جارٍ تجهيز رمز التفعيل...</p>
      )}

      {enrollment && phase === "verifying" && (
        <form onSubmit={verifyEnrollment} className="mt-4 space-y-4">
          <div className="grid gap-4 sm:grid-cols-[180px_1fr]">
            {enrollment.qrCode && (
              <img
                src={enrollment.qrCode}
                alt="رمز QR لإعداد تطبيق المصادقة"
                className="h-44 w-44 rounded-xl bg-white p-2"
              />
            )}
            <div className="space-y-2">
              <p className="text-xs leading-6 text-muted-foreground">
                امسح رمز QR بتطبيق المصادقة، أو أدخل المفتاح السري يدوياً:
              </p>
              <div className="flex items-center gap-2">
                <code
                  dir="ltr"
                  className="break-all rounded-lg bg-muted px-3 py-2 text-left text-xs font-bold"
                >
                  {enrollment.secret}
                </code>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => copyText(enrollment.secret, "المفتاح السري")}
                >
                  <Copy className="size-4" />
                  نسخ
                </Button>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-auto p-0 text-xs text-primary underline"
                onClick={() => copyText(enrollment.uri, "رابط الإعداد")}
              >
                نسخ رابط الإعداد (otpauth)
              </Button>
            </div>
          </div>
          <div>
            <Label htmlFor="mfa-enroll-code">رمز التحقق من التطبيق</Label>
            <Input
              id="mfa-enroll-code"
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
          <Button type="submit" disabled={verifyingEnrollment}>
            {verifyingEnrollment ? "جارٍ التحقق..." : "تأكيد التفعيل"}
          </Button>
        </form>
      )}

      {phase === "done" && (
        <p className="mt-4 rounded-xl bg-accent p-3 text-xs leading-6 text-accent-foreground">
          تم تفعيل التحقق بخطوتين. من الآن سيُطلب منك رمز التطبيق عند تسجيل الدخول. حدّث الصفحة لإدارة
          الإعداد أو إلغائه.
        </p>
      )}
    </section>
  );
}

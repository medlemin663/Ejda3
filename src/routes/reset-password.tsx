import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { friendlyAuthError, validatePasswordStrength } from "@/lib/auth-errors";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { name: "robots", content: "noindex,nofollow" },
      { title: "تعيين كلمة مرور جديدة | TIMINIT" },
      { name: "description", content: "عيّن كلمة مرور جديدة وآمنة لحساب TIMINIT." },
      { property: "og:title", content: "استعادة حساب TIMINIT" },
      { property: "og:description", content: "تعيين كلمة مرور جديدة بعد رابط الاستعادة." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ResetPasswordPage,
});

type Status = "checking" | "ready" | "invalid" | "done";

function ResetPasswordPage() {
  const [status, setStatus] = useState<Status>("checking");
  const [invalidReason, setInvalidReason] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const readyRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    const markReady = () => {
      readyRef.current = true;
      if (!cancelled) setStatus((current) => (current === "done" ? current : "ready"));
    };
    const markInvalid = (reason: string) => {
      if (cancelled || readyRef.current) return;
      setInvalidReason(reason);
      setStatus("invalid");
    };

    // Implicit-flow recovery links emit PASSWORD_RECOVERY once the session
    // from the URL hash has been established.
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") markReady();
    });

    const params = new URLSearchParams(window.location.search);
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const hashError = hash.get("error_description") || hash.get("error");
    if (hashError) {
      markInvalid(
        "انتهت صلاحية رابط الاستعادة أو كان مستخدماً من قبل. اطلب رابطاً جديداً من صفحة تسجيل الدخول.",
      );
    }

    // PKCE-flow recovery links arrive with a ?code= parameter that must be
    // exchanged for a session before the password can be updated.
    const code = params.get("code");
    if (code) {
      supabase.auth
        .exchangeCodeForSession(code)
        .then(({ error }) => {
          window.history.replaceState({}, "", window.location.pathname);
          if (cancelled) return;
          if (error) markInvalid(friendlyAuthError(error));
          else markReady();
        })
        .catch(() => {
          if (!cancelled)
            markInvalid("تعذر التحقق من رابط الاستعادة. اطلب رابطاً جديداً ثم حاول مجدداً.");
        });
    } else if (hash.get("type") === "recovery") {
      markReady();
    }

    const timer = window.setTimeout(() => {
      markInvalid(
        "انتهت صلاحية رابط الاستعادة أو فُتح من متصفح مختلف. اطلب رابطاً جديداً ثم افتحه في نفس المتصفح الذي طلبته منه.",
      );
    }, 6000);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      data.subscription.unsubscribe();
    };
  }, []);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const problem = validatePasswordStrength(password);
    if (problem) {
      toast.error(problem);
      return;
    }
    if (password !== confirm) {
      toast.error("كلمتا المرور غير متطابقتين");
      return;
    }
    setLoading(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      setPassword("");
      setConfirm("");
      setStatus("done");
      toast.success("تم تحديث كلمة المرور بنجاح");
    } catch (error) {
      console.error("[TIMINIT password reset]", error);
      toast.error(friendlyAuthError(error));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="section-shell flex min-h-[70vh] items-center justify-center py-10">
      <form onSubmit={submit} className="surface-card w-full max-w-md rounded-3xl p-6 md:p-8">
        <h1 className="text-2xl font-extrabold">كلمة مرور جديدة</h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          اختر كلمة قوية من 8 أحرف على الأقل، مع حرف ورقم. لا نطلب كلمة المرور الحالية في صفحة
          الاستعادة.
        </p>

        {status === "checking" && (
          <p className="mt-5 rounded-xl bg-accent p-3 text-xs leading-6 text-accent-foreground">
            جارٍ التحقق من رابط الاستعادة... افتح هذه الصفحة من الرابط الذي وصل إلى بريدك.
          </p>
        )}

        {status === "invalid" && (
          <div className="mt-5 space-y-3">
            <p className="rounded-xl bg-destructive/10 p-3 text-xs leading-6 text-destructive">
              {invalidReason || "رابط الاستعادة غير صالح. اطلب رابطاً جديداً من صفحة تسجيل الدخول."}
            </p>
            <Button asChild variant="outline" className="h-11 w-full">
              <Link to="/auth">طلب رابط استعادة جديد</Link>
            </Button>
          </div>
        )}

        {status === "done" && (
          <div className="mt-5 space-y-3">
            <p className="rounded-xl bg-accent p-3 text-xs leading-6 text-accent-foreground">
              تم تحديث كلمة المرور بنجاح. أصبح بإمكانك تسجيل الدخول بالكلمة الجديدة في أي جهاز.
            </p>
            <Button
              type="button"
              className="h-11 w-full"
              onClick={() => navigate({ to: "/account" })}
            >
              الذهاب إلى حسابي
            </Button>
          </div>
        )}

        {status === "ready" && (
          <>
            <div className="mt-6">
              <Label htmlFor="new-password">كلمة المرور الجديدة</Label>
              <div className="relative mt-2">
                <Input
                  id="new-password"
                  type={showPassword ? "text" : "password"}
                  minLength={8}
                  required
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-11 pl-11"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute left-3 top-3 text-muted-foreground"
                  aria-label={showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
                >
                  {showPassword ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
                </button>
              </div>
            </div>
            <div className="mt-4">
              <Label htmlFor="confirm-password">تأكيد كلمة المرور</Label>
              <Input
                id="confirm-password"
                type={showPassword ? "text" : "password"}
                minLength={8}
                required
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                className="mt-2 h-11"
              />
            </div>
            <Button disabled={loading} className="mt-6 h-11 w-full">
              {loading ? "جارٍ الحفظ..." : "حفظ كلمة المرور"}
            </Button>
          </>
        )}
      </form>
    </div>
  );
}

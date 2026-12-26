import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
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

function ResetPasswordPage() {
  const [ready, setReady] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setReady(true);
    });
    const hashParams = new URLSearchParams(window.location.hash.slice(1));
    const searchParams = new URLSearchParams(window.location.search);
    const isRecoveryCallback =
      hashParams.get("type") === "recovery" || searchParams.has("code");
    if (hashParams.get("error") || searchParams.get("error")) {
      toast.error("رابط الاستعادة غير صالح أو انتهت صلاحيته. اطلب رابطاً جديداً.");
    } else if (isRecoveryCallback) {
      // Supabase processes the recovery callback during client initialization.
      // Never enable password changes merely because an ordinary session exists.
      void supabase.auth.getSession().then(({ data: current, error }) => {
        if (!error && current.session) setReady(true);
        else toast.error("تعذر التحقق من رابط الاستعادة. اطلب رابطاً جديداً.");
      });
    }
    return () => data.subscription.unsubscribe();
  }, []);
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (password !== confirm) {
      toast.error("كلمتا المرور غير متطابقتين");
      return;
    }
    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (error) {
      toast.error(
        error.code === "same_password"
          ? "اختر كلمة مرور مختلفة عن السابقة"
          : error.code === "weak_password"
            ? "كلمة المرور ضعيفة، اختر كلمة أقوى"
            : error.message,
      );
      return;
    }
    toast.success("تم تحديث كلمة المرور");
    navigate({ to: "/account" });
  }
  return (
    <div className="section-shell flex min-h-[70vh] items-center justify-center py-10">
      <form onSubmit={submit} className="surface-card w-full max-w-md rounded-3xl p-6 md:p-8">
        <h1 className="text-2xl font-extrabold">كلمة مرور جديدة</h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          اختر كلمة قوية من 8 أحرف على الأقل. لا نطلب كلمة المرور الحالية في صفحة الاستعادة.
        </p>
        {!ready && (
          <p className="mt-5 rounded-xl bg-accent p-3 text-xs text-accent-foreground">
            افتح هذه الصفحة من رابط الاستعادة الذي وصل إلى بريدك.
          </p>
        )}
        <div className="mt-6">
          <Label htmlFor="new-password">كلمة المرور الجديدة</Label>
          <Input
            id="new-password"
            type="password"
            minLength={8}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-2 h-11"
          />
        </div>
        <div className="mt-4">
          <Label htmlFor="confirm-password">تأكيد كلمة المرور</Label>
          <Input
            id="confirm-password"
            type="password"
            minLength={8}
            required
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            className="mt-2 h-11"
          />
        </div>
        <Button disabled={!ready || loading} className="mt-6 h-11 w-full">
          {loading ? "جارٍ الحفظ..." : "حفظ كلمة المرور"}
        </Button>
      </form>
    </div>
  );
}

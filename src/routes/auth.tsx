import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { z } from "zod";
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  Phone,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { applyArabicValidation, clearArabicValidation } from "@/lib/ejda3-ar-utils";
import {
  friendlyAuthError,
  isValidMauritanianPhone,
  normalizeMauritanianPhone,
  validatePasswordStrength,
} from "@/lib/auth-errors";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export const Route = createFileRoute("/auth")({
  validateSearch: z.object({
    // Reject protocol-relative ("//host") and backslash ("/\host") targets so
    // a crafted link can never bounce a freshly signed-in user off-site.
    redirect: z
      .string()
      .regex(/^\/(?![/\\])/)
      .optional()
      .catch("/account"),
    ref: z.string().max(20).optional(),
  }),
  head: () => ({
    meta: [
      { name: "robots", content: "noindex,nofollow" },
      { title: "الدخول أو إنشاء حساب | TIMINIT" },
      {
        name: "description",
        content: "أنشئ حساب TIMINIT الموحد أو سجّل الدخول لإدارة طلباتك وحجوزاتك وأعمالك.",
      },
      { property: "og:title", content: "حسابك في TIMINIT" },
      { property: "og:description", content: "حساب واحد لكل خدماتك وأعمالك." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AuthPage,
});

// Google OAuth and phone OTP need external provider credentials (Google
// client secret, SMS/WhatsApp provider) configured in Supabase before they
// can work end-to-end. Keep the entry points visible and functional, but
// label them honestly so users are not misled into thinking they are live.
const EXTERNAL_AUTH_PENDING_LABEL = "قيد التفعيل";

type Mode = "login" | "signup" | "phone" | "forgot";

function AuthPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>("login");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [forgotSent, setForgotSent] = useState(false);
  const [phoneChannel, setPhoneChannel] = useState<"sms" | "whatsapp">("whatsapp");
  const [form, setForm] = useState({
    fullName: "",
    email: "",
    phone: "+222",
    city: "نواكشوط",
    password: "",
    otp: "",
    terms: false,
  });
  // Only same-origin absolute paths are honored; anything else falls back to
  // the account page so a crafted link can never bounce users off-site.
  const rawDestination = search.redirect || "/account";
  const destination =
    rawDestination.startsWith("/") &&
    !rawDestination.startsWith("//") &&
    !rawDestination.startsWith("/\\")
      ? rawDestination
      : "/account";
  const update = (key: string, value: string | boolean) =>
    setForm((old) => ({ ...old, [key]: value }));

  function switchMode(next: Mode) {
    setMode(next);
    setOtpSent(false);
    setForgotSent(false);
  }

  async function signInWithGoogle() {
    setLoading(true);
    try {
      const redirectTo = new URL(destination, window.location.origin).toString();
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo },
      });
      if (error) throw error;
    } catch (error) {
      toast.error(friendlyAuthError(error));
      setLoading(false);
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    const phone = normalizeMauritanianPhone(form.phone);
    const email = form.email.trim().toLowerCase();
    try {
      if (mode === "signup") {
        if (!form.terms) throw new Error("يجب الموافقة على الشروط وسياسة الخصوصية");
        if (!isValidMauritanianPhone(phone))
          throw new Error("أدخل رقماً موريتانياً صحيحاً مكوّناً من 8 أرقام بعد +222");
        const passwordProblem = validatePasswordStrength(form.password);
        if (passwordProblem) throw new Error(passwordProblem);
        const { data, error } = await supabase.auth.signUp({
          email,
          password: form.password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth?redirect=${encodeURIComponent(destination)}`,
            data: {
              full_name: form.fullName,
              city: form.city,
              phone,
              terms_accepted: true,
              referral_code: search.ref || "",
            },
          },
        });
        if (error) throw error;
        // Supabase returns a user with no identities when the email is
        // already registered (obfuscated duplicate), so surface that clearly
        // instead of a misleading "check your email" success message.
        if (data.user?.identities?.length === 0) {
          switchMode("login");
          throw new Error("هذا البريد مسجّل مسبقاً. سجّل الدخول أو استخدم «نسيت كلمة المرور».");
        }
        if (!data.session) {
          toast.success("تم إنشاء حسابك. راجع بريدك لتأكيد الحساب ثم سجّل الدخول.");
          switchMode("login");
          return;
        }
      } else if (mode === "login") {
        if (!form.password) throw new Error("أدخل كلمة المرور");
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password: form.password,
        });
        if (error) throw error;
      } else if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) throw error;
        toast.success("إذا كان البريد مسجلاً، ستصلك رسالة استعادة كلمة المرور");
        setForgotSent(true);
        setForm((old) => ({ ...old, password: "" }));
        return;
      } else if (mode === "phone") {
        if (!otpSent) {
          if (!isValidMauritanianPhone(phone))
            throw new Error("أدخل رقماً موريتانياً صحيحاً مكوّناً من 8 أرقام بعد +222");
          const { error } = await supabase.auth.signInWithOtp({
            phone,
            options: {
              shouldCreateUser: false,
              channel: phoneChannel,
              data: { full_name: form.fullName, city: form.city, terms_accepted: form.terms },
            },
          });
          if (error) throw error;
          setOtpSent(true);
          toast.success("أُرسل رمز التحقق إلى هاتفك");
          return;
        }
        if (!/^\d{6}$/.test(form.otp)) throw new Error("أدخل رمز التحقق المكوّن من 6 أرقام");
        const { error } = await supabase.auth.verifyOtp({
          phone,
          token: form.otp,
          type: "sms",
        });
        if (error) throw error;
      }
      toast.success(mode === "signup" ? "مرحباً بك في TIMINIT" : "تم تسجيل الدخول بنجاح");
      await navigate({ to: destination });
    } catch (error) {
      console.error("[TIMINIT auth]", error);
      toast.error(
        error instanceof Error && !("code" in error)
          ? error.message
          : friendlyAuthError(error, phoneChannel),
      );
    } finally {
      setLoading(false);
    }
  }

  const titles: Record<Mode, [string, string]> = {
    login: ["مرحباً بعودتك", "سجّل الدخول لمتابعة عملياتك وحجوزاتك"],
    signup: ["أنشئ حسابك الموحد", "حساب واحد للسوق والخدمات والتأجير والنقل"],
    phone: [
      "الدخول برقم الهاتف",
      `سنرسل رمز التحقق عبر ${phoneChannel === "whatsapp" ? "WhatsApp" : "SMS"}`,
    ],
    forgot: ["استعادة كلمة المرور", "سنرسل رابطاً آمناً إلى بريدك الإلكتروني"],
  };
  return (
    <div className="section-shell grid min-h-[calc(100vh-74px)] gap-10 py-8 lg:grid-cols-[.85fr_1.15fr] lg:items-center lg:py-14">
      <div className="hidden overflow-hidden rounded-3xl bg-primary p-10 text-primary-foreground lg:block">
        <span className="inline-flex items-center gap-2 rounded-full bg-primary-foreground/10 px-3 py-1.5 text-xs font-bold">
          <ShieldCheck className="size-4 text-sun" />
          هوية موحدة وآمنة
        </span>
        <h2 className="mt-8 text-4xl font-extrabold leading-[1.4]">
          حساب واحد.
          <br />
          كل إمكانياتك.
        </h2>
        <p className="mt-5 leading-8 text-primary-foreground/75">
          تحوّل بين أدوارك، أدر أكثر من نشاط، وتابع كل عملياتك دون إنشاء حساب جديد.
        </p>
        <div className="mt-10 space-y-4">
          {["ملف شخصي وتفضيلاتك", "أدوار مستقلة وصلاحيات واضحة", "سجل موحد للطلبات والحجوزات"].map(
            (item) => (
              <div key={item} className="flex items-center gap-3 text-sm font-semibold">
                <CheckCircle2 className="size-5 text-sun" />
                {item}
              </div>
            ),
          )}
        </div>
      </div>
      <div className="mx-auto w-full max-w-md">
        <div>
          <p className="text-sm font-bold text-primary">TIMINIT</p>
          <h1 className="mt-2 text-3xl font-extrabold">{titles[mode][0]}</h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{titles[mode][1]}</p>
        </div>
        <div className="mt-6 grid grid-cols-2 rounded-xl bg-muted p-1">
          <button
            onClick={() => switchMode("login")}
            className={`rounded-lg py-2.5 text-sm font-bold ${mode !== "signup" ? "bg-card shadow-sm" : "text-muted-foreground"}`}
          >
            تسجيل الدخول
          </button>
          <button
            onClick={() => switchMode("signup")}
            className={`rounded-lg py-2.5 text-sm font-bold ${mode === "signup" ? "bg-card shadow-sm" : "text-muted-foreground"}`}
          >
            حساب جديد
          </button>
        </div>
        {mode !== "signup" && (
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button
              onClick={() => switchMode("login")}
              className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-bold ${mode === "login" || mode === "forgot" ? "border-primary text-primary" : ""}`}
            >
              <Mail className="size-4" />
              البريد الإلكتروني
            </button>
            <button
              onClick={() => switchMode("phone")}
              className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-bold ${mode === "phone" ? "border-primary text-primary" : ""}`}
            >
              <Phone className="size-4" />
              رقم الهاتف
              <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-bold text-muted-foreground">
                {EXTERNAL_AUTH_PENDING_LABEL}
              </span>
            </button>
          </div>
        )}
        {mode !== "forgot" && (
          <div className="mt-5">
            <div className="mb-3 flex items-center gap-3 text-xs text-muted-foreground">
              <span className="h-px flex-1 bg-border" />
              <span>أو تابع باستخدام</span>
              <span className="h-px flex-1 bg-border" />
            </div>
            <Button
              type="button"
              variant="outline"
              disabled={loading}
              onClick={signInWithGoogle}
              className="h-11 w-full rounded-xl"
            >
              <span aria-hidden="true" className="mr-2 text-lg font-extrabold text-blue-600">
                G
              </span>
              Google
              <span className="mr-2 rounded-full bg-muted px-2 py-0.5 text-[10px] font-bold text-muted-foreground">
                {EXTERNAL_AUTH_PENDING_LABEL}
              </span>
            </Button>
            <p className="mt-2 text-center text-[11px] leading-5 text-muted-foreground">
              الدخول عبر Google {EXTERNAL_AUTH_PENDING_LABEL} — يحتاج إعداد مزوّد خارجي في Supabase.
              استخدم البريد الإلكتروني وكلمة المرور في الوقت الحالي.
            </p>
          </div>
        )}
        <form onSubmit={submit} className="mt-6 space-y-4">
          {mode === "signup" && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="fullName">الاسم الكامل</Label>
                <Input
                  id="fullName"
                  required
                  minLength={2}
                  maxLength={100}
                  value={form.fullName}
                  onInvalid={(event) => applyArabicValidation(event, "الاسم الكامل")}
                  onInput={clearArabicValidation}
                  onChange={(e) => update("fullName", e.target.value)}
                  className="mt-2 h-11"
                  placeholder="مثال: محمد عبد الله"
                />
              </div>
              <div>
                <Label htmlFor="city">المدينة</Label>
                <Select value={form.city} onValueChange={(value) => update("city", value)}>
                  <SelectTrigger className="mt-2 h-11">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[
                      "نواكشوط",
                      "نواذيبو",
                      "روصو",
                      "كيهيدي",
                      "الزويرات",
                      "أطار",
                      "النعمة",
                      "كيفة",
                      "ألاك",
                      "تجكجة",
                    ].map((city) => (
                      <SelectItem key={city} value={city}>
                        {city}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}
          {mode === "phone" ? (
            <>
              <div>
                <Label htmlFor="phone">رقم الهاتف الموريتاني</Label>
                <Input
                  id="phone"
                  dir="ltr"
                  required
                  value={form.phone}
                  onInvalid={(event) => applyArabicValidation(event, "رقم الهاتف")}
                  onInput={clearArabicValidation}
                  onChange={(e) => update("phone", e.target.value)}
                  className="mt-2 h-11 text-left"
                  placeholder="+222XXXXXXXX"
                  disabled={otpSent}
                />
              </div>
              {otpSent && (
                <div>
                  <Label htmlFor="otp">رمز التحقق</Label>
                  <Input
                    id="otp"
                    dir="ltr"
                    required
                    inputMode="numeric"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    value={form.otp}
                    onInvalid={(event) => applyArabicValidation(event, "رمز التحقق")}
                    onInput={clearArabicValidation}
                    onChange={(e) => update("otp", e.target.value)}
                    className="mt-2 h-11 text-left tracking-[.5em]"
                    placeholder="000000"
                  />
                </div>
              )}
              <div
                className="grid grid-cols-2 gap-2"
                role="group"
                aria-label="طريقة إرسال رمز التحقق"
              >
                {(["sms", "whatsapp"] as const).map((channel) => (
                  <button
                    key={channel}
                    type="button"
                    disabled={otpSent || loading}
                    onClick={() => setPhoneChannel(channel)}
                    aria-pressed={phoneChannel === channel}
                    className={`rounded-xl border py-2.5 text-sm font-bold ${phoneChannel === channel ? "border-primary bg-primary/5 text-primary" : "text-muted-foreground"}`}
                  >
                    {channel === "sms" ? "SMS" : "WhatsApp"}
                  </button>
                ))}
              </div>
              <p className="rounded-xl bg-accent p-3 text-xs leading-6 text-accent-foreground">
                سيُرسل الرمز عبر {phoneChannel === "whatsapp" ? "WhatsApp" : "SMS"}. يجب إعداد مزوّد
                الهاتف والقناة المختارة في Supabase. هذه القناة {EXTERNAL_AUTH_PENDING_LABEL} حالياً
                — الدخول بالبريد الإلكتروني وكلمة المرور متاح الآن.
              </p>
            </>
          ) : (
            <div>
              <Label htmlFor="email">البريد الإلكتروني</Label>
              <Input
                id="email"
                dir="ltr"
                type="email"
                required
                value={form.email}
                onInvalid={(event) => applyArabicValidation(event, "البريد الإلكتروني")}
                onInput={clearArabicValidation}
                onChange={(e) => update("email", e.target.value)}
                className="mt-2 h-11 text-left"
                placeholder="name@example.com"
              />
            </div>
          )}
          {(mode === "login" || mode === "signup") && (
            <div>
              <div className="flex items-center justify-between">
                <Label htmlFor="password">كلمة المرور</Label>
                {mode === "login" && (
                  <button
                    type="button"
                    onClick={() => switchMode("forgot")}
                    className="text-xs font-bold text-primary"
                  >
                    نسيت كلمة المرور؟
                  </button>
                )}
              </div>
              <div className="relative mt-2">
                <Input
                  id="password"
                  dir="ltr"
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={mode === "signup" ? 8 : undefined}
                  value={form.password}
                  onInvalid={(event) => applyArabicValidation(event, "كلمة المرور")}
                  onInput={clearArabicValidation}
                  onChange={(e) => update("password", e.target.value)}
                  className="h-11 pl-11 text-left"
                  placeholder="8 أحرف على الأقل"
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
          )}
          {mode === "signup" && (
            <div>
              <Label htmlFor="signupPhone">رقم الهاتف الموريتاني</Label>
              <Input
                id="signupPhone"
                dir="ltr"
                required
                value={form.phone}
                onInvalid={(event) => applyArabicValidation(event, "رقم الهاتف")}
                onInput={clearArabicValidation}
                onChange={(e) => update("phone", e.target.value)}
                className="mt-2 h-11 text-left"
                placeholder="+222XXXXXXXX"
              />
              <p className="mt-1.5 text-[11px] text-muted-foreground">
                يُحفظ في ملفك. أدخل الرقم بصيغة دولية صحيحة مثل +222XXXXXXXX.
              </p>
            </div>
          )}
          {mode === "signup" && (
            <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-muted p-3 text-xs leading-6">
              <input
                type="checkbox"
                checked={form.terms}
                onChange={(e) => update("terms", e.target.checked)}
                className="mt-1.5 accent-[#0D5F3C]"
              />
              <span>
                أوافق على{" "}
                <a href="/legal" className="font-bold text-primary underline">
                  شروط الاستخدام وسياسة الخصوصية
                </a>{" "}
                وسياسات السوق والولاء.
              </span>
            </label>
          )}
          <Button type="submit" size="lg" disabled={loading} className="h-12 w-full rounded-xl">
            {loading
              ? "جارٍ التنفيذ..."
              : mode === "signup"
                ? "إنشاء حسابي"
                : mode === "forgot"
                  ? "إرسال رابط الاستعادة"
                  : mode === "phone"
                    ? otpSent
                      ? "تحقق وادخل"
                      : "إرسال رمز التحقق"
                    : "تسجيل الدخول"}
            <ArrowLeft />
          </Button>
          {mode === "forgot" && forgotSent && (
            <div className="space-y-2 rounded-xl bg-accent p-3 text-xs leading-6 text-accent-foreground">
              <p>
                إذا كان هذا البريد مسجلاً، ستجد رسالة الاستعادة في صندوق الوارد أو البريد غير المرغوب
                فيه. افتح الرابط في نفس المتصفح الذي طلبته منه.
              </p>
              <button
                type="button"
                onClick={() => switchMode("login")}
                className="font-bold text-primary underline"
              >
                العودة إلى تسجيل الدخول
              </button>
            </div>
          )}
        </form>
        <p className="mt-6 flex items-center justify-center gap-2 text-center text-[11px] text-muted-foreground">
          <LockKeyhole className="size-4" />
          بيانات الدخول محمية ولا تُعرض لأي مستخدم آخر.
        </p>
      </div>
    </div>
  );
}

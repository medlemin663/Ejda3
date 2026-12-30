import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Building2,
  CalendarClock,
  ChevronLeft,
  CircleUserRound,
  Copy,
  Bell,
  Gift,
  FileDown,
  Headphones,
  LogOut,
  MapPin,
  ShieldCheck,
  ListOrdered,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { accountQuery } from "@/lib/queries";
import { buildOperationsCsv } from "@/lib/operations-export";
import { friendlyAuthError, validatePasswordStrength } from "@/lib/auth-errors";
import { formatDate, formatMRU, operationLabels, statusLabels } from "@/lib/format";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { EmptyState } from "@/components/EmptyState";
import { SecurityCard } from "@/components/SecurityCard";

export const Route = createFileRoute("/_authenticated/account")({
  loader: ({ context }) => context.queryClient.ensureQueryData(accountQuery()),
  head: () => ({
    meta: [
      { title: "حسابي وعملياتي | TIMINIT" },
      {
        name: "description",
        content: "إدارة الملف الشخصي والأدوار والأنشطة والطلبات والحجوزات ونقاط الولاء في TIMINIT.",
      },
      { property: "og:title", content: "حسابي في TIMINIT" },
      { property: "og:description", content: "كل عملياتك وأنشطتك من حساب واحد." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AccountPage,
});

function AccountPage() {
  const { data } = useSuspenseQuery(accountQuery());
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [editingProfile, setEditingProfile] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileForm, setProfileForm] = useState({
    fullName: data.profile.full_name ?? "",
    city: data.profile.city ?? "",
    preferredLanguage: data.profile.preferred_language ?? "ar",
  });
  const [changingPassword, setChangingPassword] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordForm, setPasswordForm] = useState({
    current: "",
    next: "",
    confirm: "",
  });
  const isPlatformAdmin = data.roles.some(
    (item) => item.role === "platform_admin" || item.role === "super_admin",
  );
  const canModerateSupport = data.roles.some(
    (item) => item.role === "moderator_support" || item.role === "super_admin",
  );
  async function saveProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fullName = profileForm.fullName.trim();
    const city = profileForm.city.trim();
    if (fullName.length < 2 || fullName.length > 100) {
      toast.error("يجب أن يتراوح الاسم الكامل بين حرفين و100 حرف");
      return;
    }
    if (city.length > 80) {
      toast.error("اسم المدينة طويل جداً");
      return;
    }
    setSavingProfile(true);
    try {
      const { error } = await supabase
        .from("profiles")
        .update({
          full_name: fullName,
          city,
          preferred_language: profileForm.preferredLanguage as "ar" | "fr" | "en",
        })
        .eq("id", data.profile.id);
      if (error) throw error;
      await queryClient.invalidateQueries({ queryKey: ["account"] });
      setEditingProfile(false);
      toast.success("تم تحديث بيانات ملفك الشخصي");
    } catch (error) {
      console.error("[TIMINIT profile update]", error);
      toast.error("تعذر حفظ الملف الشخصي. تحقق من البيانات والاتصال ثم حاول مجدداً.");
    } finally {
      setSavingProfile(false);
    }
  }
  function exportOperations() {
    if (data.operations.length === 0) {
      toast.info("لا توجد عمليات لتصديرها");
      return;
    }
    try {
      const csv = buildOperationsCsv(
        data.operations.map((operation) => ({
          reference: operation.reference,
          operationType: operationLabels[operation.operation_type] ?? operation.operation_type,
          businessName: operation.businesses?.name ?? "",
          status: statusLabels[operation.status] ?? operation.status,
          createdAt: formatDate(operation.created_at),
          amountMru: operation.amount_mru,
        })),
      );
      const blob = new Blob(["\\uFEFF", csv], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `timinit-operations-${new Date().toISOString().slice(0, 10)}.csv`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast.success("تم تجهيز سجل العمليات للتنزيل");
    } catch (error) {
      console.error("[TIMINIT operations export]", error);
      toast.error("تعذر تصدير سجل العمليات. حاول مجدداً.");
    }
  }
  async function logout() {
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      queryClient.clear();
      await navigate({ to: "/" });
    } catch (error) {
      console.error("[TIMINIT account logout]", error);
      toast.error("تعذر تسجيل الخروج. تحقق من الاتصال وحاول مرة أخرى.");
    }
  }
  async function changePassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const problem = validatePasswordStrength(passwordForm.next);
    if (problem) {
      toast.error(problem);
      return;
    }
    if (passwordForm.next !== passwordForm.confirm) {
      toast.error("كلمتا المرور الجديدتان غير متطابقتين");
      return;
    }
    if (passwordForm.next === passwordForm.current) {
      toast.error("كلمة المرور الجديدة مطابقة للحالية. اختر كلمة مرور مختلفة.");
      return;
    }
    setSavingPassword(true);
    try {
      // Re-verify the current password before changing it, so a stolen open
      // session alone cannot silently take over the account password.
      const { data: userData } = await supabase.auth.getUser();
      const email = userData.user?.email;
      if (!email) throw new Error("session_not_found");
      const { error: verifyError } = await supabase.auth.signInWithPassword({
        email,
        password: passwordForm.current,
      });
      if (verifyError) throw verifyError;
      const { error } = await supabase.auth.updateUser({ password: passwordForm.next });
      if (error) throw error;
      setPasswordForm({ current: "", next: "", confirm: "" });
      setChangingPassword(false);
      toast.success("تم تغيير كلمة المرور بنجاح");
    } catch (error) {
      console.error("[TIMINIT password change]", error);
      toast.error(friendlyAuthError(error));
    } finally {
      setSavingPassword(false);
    }
  }
  async function copyReferral() {
    const referralUrl = `${window.location.origin}/auth?ref=${encodeURIComponent(data.profile.referral_code)}`;
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard API unavailable");
      await navigator.clipboard.writeText(referralUrl);
      toast.success("تم نسخ رابط الدعوة");
    } catch {
      const field = document.createElement("textarea");
      field.value = referralUrl;
      field.setAttribute("readonly", "");
      field.style.position = "fixed";
      field.style.opacity = "0";
      document.body.appendChild(field);
      field.select();
      const copied = document.execCommand("copy");
      field.remove();
      if (copied) toast.success("تم نسخ رابط الدعوة");
      else toast.info("تعذر النسخ التلقائي؛ حاول من متصفح آخر");
    }
  }
  return (
    <div className="section-shell py-8 md:py-10">
      <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
        <div className="flex items-center gap-4">
          <span className="grid size-16 place-items-center rounded-2xl bg-secondary text-secondary-foreground">
            <CircleUserRound className="size-8" />
          </span>
          <div>
            <p className="text-xs font-bold text-primary">حساب TIMINIT الموحد</p>
            <h1 className="mt-1 text-2xl font-extrabold">{data.profile.full_name || "مرحباً بك"}</h1>
            <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
              <MapPin className="size-3.5" />
              {data.profile.city || "أضف مدينتك"}
              <span>·</span>
              <span dir="ltr">{data.profile.phone}</span>
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setEditingProfile((value) => !value)}>
            {editingProfile ? "إغلاق التعديل" : "تعديل الملف الشخصي"}
          </Button>
          <Button variant="outline" onClick={() => setChangingPassword((value) => !value)}>
            {changingPassword ? "إغلاق تغيير كلمة المرور" : "تغيير كلمة المرور"}
          </Button>
          <Button variant="outline" onClick={logout}>
            <LogOut />
            تسجيل الخروج
          </Button>
        </div>
      </div>
      {changingPassword && (
        <form
          onSubmit={changePassword}
          className="surface-card mt-6 grid gap-4 rounded-2xl p-5 sm:grid-cols-2"
        >
          <div>
            <Label htmlFor="current-password">كلمة المرور الحالية</Label>
            <Input
              id="current-password"
              type="password"
              required
              autoComplete="current-password"
              value={passwordForm.current}
              onChange={(event) =>
                setPasswordForm((current) => ({ ...current, current: event.target.value }))
              }
              className="mt-2"
            />
          </div>
          <div>
            <Label htmlFor="next-password">كلمة المرور الجديدة</Label>
            <Input
              id="next-password"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={passwordForm.next}
              onChange={(event) =>
                setPasswordForm((current) => ({ ...current, next: event.target.value }))
              }
              className="mt-2"
              placeholder="8 أحرف على الأقل مع حرف ورقم"
            />
          </div>
          <div>
            <Label htmlFor="confirm-next-password">تأكيد كلمة المرور الجديدة</Label>
            <Input
              id="confirm-next-password"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={passwordForm.confirm}
              onChange={(event) =>
                setPasswordForm((current) => ({ ...current, confirm: event.target.value }))
              }
              className="mt-2"
            />
          </div>
          <div className="flex items-end gap-2">
            <Button type="submit" disabled={savingPassword}>
              {savingPassword ? "جارٍ الحفظ..." : "حفظ كلمة المرور الجديدة"}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setChangingPassword(false)}
              disabled={savingPassword}
            >
              إلغاء
            </Button>
          </div>
          <p className="text-xs text-muted-foreground sm:col-span-2">
            نعيد التحقق من كلمة المرور الحالية قبل الحفظ. إذا نسيت كلمة المرور الحالية، استخدم «نسيت
            كلمة المرور؟» في صفحة تسجيل الدخول.
          </p>
        </form>
      )}
      {editingProfile && (
        <form
          onSubmit={saveProfile}
          className="surface-card mt-6 grid gap-4 rounded-2xl p-5 sm:grid-cols-2"
        >
          <div>
            <Label htmlFor="profile-full-name">الاسم الكامل</Label>
            <Input
              id="profile-full-name"
              value={profileForm.fullName}
              onChange={(event) =>
                setProfileForm((current) => ({ ...current, fullName: event.target.value }))
              }
              minLength={2}
              maxLength={100}
              required
              className="mt-2"
            />
          </div>
          <div>
            <Label htmlFor="profile-city">المدينة</Label>
            <Input
              id="profile-city"
              value={profileForm.city}
              onChange={(event) =>
                setProfileForm((current) => ({ ...current, city: event.target.value }))
              }
              maxLength={80}
              className="mt-2"
              placeholder="أدخل مدينتك"
            />
          </div>
          <div>
            <Label htmlFor="profile-language">لغة الحساب</Label>
            <select
              id="profile-language"
              value={profileForm.preferredLanguage}
              onChange={(event) =>
                setProfileForm((current) => ({
                  ...current,
                  preferredLanguage: event.target.value as "ar" | "fr" | "en",
                }))
              }
              className="mt-2 h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="ar">العربية</option>
              <option value="fr">Français</option>
              <option value="en">English</option>
            </select>
          </div>
          <div className="flex items-end gap-2">
            <Button type="submit" disabled={savingProfile}>
              {savingProfile ? "جارٍ الحفظ..." : "حفظ التغييرات"}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditingProfile(false)}
              disabled={savingProfile}
            >
              إلغاء
            </Button>
          </div>
          <p className="text-xs text-muted-foreground sm:col-span-2">
            لا يمكن تغيير رقم الهاتف من هنا؛ تغييره يتطلب مسار تحقق مستقل حتى لا يتغير رقم الحساب
            دون إثبات ملكيته.
          </p>
        </form>
      )}
      <div className="mt-6">
        <SecurityCard />
      </div>
      <div className="mt-7 grid gap-4 sm:grid-cols-3">
        <Link to="/rewards" className="rounded-2xl bg-primary p-5 text-primary-foreground">
          <div className="flex items-center justify-between">
            <Gift className="text-sun" />
            <ChevronLeft />
          </div>
          <p className="mt-5 text-sm text-primary-foreground/70">نقاط الولاء المتاحة</p>
          <p className="mt-1 font-latin text-3xl font-extrabold">
            {data.loyalty?.available_points ?? 0}
          </p>
        </Link>
        <Link to="/studio" className="surface-card rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <Building2 className="text-primary" />
            <ChevronLeft className="text-muted-foreground" />
          </div>
          <p className="mt-5 text-sm text-muted-foreground">أنشطتي التجارية</p>
          <p className="mt-1 font-latin text-3xl font-extrabold">{data.businesses.length}</p>
        </Link>
        <div className="surface-card rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <CalendarClock className="text-primary" />
            <ShieldCheck className="text-muted-foreground" />
          </div>
          <p className="mt-5 text-sm text-muted-foreground">عمليات معروضة، حتى 50</p>
          <p className="mt-1 font-latin text-3xl font-extrabold">{data.operations.length}</p>
        </div>
      </div>
      <nav className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-label="لوحات حسابك">
        <Link
          to="/operations"
          className="surface-card flex items-center gap-3 rounded-2xl p-4 font-bold"
        >
          <CalendarClock className="text-primary" /> طلباتي وحجوزاتي
        </Link>
        <Link
          to="/notifications"
          className="surface-card flex items-center gap-3 rounded-2xl p-4 font-bold"
        >
          <Bell className="text-primary" /> الإشعارات والتذكيرات
        </Link>
        <Link
          to="/queues"
          className="surface-card flex items-center gap-3 rounded-2xl p-4 font-bold"
        >
          <ListOrdered className="text-primary" /> الطوابير الرقمية
        </Link>
        <Link
          to="/support"
          className="surface-card flex items-center gap-3 rounded-2xl p-4 font-bold"
        >
          <Headphones className="text-primary" /> الدعم والشكاوى
        </Link>
        {canModerateSupport && (
          <Link
            to="/moderation-support"
            className="surface-card flex items-center gap-3 rounded-2xl p-4 font-bold"
          >
            <ShieldCheck className="text-primary" /> صندوق مشرفي الدعم
          </Link>
        )}
        {isPlatformAdmin && (
          <Link
            to="/admin"
            className="surface-card flex items-center gap-3 rounded-2xl p-4 font-bold"
          >
            <ShieldCheck className="text-primary" /> لوحة إدارة المنصة
          </Link>
        )}
      </nav>
      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_320px]">
        <section>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xl font-extrabold">أحدث العمليات</h2>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={exportOperations}
                disabled={data.operations.length === 0}
              >
                <FileDown className="size-4" />
                تصدير CSV
              </Button>
              <Button asChild size="sm" variant="outline">
                <Link to="/operations">
                  كل العمليات
                  <ArrowLeft />
                </Link>
              </Button>
            </div>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            يشمل التصدير آخر {data.operations.length} عملية محمّلة لحسابك (بحد أقصى 50)، ولا يتضمن بيانات
            حسابات أو عملاء آخرين.
          </p>
          {data.operations.length === 0 ? (
            <div className="mt-4">
              <EmptyState
                icon={CalendarClock}
                title="لا توجد عمليات بعد"
                description="عند شراء منتج أو حجز خدمة أو معدة أو رحلة، سيظهر سجلها الحقيقي هنا."
                action={false}
              />
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {data.operations.slice(0, 5).map((operation) => (
                <Link
                  to="/operations"
                  key={operation.id}
                  className="surface-card flex items-center gap-4 rounded-2xl p-4"
                >
                  <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-secondary text-secondary-foreground">
                    <CalendarClock className="size-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-bold">{operationLabels[operation.operation_type]}</h3>
                      <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-bold">
                        {statusLabels[operation.status]}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-xs text-muted-foreground">
                      {operation.businesses?.name} · {formatDate(operation.created_at)}
                    </p>
                  </div>
                  <strong className="shrink-0 text-sm text-primary">
                    {formatMRU(operation.amount_mru)}
                  </strong>
                </Link>
              ))}
            </div>
          )}
        </section>
        <aside className="space-y-5">
          <div className="surface-card rounded-2xl p-5">
            <h2 className="font-extrabold">أدواري وصلاحياتي</h2>
            <div className="mt-4 flex flex-wrap gap-2">
              {data.roles.map((item) => (
                <span
                  key={item.id}
                  className="rounded-full bg-secondary px-3 py-1.5 text-xs font-bold text-secondary-foreground"
                >
                  {
                    {
                      customer: "عميل",
                      seller: "بائع",
                      service_provider: "مقدم خدمة",
                      equipment_owner: "مالك معدات",
                      transport_company: "شركة نقل",
                      driver: "سائق",
                      platform_admin: "مدير منصة",
                      super_admin: "مدير عام",
                      moderator_ads: "مشرف الإعلانات",
                      moderator_merchants: "مشرف التجار",
                      moderator_services: "مشرف الخدمات",
                      moderator_transport: "مشرف النقل",
                      moderator_disputes: "مشرف النزاعات",
                      moderator_support: "مشرف الدعم",
                      moderator_finance: "مشرف المالية",
                    }[item.role]
                  }
                </span>
              ))}
            </div>
            <Button asChild variant="outline" className="mt-5 w-full">
              <Link to="/studio">
                إدارة الأنشطة
                <ArrowLeft />
              </Link>
            </Button>
          </div>
          <div className="rounded-2xl bg-accent p-5">
            <Gift className="text-accent-foreground" />
            <h2 className="mt-3 font-extrabold text-accent-foreground">ادعُ أصدقاءك</h2>
            <p className="mt-2 text-xs leading-6 text-accent-foreground/70">
              تُحتسب الإحالة الناجحة بعد أول عملية مؤهلة، وليس بمجرد التسجيل.
            </p>
            <button
              onClick={copyReferral}
              className="mt-4 flex w-full items-center justify-between rounded-xl bg-card px-3 py-2.5 text-xs font-bold"
            >
              <span dir="ltr">{data.profile.referral_code}</span>
              <Copy className="size-4" />
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}

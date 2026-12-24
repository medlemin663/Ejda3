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
  Headphones,
  LogOut,
  MapPin,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { accountQuery } from "@/lib/queries";
import { formatDate, formatMRU, operationLabels, statusLabels } from "@/lib/format";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/EmptyState";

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
  const isPlatformAdmin = data.roles.some(
    (item) => item.role === "platform_admin" || item.role === "super_admin",
  );
  const canModerateSupport = data.roles.some(
    (item) => item.role === "moderator_support" || item.role === "super_admin",
  );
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
  async function copyReferral() {
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}/auth?ref=${data.profile.referral_code}`,
      );
      toast.success("تم نسخ رابط الدعوة");
    } catch {
      toast.error("تعذر النسخ تلقائيًا؛ انسخ رمز الدعوة الظاهر يدويًا");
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
            <h1 className="mt-1 text-2xl font-extrabold">
              {data.profile.full_name || "مرحباً بك"}
            </h1>
            <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
              <MapPin className="size-3.5" />
              {data.profile.city || "أضف مدينتك"}
              <span>·</span>
              <span dir="ltr">{data.profile.phone}</span>
            </p>
          </div>
        </div>
        <Button variant="outline" onClick={logout}>
          <LogOut />
          تسجيل الخروج
        </Button>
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
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-extrabold">أحدث العمليات</h2>
            <Button asChild size="sm" variant="outline">
              <Link to="/operations">
                كل العمليات
                <ArrowLeft />
              </Link>
            </Button>
          </div>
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

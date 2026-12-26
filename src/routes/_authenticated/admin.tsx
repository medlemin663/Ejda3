import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import {
  Building2,
  ClipboardList,
  Gift,
  LockKeyhole,
  Package,
  RefreshCw,
  ShieldCheck,
  Store,
  Users,
  Wrench,
} from "lucide-react";
import { getAdminDashboard } from "@/lib/admin.functions";
import { Button } from "@/components/ui/button";

const adminQuery = () =>
  queryOptions({
    queryKey: ["admin-dashboard"],
    queryFn: () => getAdminDashboard(),
    staleTime: 30_000,
  });
export const Route = createFileRoute("/_authenticated/admin")({
  loader: ({ context }) => context.queryClient.ensureQueryData(adminQuery()),
  head: () => ({
    meta: [
      { title: "إدارة المنصة | TIMINIT" },
      { name: "description", content: "مؤشرات تشغيل TIMINIT وإدارتها ضمن صلاحيات إدارية محمية." },
      { property: "og:title", content: "TIMINIT Control" },
      { property: "og:description", content: "لوحة تشغيل منصة TIMINIT." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AdminPage,
});
function AdminPage() {
  const { data, refetch, isFetching } = useSuspenseQuery(adminQuery());
  if (!data.allowed)
    return (
      <div className="section-shell flex min-h-[65vh] flex-col items-center justify-center text-center">
        <span className="grid size-16 place-items-center rounded-2xl bg-secondary text-secondary-foreground">
          <LockKeyhole className="size-8" />
        </span>
        <h1 className="mt-5 text-2xl font-extrabold">هذه المنطقة مخصصة لإدارة المنصة</h1>
        <p className="mt-2 max-w-md text-sm leading-7 text-muted-foreground">
          لا يملك حسابك صلاحية الإدارة. لا يمكن منح هذا الدور من الواجهة أو من بيانات الحساب القابلة
          للتعديل.
        </p>
      </div>
    );
  const metrics = [
    { label: "المستخدمون", value: data.metrics["profiles"], icon: Users },
    { label: "الأنشطة", value: data.metrics["businesses"], icon: Building2 },
    { label: "المتاجر", value: data.metrics["stores"], icon: Store },
    { label: "المنتجات", value: data.metrics["products"], icon: Package },
    { label: "الخدمات", value: data.metrics["services"], icon: Wrench },
    { label: "العمليات", value: data.metrics["operations"], icon: ClipboardList },
    { label: "الإحالات", value: data.metrics["referrals"], icon: Gift },
  ];
  return (
    <div className="section-shell py-8 md:py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <ShieldCheck className="text-primary" />
          <p className="text-sm font-bold text-primary">TIMINIT CONTROL</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <a href="/security-center">
              <ShieldCheck className="size-4" />
              مركز الأمان والجودة
            </a>
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={isFetching}
            onClick={() => void refetch()}
          >
            <RefreshCw className={`size-4 ${isFetching ? "animate-spin" : ""}`} />
            تحديث المؤشرات
          </Button>
        </div>
      </div>
      <h1 className="mt-2 text-3xl font-extrabold">نظرة التشغيل</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        مؤشرات إجمالية فعلية من قاعدة البيانات؛ لا تمثل توزيع الحالات أو تقريراً مالياً.
      </p>
      <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-4">
        {metrics.map(({ label, value, icon: Icon }) => (
          <div key={label} className="surface-card rounded-2xl p-5">
            <Icon className="text-primary" />
            <p className="mt-4 text-sm text-muted-foreground">{label}</p>
            <p className="mt-1 font-latin text-3xl font-extrabold">{value}</p>
          </div>
        ))}
      </div>
      <div className="mt-8 rounded-2xl border bg-accent p-5 text-sm leading-7 text-accent-foreground">
        <strong>حدود هذه المرحلة:</strong> مراجعة وثائق التوثيق، إدارة قواعد المكافآت والعمولات،
        والتسويات المالية تحتاج إكمال مساراتها الإدارية والقانونية قبل وصفها بأنها جاهزة للإنتاج.
      </div>
    </div>
  );
}

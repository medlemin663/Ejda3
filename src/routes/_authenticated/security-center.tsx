import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useQuery, useSuspenseQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  CircleHelp,
  Clock3,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { getSecurityCenterAccess, getSecurityCenterLiveStatus } from "@/lib/admin.functions";
import { auditAreas, auditStatusLabels, type AuditStatus } from "@/lib/security-center";
import findingsRegister from "../../../docs/security-findings.json";

const accessQuery = () =>
  queryOptions({
    queryKey: ["security-center-access"],
    queryFn: () => getSecurityCenterAccess(),
    staleTime: 30_000,
  });

export const Route = createFileRoute("/_authenticated/security-center")({
  loader: ({ context }) => context.queryClient.ensureQueryData(accessQuery()),
  head: () => ({
    meta: [
      { title: "مركز الأمان والجودة | TIMINIT" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: SecurityCenterPage,
});

const statusStyles: Record<AuditStatus, string> = {
  "not-audited": "border-muted bg-muted/50 text-muted-foreground",
  partial:
    "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200",
  verified:
    "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-200",
  blocked: "border-destructive/30 bg-destructive/10 text-destructive",
};

type SecurityFinding = {
  id: string;
  title: string;
  description: string;
  severity: string;
  status: string;
  source: string;
  environment: string;
  evidenceUrl?: string | null;
};

function SecurityCenterPage() {
  const findings = findingsRegister.findings as SecurityFinding[];
  const { data, refetch, isFetching } = useSuspenseQuery(accessQuery());
  const liveStatus = useQuery({
    queryKey: ["security-center-live-github"],
    queryFn: () => getSecurityCenterLiveStatus(),
    enabled: data.allowed,
    staleTime: 60_000,
    refetchInterval: 60_000,
  });
  const [filter, setFilter] = useState<"all" | AuditStatus>("all");
  const rows = useMemo(
    () => auditAreas.filter((area) => filter === "all" || area.status === filter),
    [filter],
  );
  if (!data.allowed)
    return (
      <div className="section-shell py-16 text-center">
        <ShieldAlert className="mx-auto size-10 text-destructive" />
        <h1 className="mt-4 text-2xl font-extrabold">صلاحية غير كافية</h1>
        <p className="mt-2 text-muted-foreground">مركز الأمان مخصص لمسؤولي المنصة.</p>
      </div>
    );

  const counts = {
    all: auditAreas.length,
    "not-audited": auditAreas.filter((item) => item.status === "not-audited").length,
    partial: auditAreas.filter((item) => item.status === "partial").length,
    verified: auditAreas.filter((item) => item.status === "verified").length,
    blocked: auditAreas.filter((item) => item.status === "blocked").length,
  };

  return (
    <div className="section-shell py-8 md:py-10" dir="rtl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <ShieldCheck className="size-7 text-primary" />
          <div>
            <p className="text-sm font-bold text-primary">TIMINIT CONTROL</p>
            <h1 className="text-3xl font-extrabold">مركز الأمان والجودة</h1>
          </div>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline">
            <Link to="/admin">
              <ArrowRight className="size-4" /> لوحة الإدارة
            </Link>
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={isFetching}
            onClick={() => void refetch()}
          >
            <RefreshCw className={`size-4 ${isFetching ? "animate-spin" : ""}`} /> تحديث الصلاحية
          </Button>
        </div>
      </div>
      <p className="mt-3 max-w-3xl text-sm leading-7 text-muted-foreground">
        سجل تدقيق قائم على الأدلة. الحالات أدناه هي حالة سجل التدقيق داخل المستودع، وليست فحصاً حياً
        للخدمات أو قاعدة الإنتاج. لا تُعرض أي نتيجة كمتحققة دون دليل اختبار مرتبط بإصدار وبيئة.
      </p>
      <section className="mt-6 rounded-2xl border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-extrabold">حالة فحوص GitHub الحية — main</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              قراءة فقط من GitHub API، دون صلاحيات كتابة أو أسرار.
            </p>
          </div>
          <Button
            size="sm"
            variant="outline"
            disabled={liveStatus.isFetching}
            onClick={() => void liveStatus.refetch()}
          >
            <RefreshCw className={`size-4 ${liveStatus.isFetching ? "animate-spin" : ""}`} /> تحديث
            الفحوص
          </Button>
        </div>
        {liveStatus.data?.allowed && liveStatus.data.available ? (
          <>
            <div className="mt-3 flex flex-wrap gap-3 text-sm">
              <span>
                ناجحة: <strong>{liveStatus.data.summary.passed}</strong>
              </span>
              <span>
                فاشلة: <strong>{liveStatus.data.summary.failed}</strong>
              </span>
              <span>
                قيد التنفيذ: <strong>{liveStatus.data.summary.pending}</strong>
              </span>
            </div>
            <p className="mt-2 break-all text-xs text-muted-foreground">
              main: {liveStatus.data.sha} · آخر قراءة:{" "}
              {new Date(liveStatus.data.checkedAt).toLocaleString("ar")}
            </p>
            <ul className="mt-3 grid gap-2 md:grid-cols-2">
              {liveStatus.data.checks.map((check) => (
                <li
                  key={check.id}
                  className="flex items-center justify-between gap-3 rounded-lg bg-muted/50 p-3 text-sm"
                >
                  <span>{check.name}</span>
                  <a
                    className="shrink-0 underline"
                    href={check.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {check.status === "completed" ? (check.conclusion ?? "مكتمل") : "قيد التنفيذ"}
                  </a>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="mt-3 text-sm text-amber-700 dark:text-amber-300">
            {liveStatus.data?.allowed
              ? liveStatus.data.reason
              : liveStatus.isError
                ? "تعذر جلب فحوص GitHub حالياً."
                : "جارٍ تحميل النتائج…"}
          </p>
        )}
      </section>
      <section className="mt-6 rounded-2xl border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-extrabold">سجل النتائج والمخاطر</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              سجل محفوظ بإصدارات Git؛ كل تعديل يخضع لمراجعة Pull Request.
            </p>
          </div>
          <a
            className="text-sm text-primary underline"
            href="https://github.com/medlemin663/Ejda3/blob/main/docs/security-findings.json"
            target="_blank"
            rel="noreferrer"
          >
            فتح السجل
          </a>
        </div>
        {findings.length === 0 ? (
          <p className="mt-4 rounded-xl bg-muted/50 p-4 text-sm leading-7">
            لا توجد نتائج مسجلة حالياً في سجل المتابعة. هذا لا يعني خلو المنصة من الثغرات؛ يعني فقط
            أن السجل لم تُضف إليه نتائج بعد.
          </p>
        ) : (
          <ul className="mt-4 grid gap-3">
            {findings.map((finding) => (
              <li key={finding.id} className="rounded-xl border p-4">
                <div className="flex flex-wrap justify-between gap-2">
                  <strong>{finding.title}</strong>
                  <Badge variant="outline">
                    {finding.severity} · {finding.status}
                  </Badge>
                </div>
                <p className="mt-2 text-sm text-muted-foreground">{finding.description}</p>
                <p className="mt-2 text-xs">
                  المصدر: {finding.source} · البيئة: {finding.environment}
                </p>
                {finding.evidenceUrl ? (
                  <a
                    className="mt-2 inline-block text-sm text-primary underline"
                    href={finding.evidenceUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    الدليل
                  </a>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>
      <div className="mt-7 grid grid-cols-2 gap-3 md:grid-cols-5">
        <Metric label="مجالات التدقيق" value={counts.all} icon={ShieldCheck} />
        <Metric label="غير مفحوص" value={counts["not-audited"]} icon={CircleHelp} />
        <Metric label="جزئي" value={counts.partial} icon={Clock3} />
        <Metric label="متحقق بالدليل" value={counts.verified} icon={CheckCircle2} />
        <Metric label="متعذر / محظور" value={counts.blocked} icon={AlertTriangle} />
      </div>
      <div className="mt-8 flex flex-wrap items-center gap-2" aria-label="تصفية مجالات التدقيق">
        {(["all", "not-audited", "partial", "verified", "blocked"] as const).map((key) => (
          <Button
            key={key}
            size="sm"
            variant={filter === key ? "default" : "outline"}
            onClick={() => setFilter(key)}
          >
            {key === "all" ? "الكل" : (auditStatusLabels[key] ?? key)}
          </Button>
        ))}
      </div>
      <div className="mt-4 grid gap-3">
        {rows.map((area) => (
          <article key={area.id} className="surface-card rounded-2xl border p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-extrabold">{area.title}</h2>
                <p className="mt-1 text-sm text-muted-foreground">{area.scope}</p>
              </div>
              <Badge variant="outline" className={statusStyles[area.status]}>
                {auditStatusLabels[area.status]}
              </Badge>
            </div>
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              <div className="rounded-xl bg-muted/50 p-3">
                <p className="text-xs font-bold text-muted-foreground">الدليل الحالي وحدوده</p>
                <p className="mt-1 text-sm leading-6">{area.evidence}</p>
              </div>
              <div className="rounded-xl bg-muted/50 p-3">
                <p className="text-xs font-bold text-muted-foreground">الخطوة التالية</p>
                <p className="mt-1 text-sm leading-6">{area.nextStep}</p>
              </div>
            </div>
          </article>
        ))}
      </div>
      <section className="mt-8 rounded-2xl border bg-card p-5">
        <div className="flex items-center gap-2">
          <BookOpen className="size-5 text-primary" />
          <h2 className="font-extrabold">مصادر المراجعة</h2>
        </div>
        <ul className="mt-3 grid gap-2 text-sm text-primary md:grid-cols-2">
          <li>
            <a
              className="underline underline-offset-4"
              href="https://github.com/medlemin663/Ejda3/blob/main/docs/comprehensive-audit-plan-ar.md"
              target="_blank"
              rel="noreferrer"
            >
              خطة التدقيق الشامل
            </a>
          </li>
          <li>
            <a
              className="underline underline-offset-4"
              href="https://github.com/medlemin663/Ejda3/blob/main/docs/database-security-review-matrix-ar.md"
              target="_blank"
              rel="noreferrer"
            >
              مصفوفة مراجعة أمن قاعدة البيانات
            </a>
          </li>
          <li>
            <a
              className="underline underline-offset-4"
              href="https://github.com/medlemin663/Ejda3/blob/main/docs/self-updating-audit-ar.md"
              target="_blank"
              rel="noreferrer"
            >
              التدقيق الآلي وحدوده
            </a>
          </li>
          <li>
            <a
              className="underline underline-offset-4"
              href="https://github.com/medlemin663/Ejda3/actions/workflows/docs-audit.yml"
              target="_blank"
              rel="noreferrer"
            >
              تشغيلات جرد المستودع
            </a>
          </li>
        </ul>
        <p className="mt-4 text-xs leading-6 text-muted-foreground">
          تم ربط حالة فحوص commit الحالي في GitHub main للقراءة فقط. تنبيهات Dependabot وCode
          Scanning وCloudflare وVercel وSupabase وسجلات التشغيل ليست موصولة بعد، ولا تُعرض كأنها
          مفحوصة.
        </p>
      </section>
      <p className="mt-5 text-xs text-muted-foreground">
        Netlify: الإعداد محفوظ وجاهز، والنشر غير مفعل حالياً حتى إضافة الرصيد والموافقة على إعادة
        التفعيل.
      </p>
    </div>
  );
}

function Metric({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: number;
  icon: typeof ShieldCheck;
}) {
  return (
    <div className="surface-card rounded-2xl border p-4">
      <Icon className="size-5 text-primary" />
      <p className="mt-3 text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-extrabold">{value}</p>
    </div>
  );
}

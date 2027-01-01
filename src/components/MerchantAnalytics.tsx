import { Activity, CheckCircle2, Clock3, Percent, Wallet, XCircle } from "lucide-react";
import { formatMRU } from "@/lib/format";

type Analytics = {
  periodDays: number;
  operationCount: number;
  completedCount: number;
  pendingCount: number;
  cancelledCount: number;
  totalValueMru: number;
  completedValueMru: number;
  pendingValueMru: number;
  averageOperationMru: number;
  completionRate: number;
  cancellationRate: number;
  capped: boolean;
};

const numberFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const percentFormat = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

export function MerchantAnalytics({ data }: { data: Analytics }) {
  const metrics = [
    {
      label: "العمليات خلال 30 يوماً",
      value: numberFormat.format(data.operationCount),
      icon: Activity,
    },
    {
      label: "عمليات مكتملة",
      value: numberFormat.format(data.completedCount),
      icon: CheckCircle2,
    },
    { label: "قيد التنفيذ", value: numberFormat.format(data.pendingCount), icon: Clock3 },
    { label: "ملغاة", value: numberFormat.format(data.cancelledCount), icon: XCircle },
    { label: "قيمة العمليات المكتملة", value: formatMRU(data.completedValueMru), icon: Wallet },
    {
      label: "قيمة العمليات قيد التنفيذ",
      value: formatMRU(data.pendingValueMru),
      icon: Clock3,
    },
    {
      label: "معدل الإتمام",
      value: `${percentFormat.format(data.completionRate)}%`,
      icon: Percent,
    },
    {
      label: "معدل الإلغاء",
      value: `${percentFormat.format(data.cancellationRate)}%`,
      icon: XCircle,
    },
  ];

  return (
    <section className="surface-card mt-5 rounded-2xl p-5" aria-label="تحليلات النشاط">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-xs font-bold text-primary">MERCHANT INSIGHTS</p>
          <h2 className="mt-1 text-lg font-extrabold">أداء آخر 30 يوماً</h2>
        </div>
        <p className="text-xs text-muted-foreground">
          متوسط قيمة العملية المسجلة: {formatMRU(data.averageOperationMru)}
        </p>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map(({ label, value, icon: Icon }) => (
          <article key={label} className="rounded-xl border bg-background p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-muted-foreground">{label}</span>
              <Icon className="size-4 text-primary" aria-hidden="true" />
            </div>
            <p className="mt-2 break-words text-lg font-extrabold">{value}</p>
          </article>
        ))}
      </div>
      <p className="mt-3 text-xs leading-5 text-muted-foreground">
        معدل الإتمام والإلغاء محسوب من العمليات المنتهية فقط، ولا تدخل العمليات المعلقة في المقام.
        قيمة العمليات ليست أرباحاً صافية أو إثباتاً للتحصيل النقدي.
        {data.capped ? " عُرضت أحدث 1000 عملية فقط ضمن الفترة." : ""}
      </p>
    </section>
  );
}

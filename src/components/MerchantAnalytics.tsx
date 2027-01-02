import { useMemo } from "react";
import {
  Activity,
  AlertCircle,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Download,
  Percent,
  TrendingUp,
  Wallet,
  XCircle,
} from "lucide-react";
import { formatMRU } from "@/lib/format";
import type { MerchantAnalyticsDetail } from "@/lib/merchant-analytics";

type Analytics = MerchantAnalyticsDetail & {
  periodDays: number;
  previousPeriod: {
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
  };
  changePercent: number | null;
  capped: boolean;
};

type Props = {
  data: Analytics;
  periodDays: 7 | 30 | 90;
  onPeriodChange: (days: 7 | 30 | 90) => void;
};

const numberFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
const percentFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });

function exportCsv(data: Analytics) {
  const rows = [
    ["المؤشر", "القيمة"],
    ["عدد العمليات", data.operationCount],
    ["العمليات المكتملة", data.completedCount],
    ["العمليات المعلقة", data.pendingCount],
    ["العمليات الملغاة", data.cancelledCount],
    ["قيمة العمليات المكتملة MRU", data.completedValueMru],
    ["قيمة العمليات المعلقة MRU", data.pendingValueMru],
    ["معدل الإتمام %", data.completionRate],
    ["معدل الإلغاء %", data.cancellationRate],
    ...data.dailyTrend.map((day) => [
      day.day,
      day.count,
      day.completed,
      day.cancelled,
      day.valueMru,
    ]),
  ];
  const csv =
    "\uFEFF" +
    rows
      .map((row) => row.map((cell) => `"${String(cell ?? "").replaceAll('"', '""')}"`).join(","))
      .join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `timinit-merchant-insights-${data.periodDays}d.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

function Metric({
  label,
  value,
  icon: Icon,
  detail,
}: {
  label: string;
  value: string;
  icon: typeof Activity;
  detail?: string;
}) {
  return (
    <article className="rounded-xl border bg-background p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-muted-foreground">{label}</span>
        <Icon className="size-4 text-primary" aria-hidden="true" />
      </div>
      <p className="mt-2 break-words text-lg font-extrabold">{value}</p>
      {detail && <p className="mt-1 text-[11px] text-muted-foreground">{detail}</p>}
    </article>
  );
}

export function MerchantAnalytics({ data, periodDays, onPeriodChange }: Props) {
  const peakDay = useMemo(
    () => [...data.weekdayStats].sort((a, b) => b.count - a.count)[0],
    [data.weekdayStats],
  );
  const peakHour = data.hourlyStats.indexOf(Math.max(0, ...data.hourlyStats));
  const peakCount = Math.max(1, ...data.dailyTrend.map((day) => day.count));
  const peakWeekdayCount = Math.max(1, ...data.weekdayStats.map((day) => day.count));
  const peakHourlyCount = Math.max(1, ...data.hourlyStats);
  const metrics = [
    { label: "إجمالي العمليات", value: numberFormat.format(data.operationCount), icon: Activity },
    { label: "مكتملة", value: numberFormat.format(data.completedCount), icon: CheckCircle2 },
    { label: "قيد التنفيذ", value: numberFormat.format(data.pendingCount), icon: Clock3 },
    { label: "ملغاة", value: numberFormat.format(data.cancelledCount), icon: XCircle },
    { label: "قيمة المكتمل", value: formatMRU(data.completedValueMru), icon: Wallet },
    { label: "قيمة المعلق", value: formatMRU(data.pendingValueMru), icon: Clock3 },
    {
      label: "معدل الإتمام",
      value: `${percentFormat.format(data.completionRate)}%`,
      icon: Percent,
    },
    {
      label: "معدل الإلغاء",
      value: `${percentFormat.format(data.cancellationRate)}%`,
      icon: AlertCircle,
    },
    { label: "متوسط قيمة العملية", value: formatMRU(data.averageOperationMru), icon: Wallet },
    { label: "وسيط قيمة العملية", value: formatMRU(data.medianOperationMru), icon: BarChart3 },
    { label: "أعلى عملية", value: formatMRU(data.largestOperationMru), icon: TrendingUp },
    { label: "أقل عملية", value: formatMRU(data.smallestOperationMru), icon: TrendingUp },
    {
      label: "متوسط العمليات يومياً",
      value: numberFormat.format(data.averageDailyOperations),
      icon: CalendarDays,
    },
    {
      label: "تغير عدد العمليات",
      value:
        data.changePercent === null
          ? "—"
          : `${data.changePercent >= 0 ? "+" : ""}${percentFormat.format(data.changePercent)}%`,
      icon: TrendingUp,
      detail: "مقارنة بالفترة السابقة",
    },
  ];

  return (
    <section className="surface-card mt-5 rounded-2xl p-5" aria-label="تحليلات النشاط">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold text-primary">MERCHANT INSIGHTS</p>
          <h2 className="mt-1 text-lg font-extrabold">أداء النشاط ومؤشرات النمو</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            مقارنة الفترة الحالية بالفترة السابقة المماثلة
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {[7, 30, 90].map((days) => (
            <button
              key={days}
              type="button"
              aria-pressed={periodDays === days}
              onClick={() => onPeriodChange(days as 7 | 30 | 90)}
              className={`rounded-lg border px-3 py-2 text-xs font-bold ${periodDays === days ? "border-primary bg-primary text-primary-foreground" : "bg-background"}`}
            >
              {days} يوم
            </button>
          ))}
          <button
            type="button"
            onClick={() => exportCsv(data)}
            className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-bold"
          >
            <Download className="size-4" /> تصدير CSV
          </button>
        </div>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((metric) => (
          <Metric key={metric.label} {...metric} />
        ))}
      </div>

      <div className="mt-5 grid gap-4 xl:grid-cols-2">
        <article className="rounded-xl border p-4">
          <h3 className="font-bold">اتجاه العمليات اليومي</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            عدد العمليات وقيمتها خلال الفترة الحالية
          </p>
          {data.dailyTrend.length ? (
            <div className="mt-4 space-y-2">
              {data.dailyTrend.slice(-14).map((day) => (
                <div
                  key={day.day}
                  className="grid grid-cols-[76px_1fr_42px] items-center gap-2 text-xs"
                >
                  <span className="text-muted-foreground">{day.day.slice(5)}</span>
                  <div className="h-2 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${(day.count / peakCount) * 100}%` }}
                    />
                  </div>
                  <span className="text-left font-bold tabular-nums">{day.count}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-4 text-sm text-muted-foreground">لا توجد عمليات في هذه الفترة.</p>
          )}
        </article>

        <article className="rounded-xl border p-4">
          <h3 className="font-bold">توزيع النشاط حسب أيام الأسبوع</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            يساعدك على اختيار أوقات العروض وتوزيع الموظفين
          </p>
          <div className="mt-4 space-y-3">
            {data.weekdayStats.map((day) => (
              <div
                key={day.day}
                className="grid grid-cols-[70px_1fr_35px] items-center gap-2 text-xs"
              >
                <span>{day.day}</span>
                <div className="h-2 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{ width: `${(day.count / peakWeekdayCount) * 100}%` }}
                  />
                </div>
                <span className="text-left font-bold tabular-nums">{day.count}</span>
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            أكثر الأيام نشاطاً: {peakDay?.day ?? "—"}
          </p>
        </article>

        <article className="rounded-xl border p-4">
          <h3 className="font-bold">أوقات الذروة</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            حسب ساعة تسجيل العملية، بالتوقيت العالمي UTC
          </p>
          <div className="mt-4 grid grid-cols-8 gap-1.5">
            {data.hourlyStats.map((count, hour) => (
              <div
                key={hour}
                className="rounded-md bg-muted p-1 text-center"
                title={`${hour}:00 — ${count} عملية`}
              >
                <div
                  className="mx-auto h-8 w-full max-w-5 rounded-sm bg-primary/15"
                  style={{ height: `${Math.max(4, (count / peakHourlyCount) * 32)}px` }}
                />
                <span className="text-[10px] tabular-nums">{hour}</span>
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            الساعة الأكثر نشاطاً: {peakHour.toString().padStart(2, "0")}:00 UTC
          </p>
        </article>

        <article className="rounded-xl border p-4">
          <h3 className="font-bold">عمر العمليات المعلقة</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            قائمة متابعة تساعد على تقليل التأخير وفقدان العملاء
          </p>
          <div className="mt-4 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-lg bg-muted p-3">
              <p className="text-xl font-extrabold">{data.aging.underTwoDays}</p>
              <p className="text-[11px] text-muted-foreground">أقل من يومين</p>
            </div>
            <div className="rounded-lg bg-muted p-3">
              <p className="text-xl font-extrabold">{data.aging.twoToSevenDays}</p>
              <p className="text-[11px] text-muted-foreground">2–7 أيام</p>
            </div>
            <div className="rounded-lg bg-muted p-3">
              <p className="text-xl font-extrabold">{data.aging.overSevenDays}</p>
              <p className="text-[11px] text-muted-foreground">أكثر من 7</p>
            </div>
          </div>
        </article>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <article className="rounded-xl border p-4">
          <h3 className="font-bold">آخر العمليات</h3>
          <div className="mt-3 divide-y">
            {data.recentOperations.length ? (
              data.recentOperations.map((operation, index) => (
                <div
                  key={`${operation.createdAt ?? "unknown"}-${index}`}
                  className="flex items-center justify-between gap-3 py-2 text-sm"
                >
                  <div>
                    <p className="font-semibold">{operation.status}</p>
                    <p className="text-xs text-muted-foreground">
                      {operation.createdAt
                        ? new Date(operation.createdAt).toLocaleString("en-GB")
                        : "وقت غير متاح"}
                    </p>
                  </div>
                  <span className="font-bold tabular-nums">{formatMRU(operation.amountMru)}</span>
                </div>
              ))
            ) : (
              <p className="py-3 text-sm text-muted-foreground">لا توجد عمليات حديثة.</p>
            )}
          </div>
        </article>
        <article className="rounded-xl border p-4">
          <h3 className="font-bold">اقتراحات لتحسين الأداء</h3>
          <ul className="mt-3 space-y-3">
            {data.recommendations.map((recommendation) => (
              <li key={recommendation} className="flex gap-2 text-sm leading-6">
                <TrendingUp className="mt-1 size-4 shrink-0 text-primary" />
                {recommendation}
              </li>
            ))}
          </ul>
        </article>
      </div>

      <p className="mt-4 text-xs leading-5 text-muted-foreground">
        معدلات الإتمام والإلغاء محسوبة من العمليات المنتهية فقط. القيم تشغيلية وليست أرباحاً صافية أو
        إثباتاً للتحصيل النقدي. أوقات الذروة معروضة UTC.
        {data.latestOperationAt
          ? ` آخر تحديث للبيانات: ${new Date(data.latestOperationAt).toLocaleString("en-GB")}.`
          : ""}
        {data.capped
          ? " تنبيه: تم بلوغ حد 3000 سجل؛ قد لا تشمل النتائج كل العمليات في الفترتين."
          : ""}
      </p>
    </section>
  );
}

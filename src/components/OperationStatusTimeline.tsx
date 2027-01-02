import { useQuery } from "@tanstack/react-query";
import { AlertCircle, CheckCircle2, Circle, History } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { formatDate, getStatusLabel } from "@/lib/format";
import { getOperationProgress, operationProgressSteps } from "@/lib/operation-timeline";

type OperationStatusTimelineProps = {
  operationId: string;
  status: string;
};

export function OperationStatusTimeline({ operationId, status }: OperationStatusTimelineProps) {
  const progress = getOperationProgress(status);
  const {
    data: events = [],
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["operation-events", operationId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("operation_events")
        .select("id,from_status,to_status,note,created_at")
        .eq("operation_id", operationId)
        .order("created_at", { ascending: false })
        .limit(20);
      if (error) throw error;
      return [...(data ?? [])].reverse();
    },
    staleTime: 15_000,
    retry: 1,
  });

  return (
    <section className="mt-5 border-t pt-4" aria-label="متابعة حالة العملية">
      <h3 className="mb-3 text-sm font-extrabold">مراحل الطلب</h3>
      {progress.terminalState ? (
        <div className="flex items-start gap-2 rounded-xl border border-destructive/20 bg-destructive/5 p-3 text-sm">
          <AlertCircle className="mt-0.5 size-4 shrink-0 text-destructive" />
          <span>
            الحالة النهائية: <strong>{getStatusLabel(progress.terminalState)}</strong>
          </span>
        </div>
      ) : progress.currentStep >= 0 ? (
        <ol className="grid gap-3 sm:grid-cols-4">
          {operationProgressSteps.map((step, index) => {
            const complete = index < progress.currentStep || status === "completed";
            const current = index === progress.currentStep;
            const Icon = complete ? CheckCircle2 : Circle;
            return (
              <li key={step.key} className="flex items-center gap-2 text-xs">
                <Icon
                  className={`size-4 shrink-0 ${complete ? "text-primary" : current ? "text-sun" : "text-muted-foreground/50"}`}
                  aria-hidden="true"
                />
                <span
                  className={
                    complete || current ? "font-bold text-foreground" : "text-muted-foreground"
                  }
                >
                  {step.label}
                  {current && status !== "completed" ? " · الحالية" : ""}
                </span>
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="text-xs text-muted-foreground">
          الحالة الحالية: {getStatusLabel(status)}. لا تتوفر مراحل إضافية لهذه الحالة.
        </p>
      )}

      <div className="mt-4">
        <h4 className="mb-2 flex items-center gap-2 text-xs font-bold text-muted-foreground">
          <History className="size-3.5" /> سجل التحديثات الفعلي
        </h4>
        {isLoading ? (
          <p className="text-xs text-muted-foreground">جارٍ تحميل سجل الحالة…</p>
        ) : isError ? (
          <p className="text-xs text-muted-foreground">تعذر تحميل سجل التحديثات حالياً.</p>
        ) : events.length > 0 ? (
          <ol className="space-y-3 border-r-2 border-border pr-3">
            {events.map((event) => (
              <li key={event.id} className="relative">
                <span className="absolute -right-[19px] top-1 size-2 rounded-full bg-primary" />
                <p className="text-xs font-bold">
                  {event.from_status
                    ? `${getStatusLabel(event.from_status)} ← ${getStatusLabel(event.to_status)}`
                    : getStatusLabel(event.to_status)}
                </p>
                <time
                  className="mt-1 block text-[11px] text-muted-foreground"
                  dateTime={event.created_at}
                >
                  {formatDate(event.created_at)}
                </time>
                {event.note && <p className="mt-1 text-xs text-muted-foreground">{event.note}</p>}
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-xs text-muted-foreground">لا توجد تحديثات مسجلة بعد.</p>
        )}
      </div>
    </section>
  );
}

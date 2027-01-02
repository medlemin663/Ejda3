import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { CalendarClock } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { accountQuery } from "@/lib/queries";
import { formatDate, formatMRU, operationLabels, statusLabels } from "@/lib/format";
import { supabase } from "@/integrations/supabase/client";
import { EmptyState } from "@/components/EmptyState";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export const Route = createFileRoute("/_authenticated/operations")({
  loader: ({ context }) => context.queryClient.ensureQueryData(accountQuery()),
  head: () => ({
    meta: [
      { title: "سجل العمليات | TIMINIT" },
      {
        name: "description",
        content: "تتبع حالات الطلبات والمواعيد وحجوزات التأجير والرحلات وسجل كل عملية.",
      },
      { property: "og:title", content: "عملياتي في TIMINIT" },
      { property: "og:description", content: "سجل موحد للطلبات والحجوزات." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: OperationsPage,
});
function OperationsPage() {
  const { data } = useSuspenseQuery(accountQuery());
  const [loading, setLoading] = useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = useState<string | null>(null);
  const queryClient = useQueryClient();
  async function cancel(id: string) {
    if (loading) return;
    setLoading(id);
    try {
      const { error } = await supabase.rpc("transition_operation", {
        p_operation_id: id,
        p_status: "cancelled",
        p_note: "ألغاها العميل من حسابه",
      });
      if (error) throw error;
      toast.success("تم إلغاء العملية");
      await queryClient.invalidateQueries({ queryKey: ["account"] });
    } catch (error) {
      console.error("[TIMINIT operation cancellation]", error);
      toast.error("تعذر إلغاء العملية. قد تكون حالتها تغيرت؛ حدّث السجل قبل المحاولة مجدداً.");
      await queryClient.invalidateQueries({ queryKey: ["account"] });
    } finally {
      setLoading(null);
    }
  }
  return (
    <div className="section-shell py-8 md:py-10">
      <p className="text-sm font-bold text-primary">محرك العمليات الموحد</p>
      <h1 className="mt-2 text-3xl font-extrabold">طلباتي وحجوزاتي</h1>
      <p className="mt-2 text-sm text-muted-foreground">كل عملية لها مرجع وحالة وسجل زمني محفوظ.</p>
      {data.operations.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            icon={CalendarClock}
            title="سجلك خالٍ حالياً"
            description="ابدأ من السوق أو الخدمات أو التأجير أو الرحلات. لا ننشئ عمليات تجريبية."
            action={false}
          />
        </div>
      ) : (
        <div className="mt-8 space-y-4">
          {data.operations.map((operation) => (
            <article key={operation.id} className="surface-card rounded-2xl p-5">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-extrabold">{operationLabels[operation.operation_type]}</h2>
                    <span className="rounded-full bg-secondary px-2.5 py-1 text-[11px] font-bold text-secondary-foreground">
                      {statusLabels[operation.status]}
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground" dir="ltr">
                    {operation.reference}
                  </p>
                  <p className="mt-2 text-xs text-muted-foreground">
                    {operation.businesses?.name} · {formatDate(operation.created_at)}
                  </p>
                </div>
                <div className="text-left">
                  <strong className="text-lg text-primary">
                    {formatMRU(operation.amount_mru)}
                  </strong>
                  {["pending", "confirmed"].includes(operation.status) && (
                    <div>
                      <Button
                        variant="outline"
                        size="sm"
                        className="mt-3"
                        disabled={loading === operation.id}
                        onClick={() => setCancelTarget(operation.id)}
                      >
                        إلغاء العملية
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
      <AlertDialog
        open={cancelTarget !== null}
        onOpenChange={(open) => {
          if (!open && loading === null) setCancelTarget(null);
        }}
      >
        <AlertDialogContent dir="rtl">
          <AlertDialogHeader>
            <AlertDialogTitle>تأكيد إلغاء العملية</AlertDialogTitle>
            <AlertDialogDescription>
              هل تريد إلغاء هذه العملية؟ قد لا يمكن التراجع عن الإلغاء بعد تسجيله، وقد تتغير حالة
              الطلب إذا بدأ النشاط بتنفيذه.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>العودة دون إلغاء</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={loading !== null}
              onClick={() => {
                if (cancelTarget) void cancel(cancelTarget);
                setCancelTarget(null);
              }}
            >
              نعم، ألغِ العملية
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

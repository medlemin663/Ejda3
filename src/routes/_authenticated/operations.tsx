import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { CalendarClock, Search, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { accountQuery } from "@/lib/queries";
import { filterCustomerOperations } from "@/lib/customer-operations";
import { formatDate, formatMRU, operationLabels, statusLabels } from "@/lib/format";
import { supabase } from "@/integrations/supabase/client";
import { EmptyState } from "@/components/EmptyState";
import { Button } from "@/components/ui/button";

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
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [operationType, setOperationType] = useState("");
  const filteredOperations = filterCustomerOperations(data.operations, {
    query,
    status,
    operationType,
  });
  const hasFilters = Boolean(query.trim() || status || operationType);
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
        <>
          <section
            aria-label="تصفية العمليات"
            className="surface-card mt-8 grid gap-3 rounded-2xl p-4 sm:grid-cols-[minmax(0,1fr)_180px_180px_auto] sm:items-end"
          >
            <div>
              <label htmlFor="operations-search" className="mb-2 block text-sm font-medium">
                ابحث بالمرجع أو اسم النشاط
              </label>
              <div className="relative">
                <Search
                  aria-hidden="true"
                  className="absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                />
                <input
                  id="operations-search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  maxLength={100}
                  placeholder="مثال: TIM-1001 أو اسم المتجر"
                  className="h-10 w-full rounded-md border bg-background pe-9 ps-3 text-sm"
                />
              </div>
            </div>
            <div>
              <label htmlFor="operations-status" className="mb-2 block text-sm font-medium">
                الحالة
              </label>
              <select
                id="operations-status"
                value={status}
                onChange={(event) => setStatus(event.target.value)}
                className="h-10 w-full rounded-md border bg-background px-3 text-sm"
              >
                <option value="">كل الحالات</option>
                {Object.entries(statusLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="operations-type" className="mb-2 block text-sm font-medium">
                نوع العملية
              </label>
              <select
                id="operations-type"
                value={operationType}
                onChange={(event) => setOperationType(event.target.value)}
                className="h-10 w-full rounded-md border bg-background px-3 text-sm"
              >
                <option value="">كل الأنواع</option>
                {Object.entries(operationLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-2">
              <span className="whitespace-nowrap text-xs text-muted-foreground">
                {filteredOperations.length} من {data.operations.length}
              </span>
              {hasFilters && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setQuery("");
                    setStatus("");
                    setOperationType("");
                  }}
                >
                  <X className="size-4" /> مسح
                </Button>
              )}
            </div>
          </section>
          {filteredOperations.length === 0 ? (
            <div className="mt-5">
              <EmptyState
                icon={Search}
                title="لا توجد عمليات مطابقة"
                description="غيّر عبارة البحث أو مرشحات الحالة والنوع لعرض نتائج أخرى."
                action={false}
              />
            </div>
          ) : (
              <div className="mt-5 space-y-4">
                {filteredOperations.map((operation) => (
                  <article key={operation.id} className="surface-card rounded-2xl p-5">
                    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="font-extrabold">
                            {operationLabels[operation.operation_type]}
                          </h2>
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
                              onClick={() => cancel(operation.id)}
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
        </>
      )}
    </div>
  );
}

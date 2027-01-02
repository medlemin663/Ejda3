import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Headphones, LockKeyhole, RefreshCw, Search, Send, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { getSupportModerationInbox, respondToSupportTicket } from "@/lib/support.functions";
import { formatDate } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import {
  countModerationTickets,
  filterModerationTickets,
  type ModerationCategoryFilter,
  type ModerationStatusFilter,
} from "@/lib/support-moderation-filters";

const inboxQuery = () =>
  queryOptions({
    queryKey: ["support-moderation-inbox"],
    queryFn: () => getSupportModerationInbox(),
    staleTime: 15_000,
  });

export const Route = createFileRoute("/_authenticated/moderation-support")({
  loader: ({ context }) => context.queryClient.ensureQueryData(inboxQuery()),
  head: () => ({
    meta: [
      { title: "صندوق دعم المشرفين | TIMINIT" },
      { name: "description", content: "إدارة طلبات الدعم ضمن صلاحيات المشرف المخوّل." },
    ],
  }),
  component: SupportModerationPage,
});

type TicketStatus = "in_review" | "waiting_user" | "resolved" | "closed";
const statusLabels: Record<string, string> = {
  open: "جديد",
  in_review: "قيد المراجعة",
  waiting_user: "بانتظار العميل",
  resolved: "تم الحل",
  closed: "مغلق",
};
const categoryLabels: Record<string, string> = {
  support: "استفسار",
  complaint: "شكوى",
  report: "بلاغ",
  dispute: "نزاع",
};

function SupportModerationPage() {
  const { data } = useSuspenseQuery(inboxQuery());
  const queryClient = useQueryClient();
  const respond = useServerFn(respondToSupportTicket);
  const [selectedId, setSelectedId] = useState("");
  const [response, setResponse] = useState("");
  const [status, setStatus] = useState<TicketStatus>("in_review");
  const [filter, setFilter] = useState<"active" | "all">("active");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<ModerationCategoryFilter>("all");
  const [statusFilter, setStatusFilter] = useState<ModerationStatusFilter>("all");
  const [busy, setBusy] = useState(false);
  const activeTickets = data.tickets.filter(
    (ticket) => filter === "all" || ["open", "in_review", "waiting_user"].includes(ticket.status),
  );
  const visibleTickets = filterModerationTickets(activeTickets, {
    query: search,
    category,
    status: statusFilter,
  });
  const counts = countModerationTickets(data.tickets);
  const selected = visibleTickets.find((ticket) => ticket.id === selectedId) ?? visibleTickets[0];

  async function submitResponse(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    setBusy(true);
    try {
      await respond({
        data: { ticketId: selected.id, response: response.trim(), status },
      });
      toast.success("تم تحديث الطلب وإشعار صاحبه");
      setResponse("");
      await queryClient.invalidateQueries({ queryKey: ["support-moderation-inbox"] });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "تعذر تحديث الطلب");
    } finally {
      setBusy(false);
    }
  }

  if (!data.allowed) {
    return (
      <div className="section-shell flex min-h-[60vh] flex-col items-center justify-center text-center">
        <LockKeyhole className="size-10 text-muted-foreground" />
        <h1 className="mt-4 text-2xl font-extrabold">صندوق المشرفين</h1>
        <p className="mt-2 max-w-md text-sm leading-7 text-muted-foreground">
          لا يملك حسابك دور مشرف الدعم أو المدير العام. صلاحيات الإشراف لا تُمنح من هذه الصفحة.
        </p>
      </div>
    );
  }

  return (
    <div className="section-shell py-8 md:py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-sm font-bold text-primary">
            <ShieldCheck className="size-4" /> TIMINIT SUPPORT DESK
          </div>
          <h1 className="mt-2 text-3xl font-extrabold">صندوق طلبات الدعم</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            الرد وتغيير الحالة يمران عبر إجراء قاعدة البيانات المخوّل؛ لا تُجرى تحديثات مباشرة على
            التذاكر.
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            type="button"
            size="sm"
            variant={filter === "active" ? "default" : "outline"}
            onClick={() => setFilter("active")}
          >
            النشطة
          </Button>
          <Button
            type="button"
            size="sm"
            variant={filter === "all" ? "default" : "outline"}
            onClick={() => setFilter("all")}
          >
            الكل
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            aria-label="تحديث صندوق الدعم"
            onClick={() =>
              queryClient.invalidateQueries({ queryKey: ["support-moderation-inbox"] })
            }
          >
            <RefreshCw className="size-4" /> تحديث
          </Button>
        </div>
      </div>

      <section className="surface-card mt-6 rounded-2xl p-4" aria-label="أدوات تصفية صندوق الدعم">
        <div className="grid gap-3 md:grid-cols-[minmax(220px,1fr)_repeat(2,minmax(150px,0.35fr))]">
          <div className="relative">
            <Search className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="ابحث بالمرجع أو الموضوع أو التفاصيل..."
              aria-label="البحث في صندوق الدعم"
              className="pr-9"
            />
          </div>
          <select
            aria-label="تصفية حسب نوع الطلب"
            value={category}
            onChange={(event) => setCategory(event.target.value as ModerationCategoryFilter)}
            className="h-10 rounded-md border bg-background px-3 text-sm"
          >
            <option value="all">كل أنواع الطلبات</option>
            <option value="support">استفسارات</option>
            <option value="complaint">شكاوى</option>
            <option value="report">بلاغات</option>
            <option value="dispute">نزاعات</option>
          </select>
          <select
            aria-label="تصفية حسب حالة الطلب"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value as ModerationStatusFilter)}
            className="h-10 rounded-md border bg-background px-3 text-sm"
          >
            <option value="all">كل الحالات</option>
            <option value="open">جديد</option>
            <option value="in_review">قيد المراجعة</option>
            <option value="waiting_user">بانتظار العميل</option>
            <option value="resolved">تم الحل</option>
            <option value="closed">مغلق</option>
          </select>
        </div>
        <div className="mt-3 flex flex-wrap gap-2 text-xs">
          <span className="rounded-full bg-secondary px-3 py-1.5 font-bold">
            الإجمالي: {counts.all}
          </span>
          <span className="rounded-full bg-secondary px-3 py-1.5">
            جديد: {counts.open}
          </span>
          <span className="rounded-full bg-secondary px-3 py-1.5">
            قيد المراجعة: {counts.in_review}
          </span>
          <span className="rounded-full bg-secondary px-3 py-1.5">
            بانتظار العميل: {counts.waiting_user}
          </span>
          <span className="rounded-full bg-secondary px-3 py-1.5">
            تم الحل: {counts.resolved}
          </span>
          <span className="rounded-full bg-secondary px-3 py-1.5">
            مغلق: {counts.closed}
          </span>
        </div>
      </section>

      <div className="mt-7 grid gap-5 lg:grid-cols-[minmax(280px,0.8fr)_minmax(0,1.2fr)]">
        <section className="space-y-3" aria-label="قائمة طلبات الدعم">
          <p className="text-xs text-muted-foreground">
            {visibleTickets.length} طلب معروض من آخر 100 طلب بعد التصفية
          </p>
          {visibleTickets.length === 0 ? (
            <div className="surface-card rounded-2xl p-6 text-sm text-muted-foreground">
              لا توجد طلبات ضمن هذا المرشح.
            </div>
          ) : (
            visibleTickets.map((ticket) => (
              <button
                key={ticket.id}
                type="button"
                onClick={() => {
                  setSelectedId(ticket.id);
                  setStatus(
                    ticket.status === "open" ? "in_review" : (ticket.status as TicketStatus),
                  );
                  setResponse("");
                }}
                className={`surface-card w-full rounded-2xl p-4 text-right ${selected?.id === ticket.id ? "border-primary ring-1 ring-primary" : ""}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-bold">{ticket.subject}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {categoryLabels[ticket.category] ?? ticket.category} · {ticket.reference}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-secondary px-2 py-1 text-[11px] font-bold">
                    {statusLabels[ticket.status] ?? ticket.status}
                  </span>
                </div>
                <p className="mt-2 text-[11px] text-muted-foreground">
                  {formatDate(ticket.created_at)}
                </p>
              </button>
            ))
          )}
        </section>

        <section className="surface-card h-fit rounded-2xl p-5 md:p-6">
          {!selected ? (
            <div className="flex min-h-64 flex-col items-center justify-center text-center text-muted-foreground">
              <Headphones className="size-8" />
              <p className="mt-3 text-sm">اختر طلباً لعرض تفاصيله والرد عليه.</p>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3 border-b pb-4">
                <div>
                  <p className="text-xs font-bold text-primary">
                    {categoryLabels[selected.category] ?? selected.category}
                  </p>
                  <h2 className="mt-1 text-xl font-extrabold">{selected.subject}</h2>
                  <p className="mt-2 text-xs text-muted-foreground">
                    {selected.reference} · {formatDate(selected.created_at)}
                  </p>
                </div>
                <span className="rounded-full bg-secondary px-3 py-1.5 text-xs font-bold">
                  {statusLabels[selected.status] ?? selected.status}
                </span>
              </div>
              <p className="whitespace-pre-wrap py-5 text-sm leading-7">{selected.message}</p>
              {selected.admin_response && (
                <div className="mb-5 rounded-xl bg-accent p-4 text-sm leading-7">
                  <b>آخر رد:</b>
                  <p className="mt-1 whitespace-pre-wrap">{selected.admin_response}</p>
                </div>
              )}
              <form onSubmit={submitResponse} className="space-y-4 border-t pt-5">
                <div>
                  <Label htmlFor="moderation-status">الحالة بعد الرد</Label>
                  <select
                    id="moderation-status"
                    value={status}
                    onChange={(event) => setStatus(event.target.value as TicketStatus)}
                    className="mt-2 h-10 w-full rounded-md border bg-background px-3"
                  >
                    <option value="in_review">قيد المراجعة</option>
                    <option value="waiting_user">بانتظار العميل</option>
                    <option value="resolved">تم الحل</option>
                    <option value="closed">إغلاق الطلب</option>
                  </select>
                </div>
                <div>
                  <Label htmlFor="moderation-response">الرد</Label>
                  <Textarea
                    id="moderation-response"
                    value={response}
                    onChange={(event) => setResponse(event.target.value)}
                    minLength={3}
                    maxLength={5000}
                    required
                    className="mt-2 min-h-32"
                    placeholder="اكتب رداً واضحاً للعميل..."
                  />
                </div>
                <Button disabled={busy} className="w-full">
                  <Send className="size-4" /> {busy ? "جارٍ الإرسال..." : "إرسال الرد وحفظ الحالة"}
                </Button>
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  );
}

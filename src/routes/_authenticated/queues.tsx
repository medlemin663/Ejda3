import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ListOrdered, Play, Pause, SkipForward, Square, Ticket, Users } from "lucide-react";
import { toast } from "sonner";
import { accountQuery } from "@/lib/queries";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { EmptyState } from "@/components/EmptyState";

export const Route = createFileRoute("/_authenticated/queues")({
  loader: ({ context }) => context.queryClient.ensureQueryData(accountQuery()),
  head: () => ({
    meta: [
      { title: "الطوابير الرقمية | TIMINIT" },
      {
        name: "description",
        content: "انضم إلى طابور انتظار رقمي لدى الأنشطة المسجلة وتابع رقمك وحالتك من حساب واحد.",
      },
    ],
  }),
  component: QueuesPage,
});

type QueueRow = {
  id: string;
  name: string;
  status: string;
  current_number: number;
  next_number: number;
  average_service_minutes: number;
  business_id: string;
  businesses: { name: string } | null;
};

type TicketRow = {
  id: string;
  ticket_number: number;
  status: string;
  estimated_minutes: number;
  created_at: string;
  queue_id: string;
  service_queues: { name: string; status: string } | null;
};

const queueStatusLabels: Record<string, string> = {
  open: "مفتوح للانضمام",
  paused: "متوقف مؤقتاً",
  closed: "مغلق",
};

const ticketStatusLabels: Record<string, string> = {
  waiting: "في الانتظار",
  serving: "يُخدم الآن",
  completed: "اكتمل",
  skipped: "تم تخطيه",
  cancelled: "أُلغي",
};

function QueuesPage() {
  const { data } = useSuspenseQuery(accountQuery());
  const queryClient = useQueryClient();
  const [busyQueueId, setBusyQueueId] = useState<string | null>(null);
  const [busyTicketId, setBusyTicketId] = useState<string | null>(null);
  const [newQueueName, setNewQueueName] = useState("");
  const [creating, setCreating] = useState(false);
  const businessIds = data.businesses.map((item) => item.id);

  const { data: openQueues = [], refetch: refetchQueues } = useQuery({
    queryKey: ["open-queues"],
    queryFn: async () => {
      const { data: rows, error } = await supabase
        .from("service_queues")
        .select(
          "id,name,status,current_number,next_number,average_service_minutes,business_id,businesses(name)",
        )
        .in("status", ["open", "paused"])
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return (rows ?? []) as unknown as QueueRow[];
    },
    staleTime: 15_000,
  });

  const { data: myTickets = [], refetch: refetchTickets } = useQuery({
    queryKey: ["my-queue-tickets", data.profile.id],
    queryFn: async () => {
      const { data: rows, error } = await supabase
        .from("queue_tickets")
        .select(
          "id,ticket_number,status,estimated_minutes,created_at,queue_id,service_queues(name,status)",
        )
        .eq("customer_id", data.profile.id)
        .in("status", ["waiting", "serving"])
        .order("created_at", { ascending: false })
        .limit(20);
      if (error) throw error;
      return (rows ?? []) as unknown as TicketRow[];
    },
    staleTime: 15_000,
  });

  const { data: ownedQueues = [], refetch: refetchOwned } = useQuery({
    queryKey: ["owned-queues", businessIds],
    enabled: businessIds.length > 0,
    queryFn: async () => {
      const { data: rows, error } = await supabase
        .from("service_queues")
        .select(
          "id,name,status,current_number,next_number,average_service_minutes,business_id,businesses(name)",
        )
        .in("business_id", businessIds)
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return (rows ?? []) as unknown as QueueRow[];
    },
    staleTime: 15_000,
  });

  async function refreshAll() {
    await Promise.all([refetchQueues(), refetchTickets(), refetchOwned()]);
    await queryClient.invalidateQueries({ queryKey: ["account"] });
  }

  async function join(queueId: string) {
    if (busyQueueId) return;
    setBusyQueueId(queueId);
    try {
      const { data: ticketId, error } = await supabase.rpc("join_queue", {
        p_queue_id: queueId,
      });
      if (error) {
        toast.error(error.message);
        return;
      }
      toast.success("تم إصدار رقم انتظارك. تابع حالته أدناه وفي إشعاراتك.");
      void ticketId;
      await refreshAll();
    } catch (error) {
      console.error("[TIMINIT join queue]", error);
      toast.error("تعذر الانضمام إلى الطابور. حاول مرة أخرى.");
    } finally {
      setBusyQueueId(null);
    }
  }

  async function cancel(ticketId: string) {
    if (busyTicketId) return;
    setBusyTicketId(ticketId);
    try {
      const { error } = await supabase.rpc("cancel_queue_ticket", {
        p_ticket_id: ticketId,
      });
      if (error) {
        toast.error(error.message);
        return;
      }
      toast.success("تم إلغاء رقم انتظارك");
      await refreshAll();
    } catch (error) {
      console.error("[TIMINIT cancel queue ticket]", error);
      toast.error("تعذر إلغاء الرقم. حاول مرة أخرى.");
    } finally {
      setBusyTicketId(null);
    }
  }

  async function advance(
    queueId: string,
    action: "next" | "skip" | "pause" | "resume" | "complete",
  ) {
    if (busyQueueId) return;
    setBusyQueueId(queueId);
    try {
      const { error } = await supabase.rpc("advance_queue", {
        p_queue_id: queueId,
        p_action: action,
        p_reason: "",
      });
      if (error) {
        toast.error(error.message);
        return;
      }
      const messages: Record<string, string> = {
        next: "تم استدعاء الرقم التالي",
        skip: "تم تخطي الرقم الحالي",
        pause: "تم إيقاف الطابور مؤقتاً",
        resume: "تم استئناف الطابور",
        complete: "اكتمل الطابور وأُغلق اليوم",
      };
      toast.success(messages[action]);
      await refreshAll();
    } catch (error) {
      console.error("[TIMINIT advance queue]", error);
      toast.error("تعذر تحديث الطابور. حاول مرة أخرى.");
    } finally {
      setBusyQueueId(null);
    }
  }

  async function createQueue() {
    const name = newQueueName.trim();
    if (!name) {
      toast.error("أدخل اسم الطابور أولاً");
      return;
    }
    if (!data.businesses[0]) {
      toast.error("أنشئ نشاطك من الاستوديو أولاً، ثم أنشئ الطابور.");
      return;
    }
    setCreating(true);
    try {
      const { error } = await supabase.from("service_queues").insert({
        business_id: data.businesses[0].id,
        name,
        status: "open",
        average_service_minutes: 10,
      });
      if (error) {
        toast.error(error.message);
        return;
      }
      setNewQueueName("");
      toast.success("تم إنشاء الطابور وفتحه للعملاء");
      await refreshAll();
    } catch (error) {
      console.error("[TIMINIT create queue]", error);
      toast.error("تعذر إنشاء الطابور. حاول مرة أخرى.");
    } finally {
      setCreating(false);
    }
  }

  const waitingByQueue = new Map<string, number>();

  return (
    <div className="section-shell py-8 md:py-10">
      <p className="text-sm font-bold text-primary">TIMINIT QUEUES</p>
      <h1 className="mt-2 text-3xl font-extrabold">الطوابير الرقمية</h1>
      <p className="mt-2 max-w-2xl text-sm leading-7 text-muted-foreground">
        انضم إلى طابور انتظار لدى نشاط مسجل للحصول على رقمك وتقدير وقت الانتظار، وتابع التحديثات في
        مركز الإشعارات. أصحاب الأنشطة يديرون طوابيرهم من هنا مباشرة.
      </p>

      <section className="mt-8">
        <h2 className="flex items-center gap-2 text-xl font-extrabold">
          <Ticket className="text-primary" /> أرقامي النشطة
        </h2>
        {myTickets.length === 0 ? (
          <p className="surface-card mt-4 rounded-2xl p-6 text-sm text-muted-foreground">
            ليس لديك رقم انتظار نشط الآن. انضم إلى أحد الطوابير المفتوحة أدناه وسيظهر رقمك هنا.
          </p>
        ) : (
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {myTickets.map((ticket) => (
              <article key={ticket.id} className="surface-card rounded-2xl p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-extrabold">{ticket.service_queues?.name ?? "طابور"}</h3>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {ticketStatusLabels[ticket.status] ?? ticket.status}
                    </p>
                  </div>
                  <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-secondary text-xl font-extrabold text-secondary-foreground">
                    {ticket.ticket_number}
                  </span>
                </div>
                <p className="mt-3 text-sm text-muted-foreground">
                  التقدير الحالي للانتظار: {ticket.estimated_minutes} دقيقة تقريباً
                </p>
                {ticket.status === "waiting" && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="mt-4"
                    disabled={busyTicketId === ticket.id}
                    onClick={() => void cancel(ticket.id)}
                  >
                    إلغاء رقمي
                  </Button>
                )}
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="mt-10">
        <div className="flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-xl font-extrabold">
            <ListOrdered className="text-primary" /> طوابير مفتوحة للانضمام
          </h2>
          <Button type="button" variant="outline" size="sm" onClick={() => void refreshAll()}>
            تحديث القوائم
          </Button>
        </div>
        {openQueues.length === 0 ? (
          <EmptyState
            icon={Users}
            title="لا توجد طوابير مفتوحة الآن"
            description="عندما يفتح نشاط مسجل طابور انتظار ستظهر هنا ويمكنك الانضمام برقمك فوراً."
            action={false}
          />
        ) : (
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {openQueues.map((queue) => {
              const alreadyWaiting = myTickets.some(
                (ticket) => ticket.queue_id === queue.id && ticket.status === "waiting",
              );
              const waitingCount = Math.max(0, queue.next_number - queue.current_number - 1);
              void waitingByQueue;
              return (
                <article key={queue.id} className="surface-card rounded-2xl p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-extrabold">{queue.name}</h3>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {queue.businesses?.name ?? "نشاط مسجل"}
                      </p>
                    </div>
                    <span className="rounded-full bg-secondary px-2.5 py-1 text-[11px] font-bold text-secondary-foreground">
                      {queueStatusLabels[queue.status] ?? queue.status}
                    </span>
                  </div>
                  <p className="mt-3 text-sm text-muted-foreground">
                    يُخدم الآن الرقم {queue.current_number} · بانتظارك التقديري{" "}
                    {waitingCount * queue.average_service_minutes} دقيقة تقريباً
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    className="mt-4"
                    disabled={busyQueueId === queue.id || queue.status !== "open" || alreadyWaiting}
                    onClick={() => void join(queue.id)}
                  >
                    {alreadyWaiting
                      ? "لديك رقم نشط في هذا الطابور"
                      : "انضم إلى الطابور واحصل على رقمك"}
                  </Button>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {data.businesses.length > 0 && (
        <section className="mt-10">
          <h2 className="flex items-center gap-2 text-xl font-extrabold">
            <Users className="text-primary" /> إدارة طوابير أنشطتي
          </h2>
          <div className="surface-card mt-4 rounded-2xl p-5">
            <Label htmlFor="new-queue-name">
              إنشاء طابور جديد لأول نشاطاتك ({data.businesses[0]?.name})
            </Label>
            <div className="mt-2 flex flex-wrap gap-2">
              <Input
                id="new-queue-name"
                value={newQueueName}
                onChange={(event) => setNewQueueName(event.target.value)}
                maxLength={120}
                placeholder="مثال: طابور الاستقبال الرئيسي"
                className="min-w-56 flex-1"
              />
              <Button type="button" disabled={creating} onClick={() => void createQueue()}>
                {creating ? "جارٍ الإنشاء..." : "إنشاء الطابور"}
              </Button>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              يُفتح الطابور جديداً برقم 0 كالتالي، وبمتوسط خدمة 10 دقائق لكل عميل.
            </p>
          </div>
          {ownedQueues.length === 0 ? (
            <p className="mt-4 rounded-2xl border border-dashed p-6 text-sm text-muted-foreground">
              لا توجد طوابير لأنشطتك بعد. أنشئ أول طابور من النموذج أعلاه.
            </p>
          ) : (
            <div className="mt-4 space-y-4">
              {ownedQueues.map((queue) => (
                <article key={queue.id} className="surface-card rounded-2xl p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="font-extrabold">{queue.name}</h3>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {queue.businesses?.name} · الرقم الحالي {queue.current_number} · التالي{" "}
                        {queue.next_number} · {queueStatusLabels[queue.status] ?? queue.status}
                      </p>
                    </div>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2 border-t pt-4">
                    <Button
                      type="button"
                      size="sm"
                      disabled={busyQueueId === queue.id}
                      onClick={() => void advance(queue.id, "next")}
                    >
                      <Play className="size-4" /> استدعاء التالي
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={busyQueueId === queue.id}
                      onClick={() => void advance(queue.id, "skip")}
                    >
                      <SkipForward className="size-4" /> تخطي الحالي
                    </Button>
                    {queue.status === "paused" ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={busyQueueId === queue.id}
                        onClick={() => void advance(queue.id, "resume")}
                      >
                        استئناف الطابور
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={busyQueueId === queue.id}
                        onClick={() => void advance(queue.id, "pause")}
                      >
                        <Pause className="size-4" /> إيقاف مؤقت
                      </Button>
                    )}
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={busyQueueId === queue.id}
                      onClick={() => void advance(queue.id, "complete")}
                    >
                      <Square className="size-4" /> إنهاء وإغلاق اليوم
                    </Button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}

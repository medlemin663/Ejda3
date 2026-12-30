import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { toast } from "sonner";
import { ArrowDownLeft, ArrowLeft, ArrowUpRight, Wallet } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatDate, formatMRU } from "@/lib/format";
import { supabase } from "@/integrations/supabase/client";

const db = supabase as unknown as SupabaseClient;

type EscrowCase = {
  id: string;
  operation_id: string;
  amount_mru: number;
  status: string;
  buyer_confirmed_at: string | null;
  seller_confirmed_at: string | null;
  dispute_reason: string | null;
  created_at: string;
};

const escrowStatusLabels: Record<string, string> = {
  awaiting_payment: "بانتظار تأكيد الدفع",
  held: "المبلغ معلق",
  awaiting_confirmations: "بانتظار تأكيد الطرفين",
  both_confirmed: "تم تأكيد الطرفين — بانتظار التسوية",
  disputed: "قيد النزاع",
  release_pending: "بانتظار الإفراج",
  released: "تمت التسوية",
  refund_pending: "بانتظار تنفيذ الاسترجاع",
  refunded: "تم الاسترجاع",
  cancelled: "ملغاة",
};

export const Route = createFileRoute("/_authenticated/wallet")({
  head: () => ({
    meta: [
      { title: "محفظتي وكشف الحساب | TIMINIT" },
      {
        name: "description",
        content: "عرض الرصيد المتاح والمعلق وكشف حركات محفظة TIMINIT.",
      },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: WalletPage,
});

function WalletPage() {
  const queryClient = useQueryClient();
  const [disputeReasons, setDisputeReasons] = useState<Record<string, string>>({});
  const balances = useQuery({
    queryKey: ["wallet", "balances"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_my_wallet_balances");
      if (error) throw error;
      return (
        data?.[0] ?? {
          available_mru: 0,
          held_mru: 0,
          total_mru: 0,
        }
      );
    },
  });

  const statement = useQuery({
    queryKey: ["wallet", "statement"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_my_wallet_statement", {
        p_limit: 100,
        p_offset: 0,
      });
      if (error) throw error;
      return data ?? [];
    },
  });

  const escrow = useQuery({
    queryKey: ["wallet", "escrow-cases"],
    queryFn: async () => {
      const { data: auth, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (!auth.user) return [] as EscrowCase[];
      const { data, error } = await db
        .from("escrow_cases")
        .select(
          "id,operation_id,amount_mru,status,buyer_confirmed_at,seller_confirmed_at,dispute_reason,created_at",
        )
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return (data ?? []) as EscrowCase[];
    },
  });

  const confirmEscrow = useMutation({
    mutationFn: async (escrowId: string) => {
      const { error } = await db.rpc("confirm_escrow_completion", {
        p_escrow_id: escrowId,
        p_note: "تم التأكيد من صفحة المحفظة",
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success(
        "تم تسجيل تأكيدك. لا يتم الإفراج عن المبلغ إلا بعد تأكيد الطرفين والتسوية الموثقة.",
      );
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["wallet", "escrow-cases"] }),
        queryClient.invalidateQueries({ queryKey: ["wallet", "balances"] }),
        queryClient.invalidateQueries({ queryKey: ["wallet", "statement"] }),
      ]);
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "تعذر تسجيل التأكيد"),
  });

  const openDispute = useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason: string }) => {
      if (reason.trim().length < 10) throw new Error("اكتب سبباً واضحاً لا يقل عن 10 أحرف");
      const { error } = await db.rpc("open_escrow_dispute", {
        p_escrow_id: id,
        p_reason: reason.trim(),
      });
      if (error) throw error;
    },
    onSuccess: async (_data, variables) => {
      setDisputeReasons((current) => ({ ...current, [variables.id]: "" }));
      toast.success("تم فتح النزاع وإيقاف مسار الإفراج إلى حين المراجعة.");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["wallet", "escrow-cases"] }),
        queryClient.invalidateQueries({ queryKey: ["wallet", "balances"] }),
        queryClient.invalidateQueries({ queryKey: ["wallet", "statement"] }),
      ]);
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "تعذر فتح النزاع"),
  });

  const unavailable = balances.isError || statement.isError;

  return (
    <div className="section-shell py-8 md:py-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm font-bold text-primary">TIMINIT WALLET</p>
          <h1 className="mt-2 flex items-center gap-2 text-3xl font-extrabold">
            <Wallet className="size-8 text-primary" />
            محفظتي
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            سجل مالي منفصل عن نقاط الولاء. هذه الصفحة للعرض فقط؛ لا تنفذ شحناً أو سحباً مالياً.
          </p>
        </div>
        <Button asChild variant="outline">
          <Link to="/account">
            العودة إلى الحساب
            <ArrowLeft />
          </Link>
        </Button>
      </div>

      {unavailable ? (
        <div className="surface-card mt-7 rounded-2xl p-5">
          <h2 className="font-extrabold">المحفظة غير متاحة حالياً</h2>
          <p className="mt-2 text-sm leading-7 text-muted-foreground">
            تعذر تحميل سجل المحفظة. قد تكون ترحيلات المحفظة غير مطبقة على قاعدة البيانات التي تتصل
            بها هذه النسخة. لم نعرض أرصدة افتراضية ولم ننفذ أي حركة مالية.
          </p>
        </div>
      ) : (
        <>
          <div className="mt-7 grid gap-4 md:grid-cols-3">
            <article className="rounded-2xl bg-primary p-5 text-primary-foreground">
              <p className="text-sm text-primary-foreground/75">إجمالي الرصيد الدفتري</p>
              <p className="mt-3 text-3xl font-extrabold">
                {balances.isPending ? "…" : formatMRU(balances.data.total_mru)}
              </p>
            </article>
            <article className="surface-card rounded-2xl p-5">
              <p className="text-sm text-muted-foreground">الرصيد المتاح</p>
              <p className="mt-3 text-2xl font-extrabold text-primary">
                {balances.isPending ? "…" : formatMRU(balances.data.available_mru)}
              </p>
            </article>
            <article className="surface-card rounded-2xl p-5">
              <p className="text-sm text-muted-foreground">الرصيد المعلق</p>
              <p className="mt-3 text-2xl font-extrabold">
                {balances.isPending ? "…" : formatMRU(balances.data.held_mru)}
              </p>
              <p className="mt-2 text-xs text-muted-foreground">
                لا يصبح متاحاً قبل تسوية العملية وفق شروطها.
              </p>
            </article>
          </div>

          <section className="mt-8">
            <div className="mb-4">
              <h2 className="text-xl font-extrabold">حالات الضمان والتسوية</h2>
              <p className="mt-1 text-xs leading-6 text-muted-foreground">
                تأكيد الاستلام أو فتح نزاع لا ينقل أموالاً بحد ذاته. لا تُنفذ التسوية المالية إلا عبر
                تكامل مزود دفع موثوق وبعد مراجعة النزاع عند الحاجة.
              </p>
            </div>
            {escrow.isPending ? (
              <div className="surface-card rounded-2xl p-5 text-sm text-muted-foreground">
                جارٍ تحميل حالات الضمان...
              </div>
            ) : escrow.isError ? (
              <div className="surface-card rounded-2xl p-5 text-sm text-muted-foreground">
                تعذر تحميل حالات الضمان. قد لا تكون ترحيلات الضمان مطبقة على قاعدة البيانات الحالية.
              </div>
            ) : escrow.data.length === 0 ? (
              <EmptyState
                icon={Wallet}
                title="لا توجد عمليات ضمان"
                description="ستظهر هنا العمليات التي أكد مزود الدفع تمويلها ووضع مبلغها في حالة التعليق."
                action={false}
              />
            ) : (
              <div className="space-y-3">
                {escrow.data.map((item) => {
                  const canConfirm = ["held", "awaiting_confirmations"].includes(item.status);
                  const canDispute = [
                    "held",
                    "awaiting_confirmations",
                    "both_confirmed",
                  ].includes(item.status);
                  return (
                    <article key={item.id} className="surface-card rounded-2xl p-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <h3 className="font-bold">عملية ضمان</h3>
                          <p className="mt-1 text-xs text-muted-foreground">
                            <span dir="ltr">{item.id}</span> · {formatDate(item.created_at)}
                          </p>
                        </div>
                        <span className="rounded-full bg-secondary px-3 py-1.5 text-xs font-bold">
                          {escrowStatusLabels[item.status] ?? item.status}
                        </span>
                      </div>
                      <p className="mt-3 text-xl font-extrabold text-primary">
                        {formatMRU(item.amount_mru)}
                      </p>
                      <div className="mt-3 grid gap-2 text-xs text-muted-foreground sm:grid-cols-2">
                        <span>
                          تأكيد المشتري:{" "}
                          {item.buyer_confirmed_at
                            ? formatDate(item.buyer_confirmed_at)
                            : "لم يؤكد بعد"}
                        </span>
                        <span>
                          تأكيد صاحب النشاط:{" "}
                          {item.seller_confirmed_at
                            ? formatDate(item.seller_confirmed_at)
                            : "لم يؤكد بعد"}
                        </span>
                      </div>
                      {item.dispute_reason && (
                        <p className="mt-3 rounded-lg bg-destructive/10 p-3 text-sm">
                          سبب النزاع: {item.dispute_reason}
                        </p>
                      )}
                      {canConfirm && (
                        <Button
                          className="mt-4"
                          size="sm"
                          disabled={confirmEscrow.isPending || openDispute.isPending}
                          onClick={() => confirmEscrow.mutate(item.id)}
                        >
                          تأكيد إتمام العملية
                        </Button>
                      )}
                      {canDispute && (
                        <div className="mt-4 space-y-2">
                          <Label htmlFor={`escrow-dispute-${item.id}`}>
                            فتح نزاع عند وجود مشكلة
                          </Label>
                          <Textarea
                            id={`escrow-dispute-${item.id}`}
                            value={disputeReasons[item.id] ?? ""}
                            onChange={(event) =>
                              setDisputeReasons((current) => ({
                                ...current,
                                [item.id]: event.target.value,
                              }))
                            }
                            minLength={10}
                            maxLength={2000}
                            placeholder="اشرح المشكلة والأدلة المتاحة..."
                          />
                          <Button
                            variant="destructive"
                            size="sm"
                            disabled={
                              openDispute.isPending ||
                              confirmEscrow.isPending ||
                              (disputeReasons[item.id] ?? "").trim().length < 10
                            }
                            onClick={() =>
                              openDispute.mutate({
                                id: item.id,
                                reason: disputeReasons[item.id] ?? "",
                              })
                            }
                          >
                            فتح نزاع وإيقاف التسوية
                          </Button>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          <section className="mt-8">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-extrabold">كشف حركات المحفظة</h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  آخر 100 حركة مسجلة في دفتر المحفظة.
                </p>
              </div>
              <span className="rounded-full bg-secondary px-3 py-1.5 text-xs font-bold text-secondary-foreground">
                {statement.data?.length ?? 0} حركة
              </span>
            </div>
            {statement.isPending ? (
              <div className="surface-card rounded-2xl p-6 text-sm text-muted-foreground">
                جارٍ تحميل كشف الحساب…
              </div>
            ) : statement.data.length === 0 ? (
              <EmptyState
                icon={Wallet}
                title="لا توجد حركات مالية مسجلة"
                description="سيظهر هنا كل شحن أو حجز أو تسوية بعد تأكيده وتسجيله في دفتر المحفظة."
                action={false}
              />
            ) : (
              <div className="space-y-3">
                {statement.data.map((entry) => {
                  const incoming = entry.amount_in_mru > 0;
                  return (
                    <article
                      key={entry.reference + entry.bucket}
                      className="surface-card flex flex-wrap items-center gap-3 rounded-2xl p-4"
                    >
                      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-secondary text-secondary-foreground">
                        {incoming ? (
                          <ArrowDownLeft className="size-5" />
                        ) : (
                          <ArrowUpRight className="size-5" />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <h3 className="font-bold">{entry.description || entry.kind}</h3>
                        <p className="mt-1 text-xs text-muted-foreground">
                          <span dir="ltr">{entry.reference}</span>
                          {" · "}
                          {formatDate(entry.created_at)}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {entry.bucket === "held" ? "رصيد معلق" : "رصيد متاح"}
                          {entry.operation_reference
                            ? ` · العملية ${entry.operation_reference}`
                            : ""}
                        </p>
                      </div>
                      <div className="text-left">
                        <p className={incoming ? "font-extrabold text-primary" : "font-extrabold"}>
                          {incoming ? "+" : "−"}
                          {formatMRU(incoming ? entry.amount_in_mru : entry.amount_out_mru)}
                        </p>
                        <p className="mt-1 text-[11px] text-muted-foreground">
                          بعد الحركة: {formatMRU(entry.balance_after_mru)}
                        </p>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}

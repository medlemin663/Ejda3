import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowDownLeft, ArrowLeft, ArrowUpRight, Wallet } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { Button } from "@/components/ui/button";
import { formatDate, formatMRU } from "@/lib/format";
import { supabase } from "@/integrations/supabase/client";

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

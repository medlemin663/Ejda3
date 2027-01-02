import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useRef, useState } from "react";
import {
  ArrowLeftRight,
  CheckCircle2,
  Copy,
  Info,
  Landmark,
  Send,
  Users,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { accountQuery, pointsQuery } from "@/lib/queries";
import { previewPointRecipient, redeemPoints, transferPoints } from "@/lib/points.functions";
import { formatDate, formatMRU } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/_authenticated/rewards")({
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(accountQuery()),
      context.queryClient.ensureQueryData(pointsQuery()),
    ]);
  },
  head: () => ({
    meta: [
      { title: "محفظة النقاط والإحالات | TIMINIT" },
      {
        name: "description",
        content: "اكتسب النقاط وحوّلها بين المستخدمين أو اطلب استبدالها بالأوقية بتسوية موثقة.",
      },
      { property: "og:title", content: "TIMINIT Rewards" },
      { property: "og:description", content: "نقاط قابلة للتحويل والاستبدال بسجل محاسبي واضح." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: RewardsPage,
});

type Recipient = { id: string; full_name: string; referral_code: string } | null;
function RewardsPage() {
  const { data: account } = useSuspenseQuery(accountQuery());
  const { data } = useSuspenseQuery(pointsQuery());
  const [identifier, setIdentifier] = useState("");
  const [recipient, setRecipient] = useState<Recipient>(null);
  const [transferAmount, setTransferAmount] = useState("1");
  const [transferPassword, setTransferPassword] = useState("");
  const transferKeyRef = useRef<{ fingerprint: string; key: string } | null>(null);
  const [redeemAmount, setRedeemAmount] = useState("1");
  const [phone, setPhone] = useState(account.profile.phone ?? "+222");
  const [redeemPassword, setRedeemPassword] = useState("");
  const preview = useServerFn(previewPointRecipient);
  const transfer = useServerFn(transferPoints);
  const redeem = useServerFn(redeemPoints);
  const transferMutation = useMutation({ mutationFn: transfer });
  const redeemMutation = useMutation({ mutationFn: redeem });
  const received = data.transfers
    .filter((x) => x.recipient_id === data.userId)
    .reduce((sum, x) => sum + x.points, 0);
  const sent = data.transfers
    .filter((x) => x.sender_id === data.userId)
    .reduce((sum, x) => sum + x.points, 0);
  const referralCounts = {
    registered: account.referrals.filter((item) => item.status === "registered").length,
    qualified: account.referrals.filter((item) => item.status === "qualified").length,
    rejected: account.referrals.filter((item) => item.status === "rejected").length,
    suspended: account.referrals.filter((item) => item.status === "suspended").length,
  };
  async function findRecipient() {
    try {
      const result = await preview({ data: { identifier } });
      setRecipient(result);
      if (!result) toast.error("لم نجد مستخدماً بهذا المعرف");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "تعذر البحث");
    }
  }
  async function submitTransfer(event: React.FormEvent) {
    event.preventDefault();
    if (!recipient || transferMutation.isPending) return;
    const fingerprint = `${recipient.id}:${Number(transferAmount)}`;
    const existingTransferKey = transferKeyRef.current;
    const idempotencyKey =
      existingTransferKey?.fingerprint === fingerprint
        ? existingTransferKey.key
        : crypto.randomUUID();
    transferKeyRef.current = { fingerprint, key: idempotencyKey };
    try {
      await transferMutation.mutateAsync({
        data: {
          recipientId: recipient.id,
          points: Number(transferAmount),
          password: transferPassword,
          idempotencyKey,
        },
      });
      transferKeyRef.current = null;
      toast.success("تم تحويل النقاط وإشعار الطرفين");
      setTransferPassword("");
      setRecipient(null);
      setIdentifier("");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "فشل التحويل");
    }
  }
  async function submitRedemption(event: React.FormEvent) {
    event.preventDefault();
    try {
      await redeemMutation.mutateAsync({
        data: {
          points: Number(redeemAmount),
          bankilyPhone: phone,
          password: redeemPassword,
          idempotencyKey: crypto.randomUUID(),
        },
      });
      toast.success("تم إنشاء طلب الاستبدال وحجز النقاط للمراجعة");
      setRedeemPassword("");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "فشل إنشاء الطلب");
    }
  }
  const referralLink = `${window.location.origin}/auth?ref=${encodeURIComponent(account.profile.referral_code)}`;
  async function copyReferralLink() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard API unavailable");
      await navigator.clipboard.writeText(referralLink);
      toast.success("تم نسخ رابط الدعوة");
    } catch {
      const field = document.createElement("textarea");
      field.value = referralLink;
      field.setAttribute("readonly", "");
      field.style.position = "fixed";
      field.style.opacity = "0";
      document.body.appendChild(field);
      field.select();
      const copied = document.execCommand("copy");
      field.remove();
      if (copied) toast.success("تم نسخ رابط الدعوة");
      else toast.info("تعذر النسخ التلقائي؛ انسخ الرابط يدوياً");
    }
  }
  return (
    <div className="section-shell py-8 md:py-10">
      <p className="text-sm font-bold text-primary">TIMINIT WALLET & REWARDS</p>
      <h1 className="mt-2 text-3xl font-extrabold">محفظة النقاط</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        نقطة واحدة = 1 MRU عند الاستبدال. كل عملية مسجلة ومرجعها محفوظ.
      </p>
      <div className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-5">
        {[
          { label: "متاحة", value: data.account?.available_points ?? 0 },
          { label: "معلقة", value: data.account?.pending_points ?? 0 },
          { label: "مستلمة", value: received },
          { label: "مرسلة", value: sent },
          { label: "مستبدلة", value: data.account?.redeemed_points ?? 0 },
        ].map((item) => (
          <div key={item.label} className="surface-card rounded-2xl p-4">
            <p className="text-xs text-muted-foreground">{item.label}</p>
            <p className="mt-2 font-latin text-2xl font-extrabold">{item.value}</p>
          </div>
        ))}
      </div>
      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <section className="surface-card rounded-3xl p-6">
          <div className="flex items-center gap-3">
            <ArrowLeftRight className="text-primary" />
            <h2 className="text-xl font-extrabold">تحويل نقاط لمستخدم</h2>
          </div>
          <div className="mt-5 flex gap-2">
            <Input
              value={identifier}
              onChange={(e) => {
                setIdentifier(e.target.value);
                setRecipient(null);
              }}
              placeholder="الهاتف أو رمز الحساب أو المعرف"
            />
            <Button type="button" variant="outline" onClick={findRecipient}>
              تحقق
            </Button>
          </div>
          {recipient && (
            <div className="mt-3 flex items-center gap-2 rounded-xl bg-secondary p-3 text-sm text-secondary-foreground">
              <CheckCircle2 className="size-5" />
              <span>
                المستلم: <b>{recipient.full_name}</b> ({recipient.referral_code})
              </span>
            </div>
          )}
          <form onSubmit={submitTransfer} className="mt-4 space-y-4">
            <div>
              <Label>عدد النقاط</Label>
              <Input
                type="number"
                min={data.policy.minimum_transfer}
                max={data.account?.available_points ?? 0}
                required
                value={transferAmount}
                onChange={(e) => setTransferAmount(e.target.value)}
                className="mt-2"
              />
              <p className="mt-1 text-xs text-muted-foreground">
                الحد اليومي {data.policy.daily_transfer_limit} والشهري{" "}
                {data.policy.monthly_transfer_limit} نقطة.
              </p>
            </div>
            <div>
              <Label>أكد بكلمة مرور حسابك</Label>
              <Input
                type="password"
                required
                minLength={8}
                value={transferPassword}
                onChange={(e) => setTransferPassword(e.target.value)}
                className="mt-2"
              />
            </div>
            <Button
              disabled={!recipient || transferMutation.isPending || !data.policy.transfer_enabled}
              className="w-full"
            >
              <Send />
              {transferMutation.isPending ? "جارٍ التحويل..." : "تأكيد التحويل"}
            </Button>
          </form>
        </section>
        <section className="surface-card rounded-3xl p-6">
          <div className="flex items-center gap-3">
            <Landmark className="text-primary" />
            <h2 className="text-xl font-extrabold">استبدال النقاط بالأوقية</h2>
          </div>
          <form onSubmit={submitRedemption} className="mt-5 space-y-4">
            <div>
              <Label>عدد النقاط</Label>
              <Input
                type="number"
                min={1}
                max={data.account?.available_points ?? 0}
                required
                value={redeemAmount}
                onChange={(e) => setRedeemAmount(e.target.value)}
                className="mt-2"
              />
              <p className="mt-2 rounded-xl bg-secondary p-3 text-sm text-secondary-foreground">
                المبلغ الناتج:{" "}
                <b>
                  {formatMRU(
                    Number(redeemAmount || 0) * Number(data.policy.redemption_mru_per_point),
                  )}
                </b>
              </p>
            </div>
            <div>
              <Label>رقم Bankily المرتبط بك</Label>
              <Input
                dir="ltr"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="mt-2 text-left"
                placeholder="+222XXXXXXXX"
              />
            </div>
            <div>
              <Label>أكد بكلمة مرور حسابك</Label>
              <Input
                type="password"
                required
                minLength={8}
                value={redeemPassword}
                onChange={(e) => setRedeemPassword(e.target.value)}
                className="mt-2"
              />
            </div>
            <Button
              disabled={redeemMutation.isPending || !data.policy.redemption_enabled}
              className="w-full"
            >
              {redeemMutation.isPending ? "جارٍ إنشاء الطلب..." : "إرسال طلب الاستبدال"}
            </Button>
            <p className="text-xs leading-6 text-muted-foreground">
              تُحجز النقاط للمراجعة ولا تُخصم نهائياً قبل التسوية. الصرف يدوي موثق حتى اعتماد Bankily
              رسمياً، وتُعاد النقاط عند الرفض أو الفشل.
            </p>
          </form>
        </section>
      </div>
      <section className="mt-8 rounded-3xl bg-primary p-6 text-primary-foreground">
        <Users className="size-8 text-sun" />
        <h2 className="mt-4 text-xl font-extrabold">دعوتك تصنع فرقاً</h2>
        <p className="mt-2 text-sm text-primary-foreground/75">
          لا مكافأة على التسجيل؛ الاستحقاق يبدأ بصفقة حقيقية مكتملة ومحصّلة.
        </p>
        <button
          type="button"
          onClick={copyReferralLink}
          className="mt-5 flex w-full items-center justify-between rounded-xl bg-primary-foreground/10 px-4 py-3 text-left text-xs"
          dir="ltr"
        >
          <span className="truncate">{referralLink}</span>
          <Copy className="ml-3 size-4" />
        </button>
        <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            { label: "مسجلون", value: referralCounts.registered },
            { label: "إحالات مؤهلة", value: referralCounts.qualified },
            { label: "مرفوضة", value: referralCounts.rejected },
            { label: "موقوفة", value: referralCounts.suspended },
          ].map((item) => (
            <div key={item.label} className="rounded-xl bg-primary-foreground/10 p-3">
              <p className="text-xs text-primary-foreground/70">{item.label}</p>
              <p className="mt-1 text-xl font-extrabold">{item.value}</p>
            </div>
          ))}
        </div>
      </section>
      <section className="mt-8">
        <h2 className="text-xl font-extrabold">سجل الإحالات</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          لا تُحتسب مكافأة عند التسجيل. تظهر الإحالة مؤهلة فقط بعد تحقق شروط الصفقة المكتملة
          والمحصّلة.
        </p>
        <div className="mt-4 space-y-3">
          {account.referrals.length === 0 ? (
            <p className="surface-card rounded-2xl p-5 text-sm text-muted-foreground">
              لا توجد إحالات مرتبطة برمزك حتى الآن.
            </p>
          ) : (
            account.referrals.map((item) => (
              <article
                key={item.id}
                className="surface-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4"
              >
                <div>
                  <p className="font-bold">إحالة #{item.id.slice(0, 8).toUpperCase()}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {formatDate(item.created_at)}
                  </p>
                </div>
                <span className="rounded-full bg-secondary px-3 py-1 text-xs font-bold text-secondary-foreground">
                  {
                    {
                      registered: "مسجلة – بانتظار صفقة مؤهلة",
                      qualified: "مؤهلة",
                      rejected: "مرفوضة",
                      suspended: "موقوفة للمراجعة",
                    }[item.status]
                  }
                </span>
              </article>
            ))
          )}
        </div>
      </section>
      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <section>
          <h2 className="text-xl font-extrabold">سجل التحويلات</h2>
          <div className="mt-4 space-y-3">
            {data.transfers.length === 0 ? (
              <p className="surface-card rounded-2xl p-5 text-sm text-muted-foreground">
                لا توجد تحويلات بعد.
              </p>
            ) : (
              data.transfers.map((item) => (
                <div key={item.id} className="surface-card rounded-2xl p-4">
                  <div className="flex justify-between">
                    <b>{item.sender_id === data.userId ? "نقاط مرسلة" : "نقاط مستلمة"}</b>
                    <span
                      className={
                        item.sender_id === data.userId ? "text-destructive" : "text-primary"
                      }
                    >
                      {item.sender_id === data.userId ? "-" : "+"}
                      {item.points}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground" dir="ltr">
                    {item.reference}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {formatDate(item.created_at)}
                  </p>
                </div>
              ))
            )}
          </div>
        </section>
        <section>
          <h2 className="text-xl font-extrabold">طلبات الاستبدال</h2>
          <div className="mt-4 space-y-3">
            {data.redemptions.length === 0 ? (
              <p className="surface-card rounded-2xl p-5 text-sm text-muted-foreground">
                لا توجد طلبات استبدال بعد.
              </p>
            ) : (
              data.redemptions.map((item) => (
                <div key={item.id} className="surface-card rounded-2xl p-4">
                  <div className="flex justify-between gap-3">
                    <b>{formatMRU(item.amount_mru)}</b>
                    <span className="rounded-full bg-secondary px-2 py-1 text-xs font-bold text-secondary-foreground">
                      {
                        {
                          pending: "قيد المعالجة",
                          processing: "قيد التسوية",
                          completed: "مكتملة",
                          rejected: "مرفوضة",
                          failed: "فاشلة",
                        }[item.status]
                      }
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">
                    {item.points} نقطة · {formatDate(item.created_at)}
                  </p>
                  {item.provider_reference && (
                    <p className="mt-1 text-xs">
                      مرجع التسوية: <span dir="ltr">{item.provider_reference}</span>
                    </p>
                  )}
                  {item.failure_reason && (
                    <p className="mt-1 flex gap-1 text-xs text-destructive">
                      <XCircle className="size-4" />
                      {item.failure_reason}
                    </p>
                  )}
                </div>
              ))
            )}
          </div>
        </section>
      </div>
      <div className="mt-8 flex gap-3 rounded-2xl bg-accent p-5 text-xs leading-6 text-accent-foreground">
        <Info className="size-5 shrink-0" />
        <p>
          النقاط ليست إيداعاً نقدياً. لا يظهر أي مبلغ على أنه مدفوع قبل تسجيل مرجع التسوية اليدوية أو
          تحقق مزود الدفع الرسمي.
        </p>
      </div>
    </div>
  );
}

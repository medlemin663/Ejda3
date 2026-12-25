import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Copy, Share2, Users, BadgeCheck, Clock3, Building2 } from "lucide-react";
import { toast } from "sonner";
import { accountQuery } from "@/lib/queries";
import { formatDate } from "@/lib/format";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/referrals")({
  loader: ({ context }) => context.queryClient.ensureQueryData(accountQuery()),
  head: () => ({
    meta: [
      { title: "الإحالات والدعوات | TIMINIT" },
      { name: "description", content: "شارك رابط الدعوة وتابع الإحالات ومراحل تأهلها في TIMINIT." },
    ],
  }),
  component: ReferralsPage,
});

const statusLabels: Record<string, string> = {
  registered: "مسجلة – بانتظار صفقة مؤهلة",
  qualified: "مؤهلة",
  rejected: "مرفوضة",
  suspended: "موقوفة للمراجعة",
};

function ReferralsPage() {
  const { data } = useSuspenseQuery(accountQuery());
  const [copied, setCopied] = useState(false);
  const referralLink = `${window.location.origin}/auth?ref=${encodeURIComponent(data.profile.referral_code)}`;
  const counts = {
    registered: data.referrals.filter((item) => item.status === "registered").length,
    qualified: data.referrals.filter((item) => item.status === "qualified").length,
    rejected: data.referrals.filter((item) => item.status === "rejected").length,
    suspended: data.referrals.filter((item) => item.status === "suspended").length,
  };

  async function copyLink() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard API unavailable");
      await navigator.clipboard.writeText(referralLink);
      setCopied(true);
      toast.success("تم نسخ رابط الدعوة");
    } catch {
      const field = document.createElement("textarea");
      field.value = referralLink;
      field.setAttribute("readonly", "");
      field.style.position = "fixed";
      field.style.opacity = "0";
      document.body.appendChild(field);
      field.select();
      const success = document.execCommand("copy");
      field.remove();
      setCopied(success);
      if (success) toast.success("تم نسخ رابط الدعوة");
      else toast.info("انسخ الرابط يدوياً من الحقل");
    }
  }

  async function shareLink() {
    if (!navigator.share) {
      await copyLink();
      return;
    }
    try {
      await navigator.share({
        title: "دعوة TIMINIT",
        text: "انضم إلى منصة TIMINIT للخدمات الذكية",
        url: referralLink,
      });
    } catch (error) {
      if (error instanceof Error && error.name !== "AbortError") toast.error("تعذرت مشاركة الرابط");
    }
  }

  return (
    <div className="section-shell py-8 md:py-10">
      <div className="flex items-center gap-3">
        <div className="grid size-12 place-items-center rounded-2xl bg-primary text-primary-foreground">
          <Users />
        </div>
        <div>
          <p className="text-sm font-bold text-primary">TIMINIT REFERRALS</p>
          <h1 className="text-3xl font-extrabold">الإحالات والدعوات</h1>
        </div>
      </div>
      <p className="mt-3 max-w-2xl text-sm leading-7 text-muted-foreground">
        شارك رمزك مع الأصدقاء وأصحاب الأنشطة، وتابع حالة كل إحالة من التسجيل حتى التأهل.
      </p>

      <section className="mt-8 rounded-3xl bg-primary p-6 text-primary-foreground">
        <p className="text-sm font-bold text-primary-foreground/70">رمز الإحالة الخاص بك</p>
        <p className="mt-2 font-latin text-3xl font-extrabold tracking-widest" dir="ltr">
          {data.profile.referral_code}
        </p>
        <label htmlFor="referral-link" className="mt-5 block text-sm font-bold">
          رابط الدعوة
        </label>
        <input
          id="referral-link"
          readOnly
          value={referralLink}
          dir="ltr"
          className="mt-2 w-full rounded-xl border border-primary-foreground/20 bg-primary-foreground/10 px-4 py-3 text-left text-xs text-primary-foreground outline-none"
        />
        <div className="mt-3 flex flex-wrap gap-2">
          <Button type="button" variant="secondary" onClick={copyLink}>
            <Copy className="size-4" />
            {copied ? "تم النسخ" : "نسخ الرابط"}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="border-primary-foreground/30 bg-transparent text-primary-foreground hover:bg-primary-foreground/10"
            onClick={shareLink}
          >
            <Share2 className="size-4" />
            مشاركة الدعوة
          </Button>
        </div>
      </section>

      <section className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "إجمالي المسجلين", value: data.referrals.length, icon: Users },
          { label: "إحالات مؤهلة", value: counts.qualified, icon: BadgeCheck },
          { label: "بانتظار التأهل", value: counts.registered, icon: Clock3 },
          { label: "مرفوضة أو موقوفة", value: counts.rejected + counts.suspended, icon: Users },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.label} className="surface-card rounded-2xl p-4">
              <Icon className="size-5 text-primary" />
              <p className="mt-3 text-xs text-muted-foreground">{item.label}</p>
              <p className="mt-1 text-2xl font-extrabold">{item.value}</p>
            </div>
          );
        })}
      </section>

      <section className="mt-8">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-xl font-extrabold">سجل الإحالات</h2>
          <span className="text-xs text-muted-foreground">{data.referrals.length} إحالة</span>
        </div>
        <div className="mt-4 space-y-3">
          {data.referrals.length === 0 ? (
            <div className="surface-card rounded-2xl p-6 text-center">
              <Users className="mx-auto size-8 text-muted-foreground" />
              <p className="mt-3 font-bold">لم تسجل إحالات بعد</p>
              <p className="mt-1 text-sm text-muted-foreground">شارك رابطك للبدء.</p>
            </div>
          ) : (
            data.referrals.map((item) => (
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
                  {statusLabels[item.status] ?? "قيد المراجعة"}
                </span>
              </article>
            ))
          )}
        </div>
      </section>
      <section className="mt-8">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-xl font-extrabold">إحالات الأنشطة التجارية</h2>
          <span className="text-xs text-muted-foreground">
            {data.businessReferrals.length} إحالة تجارية
          </span>
        </div>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          هذه الإحالات مستقلة عن دعوات الحسابات الشخصية. يمكن لصاحب النشاط مشاركة رمز نشاطه مع نشاط
          جديد، وتُسجّل المكافأة باسم صاحب النشاط المُحيل.
        </p>
        <div className="mt-4 space-y-3">
          {data.businessReferrals.length === 0 ? (
            <div className="surface-card rounded-2xl p-6 text-center">
              <Building2 className="mx-auto size-8 text-muted-foreground" />
              <p className="mt-3 font-bold">لا توجد إحالات تجارية بعد</p>
              <p className="mt-1 text-sm text-muted-foreground">
                أنشئ نشاطاً وشارك رمز BIZ الخاص به لدعوة أنشطة أخرى.
              </p>
            </div>
          ) : (
            data.businessReferrals.map((item) => (
              <article
                key={item.id}
                className="surface-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4"
              >
                <div>
                  <p className="font-bold">{item.businesses?.name ?? "نشاط تجاري"}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {formatDate(item.created_at)} · {statusLabels[item.status] ?? "قيد المراجعة"}
                  </p>
                  <p className="mt-2 font-latin text-sm font-bold tracking-wider" dir="ltr">
                    {item.referral_code}
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(item.referral_code);
                      toast.success("تم نسخ رمز الإحالة التجارية");
                    } catch {
                      toast.error("تعذر نسخ الرمز؛ يمكنك تحديده ونسخه يدوياً");
                    }
                  }}
                >
                  <Copy className="size-4" />
                  نسخ الرمز
                </Button>
              </article>
            ))
          )}
        </div>
      </section>

      <div className="mt-8 rounded-2xl bg-accent p-5 text-sm leading-7 text-accent-foreground">
        لا تُمنح مكافأة لمجرد التسجيل. لا تتأهل الإحالة إلا بعد صفقة حقيقية مكتملة ومحصّلة، وفق
        قواعد العمولات المعتمدة في المنصة. لا يظهر هنا رصيد مالي غير مستحق.
        <ul className="mt-2 list-inside list-disc">
          <li>لا يمكن إحالة الحساب إلى نفسه، ولكل حساب إحالة واحدة فقط.</li>
          <li>قد تُعلّق الإحالات المشبوهة للمراجعة، ولا تُعدّ الحالة المسجلة رصيداً مستحقاً.</li>
          <li>
            أي عكس لمكافأة عملية ملغاة أو مستردة يجب أن يظهر كقيد عكسي في السجل، لا كتعديل صامت.
          </li>
        </ul>
      </div>
    </div>
  );
}

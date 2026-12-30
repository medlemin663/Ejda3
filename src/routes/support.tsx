import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import {
  ChevronDown,
  Headphones,
  Mail,
  MessageCircle,
  Phone,
  Send,
  ShieldCheck,
  Search,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { createSupportTicket } from "@/lib/support.functions";
import { supportTicketsQuery } from "@/lib/queries";
import { formatDate } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

type SupportCategory = "support" | "complaint" | "report" | "dispute";

export const Route = createFileRoute("/support")({
  head: () => ({
    links: [{ rel: "canonical", href: "https://timinitt.ink/support" }],
    meta: [
      { property: "og:url", content: "https://timinitt.ink/support" },
      { property: "og:site_name", content: "TIMINIT" },
      { property: "og:locale", content: "ar_MR" },
      { title: "الدعم واتصل بنا | TIMINIT" },
      {
        name: "description",
        content:
          "تواصل مع دعم TIMINIT هاتفياً أو عبر واتساب والبريد، وأرسل شكوى أو بلاغاً وتابع حالته.",
      },
      { property: "og:title", content: "دعم TIMINIT" },
      { property: "og:description", content: "فريق الدعم وخدمة العملاء في خدمتك." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SupportPage,
});
const faqs = [
  {
    q: "هل التسجيل يمنح نقاطاً أو عمولة؟",
    a: "لا. لا تُمنح نقاط أو عمولات مقابل التسجيل أو نشر إعلان؛ الاستحقاق مرتبط بصفقة حقيقية مكتملة ومحصّلة.",
  },
  {
    q: "هل الدفع عبر Bankily تلقائي؟",
    a: "ليس بعد. لا نفعّل أي دفع أو صرف تلقائي قبل ربط رسمي واختباره. التحصيل النقدي والتسويات اليدوية موثقة بمرجع.",
  },
  {
    q: "كيف أحمي حسابي؟",
    a: "استخدم كلمة مرور قوية ولا تشارك رموز التحقق. العمليات الحساسة تتطلب تأكيد كلمة المرور، والمدير العام يحتاج مصادقة متعددة العوامل.",
  },
  {
    q: "هل نشر العقار يثبت الملكية؟",
    a: "لا. الإعلان لا يثبت الملكية ولا تظهر شارة توثيق إلا بعد مراجعة وثائق حقيقية وفق الإجراءات.",
  },
];
function SupportPage() {
  const [signedIn, setSignedIn] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [ticketSearch, setTicketSearch] = useState("");
  const [ticketStatus, setTicketStatus] = useState<"all" | "in_review" | "waiting_user" | "resolved" | "closed">("all");
  const [form, setForm] = useState<{
    category: SupportCategory;
    subject: string;
    message: string;
  }>({ category: "support", subject: "", message: "" });
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const create = useServerFn(createSupportTicket);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSignedIn(!!data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, session) => setSignedIn(!!session));
    return () => data.subscription.unsubscribe();
  }, []);
  const { data: tickets = [] } = useQuery({ ...supportTicketsQuery(), enabled: signedIn });
  const ticketCounts = {
    all: tickets.length,
    in_review: tickets.filter((ticket) => ticket.status === "in_review").length,
    waiting_user: tickets.filter((ticket) => ticket.status === "waiting_user").length,
    resolved: tickets.filter((ticket) => ticket.status === "resolved").length,
    closed: tickets.filter((ticket) => ticket.status === "closed").length,
  };
  const normalizedTicketSearch = ticketSearch.trim().toLocaleLowerCase();
  const visibleTickets = tickets.filter((ticket) => {
    const matchesStatus = ticketStatus === "all" || ticket.status === ticketStatus;
    const searchableText = [ticket.reference, ticket.subject, ticket.message]
      .join(" ")
      .toLocaleLowerCase();
    return matchesStatus && (!normalizedTicketSearch || searchableText.includes(normalizedTicketSearch));
  });
  const ticketStatusLabels: Record<string, string> = {
    in_review: "قيد المراجعة",
    waiting_user: "بانتظار ردك",
    resolved: "تم الحل",
    closed: "مغلق",
  };
  const ticketFilters = [
    { value: "all", label: "الكل" },
    { value: "in_review", label: "قيد المراجعة" },
    { value: "waiting_user", label: "بانتظارك" },
    { value: "resolved", label: "تم الحل" },
    { value: "closed", label: "مغلق" },
  ] as const;
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (submitting) return;
    if (!signedIn) {
      navigate({ to: "/auth", search: { redirect: "/support" } });
      return;
    }
    setSubmitting(true);
    try {
      const result = await create({
        data: {
          category: form.category,
          subject: form.subject,
          message: form.message,
        },
      });
      toast.success(`تم إنشاء طلبك ${result.reference}`);
      setForm({ category: "support", subject: "", message: "" });
      await queryClient.invalidateQueries({ queryKey: ["support-tickets"] });
    } catch (error) {
      console.error("[TIMINIT support ticket]", error);
      toast.error(error instanceof Error ? error.message : "تعذر إرسال الطلب");
    } finally {
      setSubmitting(false);
    }
  }
  return (
    <div className="section-shell py-8 md:py-12">
      <div className="rounded-3xl bg-primary p-7 text-primary-foreground md:p-10">
        <Headphones className="size-10 text-sun" />
        <h1 className="mt-4 text-3xl font-extrabold">كيف نساعدك؟</h1>
        <p className="mt-3 max-w-2xl text-sm leading-7 text-primary-foreground/75">
          فريق دعم TIMINIT لخدمة العملاء ومتابعة الشكاوى والبلاغات. لا ترسل كلمات المرور أو رموز
          التحقق لأي شخص.
        </p>
        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          <a
            href="tel:+22244200132"
            className="flex items-center gap-3 rounded-2xl bg-primary-foreground/10 p-4"
          >
            <Phone />
            <div>
              <span className="block text-xs text-primary-foreground/65">اتصل بنا</span>
              <b dir="ltr">+222 44200132</b>
            </div>
          </a>
          <a
            href="https://wa.me/22244200132"
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-3 rounded-2xl bg-primary-foreground/10 p-4"
          >
            <MessageCircle />
            <div>
              <span className="block text-xs text-primary-foreground/65">واتساب</span>
              <b dir="ltr">+222 44200132</b>
            </div>
          </a>
          <a
            href="mailto:Medlemin065@gmail.com"
            className="flex items-center gap-3 rounded-2xl bg-primary-foreground/10 p-4"
          >
            <Mail />
            <div className="min-w-0">
              <span className="block text-xs text-primary-foreground/65">البريد الإلكتروني</span>
              <b className="block truncate text-sm">Medlemin065@gmail.com</b>
            </div>
          </a>
        </div>
      </div>
      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_400px]">
        <section>
          <h2 className="text-2xl font-extrabold">الأسئلة الشائعة</h2>
          <div className="mt-5 space-y-3">
            {faqs.map((item) => (
              <details key={item.q} className="surface-card group rounded-2xl p-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-bold">
                  {item.q}
                  <ChevronDown className="size-5 shrink-0 transition-transform group-open:rotate-180" />
                </summary>
                <p className="mt-3 text-sm leading-7 text-muted-foreground">{item.a}</p>
              </details>
            ))}
          </div>
          <div className="mt-6 flex gap-3 rounded-2xl bg-accent p-5 text-sm leading-7 text-accent-foreground">
            <ShieldCheck className="size-6 shrink-0" />
            <p>
              الدعم لن يطلب كلمة مرورك أو رمز OTP كاملاً. الإبلاغ عن أي تواصل مشبوه يساعدنا على حماية
              المجتمع.
            </p>
          </div>
        </section>
        <form onSubmit={submit} className="surface-card h-fit rounded-2xl p-5">
          <Send className="text-primary" />
          <h2 className="mt-3 text-xl font-extrabold">شكوى أو طلب دعم</h2>
          <div className="mt-4 space-y-4">
            <div>
              <Label>نوع الطلب</Label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value as SupportCategory })}
                className="mt-2 h-10 w-full rounded-md border bg-background px-3"
              >
                <option value="support">استفسار</option>
                <option value="complaint">شكوى</option>
                <option value="report">بلاغ</option>
                <option value="dispute">نزاع</option>
              </select>
            </div>
            <div>
              <Label htmlFor="support-subject">الموضوع</Label>
              <Input
                id="support-subject"
                required
                minLength={3}
                value={form.subject}
                onChange={(e) => setForm({ ...form, subject: e.target.value })}
                className="mt-2"
              />
            </div>
            <div>
              <Label htmlFor="support-message">التفاصيل</Label>
              <Textarea
                id="support-message"
                required
                minLength={10}
                maxLength={5000}
                value={form.message}
                onChange={(e) => setForm({ ...form, message: e.target.value })}
                className="mt-2 min-h-32"
              />
            </div>
            <Button type="submit" disabled={submitting} className="w-full">
              {submitting ? "جارٍ إرسال الطلب..." : signedIn ? "إرسال الطلب" : "سجّل الدخول وأرسل"}
            </Button>
          </div>
        </form>
      </div>
      {signedIn && (
        <section className="mt-10">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-2xl font-extrabold">طلباتي السابقة</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                ابحث برقم الطلب أو الموضوع أو التفاصيل، واعرض الطلبات حسب حالتها.
              </p>
            </div>
            <span className="text-xs text-muted-foreground">{tickets.length} طلباً محمّلاً</span>
          </div>
          {tickets.length > 0 && (
            <div className="mt-4 space-y-3">
              <div className="relative">
                <Search className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={ticketSearch}
                  onChange={(event) => setTicketSearch(event.target.value)}
                  placeholder="ابحث برقم الطلب أو الموضوع..."
                  aria-label="البحث في طلبات الدعم"
                  className="pr-9"
                />
              </div>
              <div className="flex flex-wrap gap-2" aria-label="تصفية طلبات الدعم">
                {ticketFilters.map((filter) => (
                  <Button
                    key={filter.value}
                    type="button"
                    size="sm"
                    variant={ticketStatus === filter.value ? "default" : "outline"}
                    aria-pressed={ticketStatus === filter.value}
                    onClick={() => setTicketStatus(filter.value)}
                  >
                    {filter.label}
                    <span className="ms-1 rounded-full bg-background/20 px-1.5 text-[11px]">
                      {filter.value === "all" ? ticketCounts.all : ticketCounts[filter.value]}
                    </span>
                  </Button>
                ))}
              </div>
            </div>
          )}
          <div className="mt-4 space-y-3">
            {visibleTickets.length === 0 ? (
              <div className="surface-card rounded-2xl p-6 text-center text-sm text-muted-foreground">
                {tickets.length === 0
                  ? "لا توجد طلبات دعم سابقة."
                  : "لا توجد طلبات تطابق البحث والحالة المحددين. غيّر عوامل التصفية."}
              </div>
            ) : (
              visibleTickets.map((ticket) => (
                <article key={ticket.id} className="surface-card rounded-2xl p-5">
                  <div className="flex flex-wrap justify-between gap-2">
                    <h3 className="font-bold">{ticket.subject}</h3>
                    <span className="rounded-full bg-secondary px-3 py-1 text-xs font-bold text-secondary-foreground">
                      {ticketStatusLabels[ticket.status] ?? "حالة غير معروفة"}
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-muted-foreground">{ticket.message}</p>
                  <p className="mt-2 text-xs text-muted-foreground" dir="ltr">
                    {ticket.reference} · {formatDate(ticket.created_at)}
                  </p>
                  {ticket.admin_response && (
                    <div className="mt-4 rounded-xl border border-primary/20 bg-secondary p-4 text-sm">
                      <b>رد فريق الدعم:</b>
                      <p className="mt-1 leading-7">{ticket.admin_response}</p>
                    </div>
                  )}
                </article>
              ))
            )}
          </div>
        </section>
      )}
    </div>
  );
}

import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { MapPin, Search, ShieldCheck, Wrench, X } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { catalogQuery } from "@/lib/queries";
import { calculateRentalEstimate } from "@/lib/rental-pricing";
import { formatMRU, toIso } from "@/lib/format";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { MediaImage } from "@/components/MediaImage";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/rental")({
  validateSearch: z.object({
    q: z.string().trim().max(100).optional().default(""),
    city: z.string().trim().max(80).optional().default(""),
    sort: z.enum(["newest", "price-asc", "price-desc", "deposit"]).optional().default("newest"),
  }),
  loaderDeps: ({ search }) => ({ q: search.q }),
  loader: ({ context, deps }) =>
    context.queryClient.ensureQueryData(catalogQuery(deps.q, "rental")),
  head: () => ({
    links: [{ rel: "canonical", href: "https://timinitt.ink/rental" }],
    meta: [
      { property: "og:url", content: "https://timinitt.ink/rental" },
      { property: "og:site_name", content: "TIMINIT" },
      { property: "og:locale", content: "ar_MR" },
      { title: "تأجير المعدات والأدوات | TIMINIT" },
      {
        name: "description",
        content: "استأجر معدات البناء والزراعة والأدوات المهنية في موريتانيا بمواعيد وأسعار واضحة.",
      },
      { property: "og:title", content: "TIMINIT Rental" },
      { property: "og:description", content: "معدات وأدوات للتأجير عند الحاجة." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: RentalPage,
});
function RentalPage() {
  const filters = Route.useSearch();
  const navigateRoute = Route.useNavigate();
  const { data } = useSuspenseQuery(catalogQuery(filters.q, "rental"));
  const [selected, setSelected] = useState<string | null>(null);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const item = data.rentals.find((x) => x.id === selected);
  const rentalEstimate =
    item && start && end
      ? calculateRentalEstimate(
          start,
          end,
          Number(item.price_per_day_mru),
          Number(item.deposit_mru ?? 0),
        )
      : null;
  const rentals = [...data.rentals]
    .filter((entry) => !filters.city || entry.city === filters.city)
    .sort((a, b) => {
      if (filters.sort === "price-asc")
        return Number(a.price_per_day_mru) - Number(b.price_per_day_mru);
      if (filters.sort === "price-desc")
        return Number(b.price_per_day_mru) - Number(a.price_per_day_mru);
      if (filters.sort === "deposit") return Number(a.deposit_mru) - Number(b.deposit_mru);
      return 0;
    });
  async function book(event: React.FormEvent) {
    event.preventDefault();
    if (loading || !selected) return;

    const startsAt = new Date(start);
    const endsAt = new Date(end);
    if (
      !start ||
      !end ||
      !Number.isFinite(startsAt.getTime()) ||
      !Number.isFinite(endsAt.getTime()) ||
      startsAt.getTime() <= Date.now() ||
      endsAt.getTime() <= startsAt.getTime()
    ) {
      toast.error("اختر فترة تأجير صحيحة تبدأ في المستقبل وتنتهي بعد بدايتها");
      return;
    }

    setLoading(true);
    try {
      const { data: auth, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (!auth.user) {
        navigate({ to: "/auth", search: { redirect: "/rental" } });
        return;
      }

      const { error } = await supabase.rpc("book_rental", {
        p_item_id: selected,
        p_starts_at: toIso(start),
        p_ends_at: toIso(end),
      });
      if (error) {
        const message = error.message.toLowerCase();
        if (
          message.includes("no_overlapping_rentals") ||
          message.includes("exclusion constraint")
        ) {
          toast.error("المعدة محجوزة في هذه الفترة؛ اختر فترة أخرى");
        } else if (message.includes("invalid rental dates")) {
          toast.error("فترة التأجير غير صالحة؛ راجع تاريخ البداية والنهاية");
        } else if (message.includes("rental item unavailable")) {
          toast.error("هذه المعدة لم تعد متاحة للتأجير");
        } else {
          toast.error("تعذر حجز المعدة. تحقق من الفترة وحاول مجدداً");
        }
        return;
      }

      setSelected(null);
      setStart("");
      setEnd("");
      toast.success("تم تسجيل حجز التأجير بنجاح");
      navigate({ to: "/account" });
    } catch (error) {
      console.error("[TIMINIT rental booking]", error);
      toast.error("تعذر الاتصال لإتمام الحجز. تحقق من حجوزاتك قبل إعادة المحاولة.");
    } finally {
      setLoading(false);
    }
  }
  return (
    <>
      <PageHeader
        eyebrow="TIMINIT RENTAL"
        title="المعدة المناسبة، دون شرائها"
        description="أدوات ومعدات للأعمال والمناسبات والمشاريع، بحجز زمني يمنع تضارب الفترات."
        icon={Wrench}
      />
      <div className="section-shell py-8">
        <form
          className="surface-card mb-5 grid gap-3 rounded-2xl p-4 sm:grid-cols-[minmax(0,1fr)_180px_180px_auto] sm:items-end"
          onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            navigateRoute({ search: { ...filters, q: String(form.get("q") ?? "").trim() } });
          }}
        >
          <div>
            <Label htmlFor="rental-search">ابحث عن معدة</Label>
            <Input
              id="rental-search"
              name="q"
              key={filters.q}
              defaultValue={filters.q}
              maxLength={100}
              placeholder="اسم المعدة..."
              className="mt-2"
            />
          </div>
          <div>
            <Label htmlFor="rental-city">المدينة</Label>
            <select
              id="rental-city"
              value={filters.city}
              onChange={(event) =>
                navigateRoute({ search: { ...filters, city: event.target.value } })
              }
              className="mt-2 h-10 w-full rounded-md border bg-background px-3 text-sm"
            >
              <option value="">كل المدن</option>
              {data.cities.map((city) => (
                <option key={city.id} value={city.name_ar}>
                  {city.name_ar}
                </option>
              ))}
            </select>
          </div>
          <div>
            <Label htmlFor="rental-sort">ترتيب حسب</Label>
            <select
              id="rental-sort"
              value={filters.sort}
              onChange={(event) =>
                navigateRoute({
                  search: { ...filters, sort: event.target.value as typeof filters.sort },
                })
              }
              className="mt-2 h-10 w-full rounded-md border bg-background px-3 text-sm"
            >
              <option value="newest">الأحدث</option>
              <option value="price-asc">السعر اليومي: الأقل</option>
              <option value="price-desc">السعر اليومي: الأعلى</option>
              <option value="deposit">الضمان: الأقل</option>
            </select>
          </div>
          <Button type="submit">
            <Search className="size-4" /> بحث
          </Button>
        </form>
        <p className="mb-4 text-xs text-muted-foreground">
          المدينة والفرز يطبقان على النتائج المعروضة من الكتالوج (حتى 30 معدة).
        </p>
        {rentals.length === 0 ? (
          <EmptyState
            icon={Wrench}
            title={filters.q || filters.city ? "لا توجد معدات مطابقة" : "لا توجد معدات متاحة حالياً"}
            description={
              filters.q || filters.city
                ? "غيّر عبارة البحث أو المدينة لإظهار معدات أخرى."
                : "انشر معداتك الحقيقية بسعر اليوم والضمان المطلوب، وستظهر هنا للحجز."
            }
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {rentals.map((rental) => (
              <article key={rental.id} className="surface-card rounded-2xl p-5">
                <MediaImage
                  urls={rental.media_urls ?? []}
                  alt={rental.name}
                  className="mb-4 aspect-[16/9] w-full"
                />
                <div className="flex items-center justify-between">
                  <span className="grid size-12 place-items-center rounded-2xl bg-secondary text-secondary-foreground">
                    <Wrench />
                  </span>
                  {Number(rental.deposit_mru) > 0 && (
                    <span className="flex items-center gap-1 text-xs text-muted-foreground">
                      <ShieldCheck className="size-4" />
                      ضمان: {formatMRU(rental.deposit_mru)}
                    </span>
                  )}
                </div>
                <h2 className="mt-4 text-lg font-bold">{rental.name}</h2>
                <p className="mt-2 line-clamp-2 min-h-10 text-xs leading-5 text-muted-foreground">
                  {rental.description || "معدة متاحة للتأجير من نشاط مسجل على TIMINIT."}
                </p>
                <p className="mt-3 flex items-center gap-1 text-xs text-muted-foreground">
                  <MapPin className="size-4" />
                  {rental.businesses?.name} · {rental.city}
                </p>
                <div className="mt-5 flex items-center justify-between">
                  <div>
                    <strong className="text-primary">{formatMRU(rental.price_per_day_mru)}</strong>
                    <span className="text-xs text-muted-foreground"> / يوم</span>
                  </div>
                  <Button size="sm" disabled={loading} onClick={() => setSelected(rental.id)}>
                    احجز المعدة
                  </Button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
      {item && (
        <div
          className="fixed inset-0 z-50 grid place-items-end bg-foreground/45 sm:place-items-center sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget && !loading) setSelected(null);
          }}
        >
          <form
            onSubmit={book}
            className="w-full max-w-lg rounded-t-3xl bg-card p-6 sm:rounded-3xl"
            role="dialog"
            aria-modal="true"
          >
            <div className="flex justify-between">
              <div>
                <p className="text-xs font-bold text-primary">فترة التأجير</p>
                <h2 className="mt-1 text-xl font-extrabold">{item.name}</h2>
              </div>
              <button
                type="button"
                disabled={loading}
                onClick={() => setSelected(null)}
                aria-label="إغلاق"
              >
                <X />
              </button>
            </div>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="rental-start">بداية التأجير</Label>
                <Input
                  id="rental-start"
                  type="datetime-local"
                  required
                  disabled={loading}
                  value={start}
                  onChange={(e) => setStart(e.target.value)}
                  min={new Date(Date.now() + 3600000).toISOString().slice(0, 16)}
                  className="mt-2"
                />
              </div>
              <div>
                <Label htmlFor="rental-end">نهاية التأجير</Label>
                <Input
                  id="rental-end"
                  type="datetime-local"
                  required
                  disabled={loading}
                  value={end}
                  onChange={(e) => setEnd(e.target.value)}
                  min={start || undefined}
                  className="mt-2"
                />
              </div>
            </div>
            <div className="mt-5 rounded-xl bg-muted p-4 text-sm">
              <div className="flex items-center justify-between gap-3">
                <span>السعر اليومي</span>
                <strong className="text-primary">{formatMRU(item.price_per_day_mru)}</strong>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                يحتسب النظام المدة الفعلية، وأي جزء من يوم بدأ يُحتسب يوماً كاملاً.
              </p>
              {rentalEstimate ? (
                <div className="mt-4 space-y-2 border-t pt-3" aria-live="polite">
                  <div className="flex items-center justify-between gap-3">
                    <span>المدة المحتسبة</span>
                    <strong>{rentalEstimate.billableDays} يوم</strong>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span>قيمة الإيجار التقديرية</span>
                    <strong className="text-primary">
                      {formatMRU(rentalEstimate.rentalSubtotalMru)}
                    </strong>
                  </div>
                  {rentalEstimate.depositMru > 0 && (
                    <div className="flex items-center justify-between gap-3">
                      <span>الضمان المعلن</span>
                      <strong>{formatMRU(rentalEstimate.depositMru)}</strong>
                    </div>
                  )}
                  <p className="pt-1 text-xs text-muted-foreground">
                    تقدير أولي من السعر المنشور؛ لا يؤكد توفر المعدة أو إتمام الحجز. يظهر الضمان
                    منفصلاً عن قيمة الإيجار.
                  </p>
                </div>
              ) : (
                <p className="mt-3 text-xs text-muted-foreground">
                  اختر تاريخ البداية والنهاية لعرض تقدير مدة الإيجار وقيمته.
                </p>
              )}
            </div>
            <Button type="submit" disabled={loading} className="mt-5 h-11 w-full">
              {loading ? "جارٍ التحقق من التوفر..." : "تأكيد حجز التأجير"}
            </Button>
          </form>
        </div>
      )}
    </>
  );
}

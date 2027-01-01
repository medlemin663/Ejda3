import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { CalendarCheck2, Clock3, MapPin, Search, X, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { catalogQuery } from "@/lib/queries";
import { buildWhatsAppUrl } from "@/lib/whatsapp";
import { formatMRU, toIso } from "@/lib/format";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { MediaImage } from "@/components/MediaImage";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export const Route = createFileRoute("/services")({
  validateSearch: z.object({
    q: z.string().trim().max(100).optional().default(""),
    city: z.string().trim().max(80).optional().default(""),
    minPrice: z
      .string()
      .regex(/^\d{0,10}$/)
      .optional()
      .default(""),
    maxPrice: z
      .string()
      .regex(/^\d{0,10}$/)
      .optional()
      .default(""),
    maxDuration: z
      .string()
      .regex(/^\d{0,4}$/)
      .optional()
      .default(""),
    sort: z.enum(["newest", "price-asc", "price-desc", "duration"]).optional().default("newest"),
  }),
  loaderDeps: ({ search }) => ({ q: search.q }),
  loader: ({ context, deps }) =>
    context.queryClient.ensureQueryData(catalogQuery(deps.q, "services")),
  head: () => ({
    links: [{ rel: "canonical", href: "https://timinitt.ink/services" }],
    meta: [
      { property: "og:url", content: "https://timinitt.ink/services" },
      { property: "og:site_name", content: "TIMINIT" },
      { property: "og:locale", content: "ar_MR" },
      { title: "الخدمات والمواعيد | TIMINIT" },
      {
        name: "description",
        content: "احجز خدمات مهنية وحرفية ومنزلية في موريتانيا بمواعيد واضحة ودون حجز مزدوج.",
      },
      { property: "og:title", content: "TIMINIT Services" },
      { property: "og:description", content: "اختر خدمتك وموعدك من مقدمي خدمات محليين." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ServicesPage,
});

function ServicesPage() {
  const filters = Route.useSearch();
  const navigateRoute = Route.useNavigate();
  const { data } = useSuspenseQuery(catalogQuery(filters.q, "services"));
  const [selected, setSelected] = useState<string | null>(null);
  const [date, setDate] = useState("");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const service = data.services.find((item) => item.id === selected);
  const services = [...data.services]
    .filter((item) => !filters.city || item.city === filters.city)
    .filter((item) => !filters.minPrice || Number(item.price_mru) >= Number(filters.minPrice))
    .filter((item) => !filters.maxPrice || Number(item.price_mru) <= Number(filters.maxPrice))
    .filter((item) => !filters.maxDuration || item.duration_minutes <= Number(filters.maxDuration))
    .sort((a, b) => {
      if (filters.sort === "price-asc") return Number(a.price_mru) - Number(b.price_mru);
      if (filters.sort === "price-desc") return Number(b.price_mru) - Number(a.price_mru);
      if (filters.sort === "duration") return a.duration_minutes - b.duration_minutes;
      return 0;
    });
  async function book(event: React.FormEvent) {
    event.preventDefault();
    if (loading || !selected) return;

    const startsAt = new Date(date);
    if (!date || !Number.isFinite(startsAt.getTime()) || startsAt.getTime() <= Date.now()) {
      toast.error("اختر تاريخاً ووقتاً صحيحين في المستقبل");
      return;
    }

    setLoading(true);
    try {
      const { data: auth, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (!auth.user) {
        navigate({ to: "/auth", search: { redirect: "/services" } });
        return;
      }

      const { error } = await supabase.rpc("book_appointment", {
        p_service_id: selected,
        p_starts_at: toIso(date),
        p_notes: notes.trim(),
      });
      if (error) {
        const message = error.message.toLowerCase();
        if (
          message.includes("no_overlapping_appointments") ||
          message.includes("exclusion constraint")
        ) {
          toast.error("هذا الموعد محجوز بالفعل؛ اختر وقتاً آخر");
        } else if (message.includes("appointment must be in the future")) {
          toast.error("انتهى الوقت المحدد؛ اختر موعداً مستقبلياً");
        } else if (message.includes("service unavailable")) {
          toast.error("هذه الخدمة لم تعد متاحة للحجز");
          await queryClient.invalidateQueries({ queryKey: ["catalog", "services"] });
        } else {
          toast.error("تعذر حجز الموعد. تحقق من البيانات وحاول مجدداً");
        }
        return;
      }

      setSelected(null);
      setDate("");
      setNotes("");
      toast.success("تم تسجيل حجزك بنجاح");
      await queryClient.invalidateQueries({ queryKey: ["account"] });
      await queryClient.invalidateQueries({ queryKey: ["catalog", "services"] });
      navigate({ to: "/account" });
    } catch (error) {
      console.error("[TIMINIT service booking]", error);
      toast.error("تعذر الاتصال لإتمام الحجز. تحقق من حجوزاتك قبل إعادة المحاولة.");
    } finally {
      setLoading(false);
    }
  }
  return (
    <>
      <PageHeader
        eyebrow="TIMINIT SERVICES"
        title="خبرتك المطلوبة، في موعدك"
        description="خدمات مهنية وحرفية ومنزلية، بسعر ومدة واضحين وحجز يمنع تضارب المواعيد."
        icon={CalendarCheck2}
      />
      <div className="section-shell py-8">
        <form
          id="services-search-form"
          className="surface-card mb-5 grid gap-3 rounded-2xl p-4 sm:grid-cols-[minmax(0,1fr)_180px_180px_auto] sm:items-end"
          onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            navigateRoute({
              search: {
                ...filters,
                q: String(form.get("q") ?? "").trim(),
                minPrice: String(form.get("minPrice") ?? ""),
                maxPrice: String(form.get("maxPrice") ?? ""),
                maxDuration: String(form.get("maxDuration") ?? ""),
              },
            });
          }}
        >
          <div>
            <Label htmlFor="services-search">ابحث عن خدمة</Label>
            <Input
              id="services-search"
              name="q"
              key={filters.q}
              defaultValue={filters.q}
              maxLength={100}
              placeholder="اسم الخدمة..."
              className="mt-2"
            />
          </div>
          <div>
            <Label htmlFor="services-city">المدينة</Label>
            <select
              id="services-city"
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
            <Label htmlFor="services-sort">ترتيب حسب</Label>
            <select
              id="services-sort"
              value={filters.sort}
              onChange={(event) =>
                navigateRoute({
                  search: { ...filters, sort: event.target.value as typeof filters.sort },
                })
              }
              className="mt-2 h-10 w-full rounded-md border bg-background px-3 text-sm"
            >
              <option value="newest">الأحدث</option>
              <option value="price-asc">السعر: الأقل</option>
              <option value="price-desc">السعر: الأعلى</option>
              <option value="duration">الأقصر مدة</option>
            </select>
          </div>
          <Button type="submit">
            <Search className="size-4" /> بحث
          </Button>
        </form>
        <div className="mb-4 grid gap-3 rounded-xl border bg-card p-3 sm:grid-cols-3">
          <div>
            <Label htmlFor="services-min-price">أقل سعر (MRU)</Label>
            <Input
              key={filters.minPrice}
              id="services-min-price"
              name="minPrice"
              form="services-search-form"
              type="number"
              min="0"
              inputMode="numeric"
              defaultValue={filters.minPrice}
              placeholder="0"
            />
          </div>
          <div>
            <Label htmlFor="services-max-price">أعلى سعر (MRU)</Label>
            <Input
              key={filters.maxPrice}
              id="services-max-price"
              name="maxPrice"
              form="services-search-form"
              type="number"
              min="0"
              inputMode="numeric"
              defaultValue={filters.maxPrice}
              placeholder="بدون حد"
            />
          </div>
          <div>
            <Label htmlFor="services-max-duration">أقصى مدة (دقيقة)</Label>
            <Input
              key={filters.maxDuration}
              id="services-max-duration"
              name="maxDuration"
              form="services-search-form"
              type="number"
              min="1"
              max="9999"
              inputMode="numeric"
              defaultValue={filters.maxDuration}
              placeholder="أي مدة"
            />
          </div>
        </div>
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted-foreground">مدة سريعة:</span>
          {[30, 60, 120].map((minutes) => (
            <Button
              key={minutes}
              type="button"
              size="sm"
              variant={filters.maxDuration === String(minutes) ? "default" : "outline"}
              onClick={() =>
                navigateRoute({ search: { ...filters, maxDuration: String(minutes) } })
              }
            >
              حتى {minutes} دقيقة
            </Button>
          ))}
        </div>
        <div className="mb-4 flex justify-end">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              navigateRoute({
                search: {
                  q: "",
                  city: "",
                  minPrice: "",
                  maxPrice: "",
                  maxDuration: "",
                  sort: "newest",
                },
              })
            }
          >
            مسح مرشحات الخدمات
          </Button>
        </div>
        <p className="mb-4 text-xs text-muted-foreground">
          {services.length} خدمة مطابقة · تُطبّق حدود السعر والمدة والمدينة على نتائج
          الكتالوج (حتى 30 خدمة).
        </p>
        {services.length === 0 ? (
          <EmptyState
            icon={CalendarCheck2}
            title={
              filters.q ||
              filters.city ||
              filters.minPrice ||
              filters.maxPrice ||
              filters.maxDuration
                ? "لا توجد خدمات مطابقة"
                : "لا توجد خدمات منشورة بعد"
            }
            description={
              filters.q ||
              filters.city ||
              filters.minPrice ||
              filters.maxPrice ||
              filters.maxDuration
                ? "وسّع نطاق السعر أو المدة أو امسح المرشحات لإظهار خدمات أخرى."
                : "أضف خدمتك الحقيقية وحدد سعرها ومدتها ومدينتك لتظهر هنا ويمكن حجزها."
            }
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {services.map((item) => {
              const whatsappUrl = buildWhatsAppUrl(
                item.businesses?.phone,
                `مرحباً، أود الاستفسار عن خدمة: ${item.name}`,
              );
              return (
                <article key={item.id} className="surface-card flex flex-col rounded-2xl p-5">
                  <MediaImage
                    urls={item.image_url?.startsWith("https://") ? [item.image_url] : []}
                    alt={item.name}
                    className="mb-4 aspect-[16/9] w-full"
                  />
                  <div className="flex items-center justify-between">
                    <span className="grid size-12 place-items-center rounded-2xl bg-secondary text-secondary-foreground">
                      <CalendarCheck2 />
                    </span>
                    <span className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Clock3 className="size-4" />
                      {item.duration_minutes} دقيقة
                    </span>
                  </div>
                  <h2 className="mt-4 text-lg font-bold">{item.name}</h2>
                  <p className="mt-2 line-clamp-2 min-h-10 text-xs leading-5 text-muted-foreground">
                    {item.description || "خدمة مقدمة عبر صفحة نشاط مسجلة على TIMINIT."}
                  </p>
                  <p className="mt-3 flex items-center gap-1 text-xs text-muted-foreground">
                    <MapPin className="size-4" />
                    {item.businesses?.name} · {item.city}
                  </p>
                  <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
                    <strong className="text-primary">{formatMRU(item.price_mru)}</strong>
                    <div className="flex items-center gap-2">
                      {whatsappUrl && (
                        <a
                          href={whatsappUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`التواصل عبر واتساب بشأن ${item.name}`}
                          className="inline-flex h-9 items-center gap-1 rounded-md border px-3 text-xs font-semibold hover:bg-accent"
                        >
                          <MessageCircle className="size-4" />
                          واتساب
                        </a>
                      )}
                      <Button size="sm" disabled={loading} onClick={() => setSelected(item.id)}>
                        احجز موعداً
                      </Button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
      {service && (
        <div
          className="fixed inset-0 z-50 grid place-items-end bg-foreground/45 p-0 sm:place-items-center sm:p-4"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget && !loading) setSelected(null);
          }}
        >
          <form
            onSubmit={book}
            className="w-full max-w-lg rounded-t-3xl bg-card p-6 shadow-2xl sm:rounded-3xl"
            role="dialog"
            aria-modal="true"
            aria-label={`حجز ${service.name}`}
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-bold text-primary">حجز موعد</p>
                <h2 className="mt-1 text-xl font-extrabold">{service.name}</h2>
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
            <div className="mt-5">
              <Label htmlFor="appointment-date">التاريخ والوقت</Label>
              <Input
                id="appointment-date"
                type="datetime-local"
                required
                disabled={loading}
                value={date}
                onChange={(e) => setDate(e.target.value)}
                min={new Date(Date.now() + 3600000).toISOString().slice(0, 16)}
                className="mt-2 h-11"
              />
            </div>
            <div className="mt-4">
              <Label htmlFor="appointment-notes">تفاصيل الخدمة</Label>
              <Textarea
                id="appointment-notes"
                maxLength={1000}
                disabled={loading}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="mt-2"
                placeholder="اشرح لمقدم الخدمة ما تحتاجه..."
              />
            </div>
            <div className="mt-5 flex items-center justify-between rounded-xl bg-muted p-4">
              <span className="text-sm">سعر الخدمة</span>
              <strong className="text-primary">{formatMRU(service.price_mru)}</strong>
            </div>
            <Button type="submit" disabled={loading} className="mt-5 h-11 w-full">
              {loading ? "جارٍ التحقق من الموعد..." : "تأكيد الحجز"}
            </Button>
          </form>
        </div>
      )}
    </>
  );
}

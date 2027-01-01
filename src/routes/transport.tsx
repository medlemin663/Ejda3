import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import {
  ArrowLeft,
  BusFront,
  CalendarDays,
  Users,
  X,
  Search,
  RotateCcw,
  MessageCircle,
} from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { catalogQuery } from "@/lib/queries";
import { formatDate, formatMRU } from "@/lib/format";
import { buildWhatsAppUrl } from "@/lib/whatsapp";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const searchSchema = z.object({
  from: z.string().trim().max(80).optional().default(""),
  to: z.string().trim().max(80).optional().default(""),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .or(z.literal(""))
    .optional()
    .default(""),
  maxPrice: z
    .string()
    .regex(/^\d{0,10}$/)
    .optional()
    .default(""),
  minSeats: z
    .string()
    .regex(/^\d{0,2}$/)
    .optional()
    .default(""),
  sort: z.enum(["departure", "price-asc", "price-desc", "seats"]).optional().default("departure"),
});

export const Route = createFileRoute("/transport")({
  validateSearch: searchSchema,
  loader: ({ context }) => context.queryClient.ensureQueryData(catalogQuery("", "transport")),
  head: () => ({
    links: [{ rel: "canonical", href: "https://timinitt.ink/transport" }],
    meta: [
      { property: "og:url", content: "https://timinitt.ink/transport" },
      { property: "og:site_name", content: "TIMINIT" },
      { property: "og:locale", content: "ar_MR" },
      { title: "النقل والرحلات | TIMINIT" },
      {
        name: "description",
        content:
          "ابحث عن رحلات شركات النقل بين المدن الموريتانية حسب الانطلاق والوجهة والتاريخ، واحجز مقعدك.",
      },
      { property: "og:title", content: "TIMINIT Transport" },
      { property: "og:description", content: "رحلات ومقاعد بين المدن الموريتانية." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: TransportPage,
});

function TransportPage() {
  const filters = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const { data } = useSuspenseQuery(catalogQuery("", "transport"));
  const [selected, setSelected] = useState<string | null>(null);
  const [seat, setSeat] = useState("1");
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const queryClient = useQueryClient();

  const trips = useMemo(
    () =>
      data.trips
        .filter((item) => {
          const origin = item.routes?.origin ?? "";
          const destination = item.routes?.destination ?? "";
          const fromMatch =
            !filters.from || origin.toLocaleLowerCase().includes(filters.from.toLocaleLowerCase());
          const toMatch =
            !filters.to || destination.toLocaleLowerCase().includes(filters.to.toLocaleLowerCase());
          const dateMatch = !filters.date || item.departure_at.slice(0, 10) === filters.date;
          const priceMatch =
            !filters.maxPrice || Number(item.price_mru) <= Number(filters.maxPrice);
          const seatsMatch = !filters.minSeats || item.seats_available >= Number(filters.minSeats);
          return (
            fromMatch &&
            toMatch &&
            dateMatch &&
            priceMatch &&
            seatsMatch &&
            item.seats_available > 0
          );
        })
        .sort((a, b) => {
          if (filters.sort === "price-asc") return Number(a.price_mru) - Number(b.price_mru);
          if (filters.sort === "price-desc") return Number(b.price_mru) - Number(a.price_mru);
          if (filters.sort === "seats") return b.seats_available - a.seats_available;
          return new Date(a.departure_at).getTime() - new Date(b.departure_at).getTime();
        }),
    [data.trips, filters.from, filters.to, filters.date, filters.maxPrice, filters.minSeats, filters.sort],
  );

  const trip = data.trips.find((item) => item.id === selected);

  async function book(event: React.FormEvent) {
    event.preventDefault();
    if (loading || !selected || !trip) return;
    const seatNumber = Number(seat);
    if (!Number.isInteger(seatNumber) || seatNumber < 1 || seatNumber > 100) {
      toast.error("أدخل رقم مقعد صحيحاً");
      return;
    }
    if (name.trim().length < 2) {
      toast.error("أدخل اسم المسافر كاملاً");
      return;
    }

    setLoading(true);
    try {
      const { data: auth, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (!auth.user) {
        navigate({ to: "/auth", search: { redirect: "/transport" } });
        return;
      }

      const { error } = await supabase.rpc("book_trip", {
        p_trip_id: selected,
        p_seat_number: seatNumber,
        p_passenger_name: name.trim(),
      });
      if (error) {
        if (error.message.includes("one_active_passenger")) {
          toast.error("هذا المقعد محجوز، اختر مقعداً آخر");
        } else if (error.message.includes("No seats")) {
          toast.error("اكتملت مقاعد هذه الرحلة");
        } else {
          toast.error("تعذر حجز المقعد، تحقق من الرقم وحاول مجدداً");
        }
        await queryClient.invalidateQueries({ queryKey: ["catalog"] });
        return;
      }

      toast.success(`تم حجز المقعد ${seatNumber} بنجاح`);
      setSelected(null);
      setName("");
      setSeat("1");
      await queryClient.invalidateQueries({ queryKey: ["catalog"] });
      await queryClient.invalidateQueries({ queryKey: ["account"] });
      navigate({ to: "/account" });
    } catch (error) {
      console.error("[TIMINIT trip booking]", error);
      toast.error(
        "تعذر الاتصال لإتمام الحجز. لم نؤكد إنشاءه؛ تحقق من سجل عملياتك قبل إعادة المحاولة.",
      );
    } finally {
      setLoading(false);
    }
  }

  function updateFilters(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    navigate({
      search: {
        from: String(form.get("from") ?? "").trim(),
        to: String(form.get("to") ?? "").trim(),
        date: String(form.get("date") ?? ""),
        maxPrice: String(form.get("maxPrice") ?? ""),
        minSeats: String(form.get("minSeats") ?? ""),
        sort: filters.sort,
      },
    });
  }

  return (
    <>
      <PageHeader
        eyebrow="TIMINIT TRANSPORT"
        title="وجهتك القادمة تبدأ من هنا"
        description="ابحث عن رحلات شركات النقل بين المدن حسب نقطة الانطلاق والوجهة والتاريخ، ثم اختر مقعدك."
        icon={BusFront}
      />
      <div className="section-shell py-8">
        <form
          onSubmit={updateFilters}
          id="trip-search-form"
          className="surface-card mb-7 grid gap-3 rounded-2xl p-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_180px_auto_auto] lg:items-end"
        >
          <div>
            <Label htmlFor="trip-from">من مدينة</Label>
            <Input
              key={filters.from}
              id="trip-from"
              name="from"
              defaultValue={filters.from}
              maxLength={80}
              placeholder="مثال: نواكشوط"
              className="mt-2"
            />
          </div>
          <div>
            <Label htmlFor="trip-to">إلى مدينة</Label>
            <Input
              key={filters.to}
              id="trip-to"
              name="to"
              defaultValue={filters.to}
              maxLength={80}
              placeholder="مثال: أطار"
              className="mt-2"
            />
          </div>
          <Button
            type="button"
            variant="outline"
            className="h-10 self-end"
            aria-label="تبديل مدينة الانطلاق والوجهة"
            onClick={() => navigate({ search: { ...filters, from: filters.to, to: filters.from } })}
          >
            تبديل الاتجاه
          </Button>
          <div>
            <Label htmlFor="trip-date">تاريخ السفر</Label>
            <Input
              key={filters.date}
              id="trip-date"
              name="date"
              type="date"
              defaultValue={filters.date}
              min={new Date().toISOString().slice(0, 10)}
              className="mt-2"
            />
          </div>
          <div>
            <Label htmlFor="trip-sort">ترتيب الرحلات</Label>
            <select
              id="trip-sort"
              name="sort"
              value={filters.sort}
              onChange={(event) =>
                navigate({
                  search: { ...filters, sort: event.target.value as typeof filters.sort },
                })
              }
              className="mt-2 h-10 w-full rounded-md border bg-background px-3 text-sm"
            >
              <option value="departure">موعد المغادرة</option>
              <option value="price-asc">السعر: الأقل</option>
              <option value="price-desc">السعر: الأعلى</option>
              <option value="seats">المقاعد الأكثر</option>
            </select>
          </div>
          <Button type="submit" className="h-10">
            <Search className="size-4" />
            بحث عن رحلة
          </Button>
          <Button
            type="button"
            variant="outline"
            className="h-10"
            onClick={() =>
              navigate({
                search: {
                  from: "",
                  to: "",
                  date: "",
                  maxPrice: "",
                  minSeats: "",
                  sort: "departure",
                },
              })
            }
          >
            <RotateCcw className="size-4" />
            مسح
          </Button>
        </form>

        <div className="mb-5 grid gap-3 rounded-xl border bg-card p-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="trip-max-price">أقصى سعر للتذكرة (MRU)</Label>
            <Input
              key={filters.maxPrice}
              id="trip-max-price"
              name="maxPrice"
              form="trip-search-form"
              type="number"
              min="0"
              inputMode="numeric"
              defaultValue={filters.maxPrice}
              placeholder="أي سعر"
            />
          </div>
          <div>
            <Label htmlFor="trip-min-seats">الحد الأدنى للمقاعد المتاحة</Label>
            <Input
              key={filters.minSeats}
              id="trip-min-seats"
              name="minSeats"
              form="trip-search-form"
              type="number"
              min="1"
              max="99"
              inputMode="numeric"
              defaultValue={filters.minSeats}
              placeholder="1"
            />
          </div>
        </div>
        <div className="mb-5 flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted-foreground">بحث سريع بالتاريخ:</span>
          {[
            { label: "اليوم", offset: 0 },
            { label: "غداً", offset: 1 },
            { label: "بعد غد", offset: 2 },
          ].map((option) => {
            const date = new Date();
            date.setDate(date.getDate() + option.offset);
            const value = date.toISOString().slice(0, 10);
            return (
              <Button
                key={option.offset}
                type="button"
                size="sm"
                variant={filters.date === value ? "default" : "outline"}
                onClick={() => navigate({ search: { ...filters, date: value } })}
              >
                {option.label}
              </Button>
            );
          })}
        </div>
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-lg font-extrabold">الرحلات القادمة</h2>
          <span className="rounded-full bg-secondary px-3 py-1.5 text-xs font-extrabold text-secondary-foreground">
            {trips.length} رحلة متاحة
          </span>
        </div>
        {(filters.from || filters.to || filters.date || filters.maxPrice || filters.minSeats) && (
          <p className="mb-3 text-xs text-muted-foreground" aria-live="polite">
            المرشحات النشطة:{" "}
            {[
              filters.from && "مدينة الانطلاق",
              filters.to && "الوجهة",
              filters.date && "التاريخ",
              filters.maxPrice && "حد السعر",
              filters.minSeats && "عدد المقاعد",
            ].filter(Boolean).length}
          </p>
        )}
        {trips.length === 0 ? (
          <EmptyState
            icon={BusFront}
            title="لا توجد رحلات مطابقة"
            description="غيّر مدينة الانطلاق أو الوجهة أو التاريخ. تُعرض الرحلات المنشورة فعلياً فقط، ولا ننشئ مواعيد افتراضية."
            action={false}
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {trips.map((item) => {
              const whatsappUrl = buildWhatsAppUrl(
                item.routes?.transport_companies?.businesses?.phone,
                `مرحباً، أود الاستفسار عن رحلة ${item.routes?.origin} إلى ${item.routes?.destination} بتاريخ ${formatDate(item.departure_at)} قبل الحجز.`,
              );
              return (
                <article key={item.id} className="surface-card rounded-2xl p-5 md:p-6">
                  <div className="flex items-center justify-between">
                    <span className="rounded-full bg-secondary px-3 py-1 text-xs font-bold text-secondary-foreground">
                      {item.routes?.transport_companies?.businesses?.name ?? "شركة نقل"}
                    </span>
                    <BusFront className="text-primary" />
                  </div>
                  <div className="mt-6 flex items-center justify-between gap-4">
                    <div>
                      <span className="text-xs text-muted-foreground">من</span>
                      <h3 className="mt-1 text-xl font-extrabold">{item.routes?.origin}</h3>
                    </div>
                    <div className="flex flex-1 items-center gap-2">
                      <span className="h-px flex-1 bg-border" />
                      <ArrowLeft className="size-5 text-primary" />
                      <span className="h-px flex-1 bg-border" />
                    </div>
                    <div>
                      <span className="text-xs text-muted-foreground">إلى</span>
                      <h3 className="mt-1 text-xl font-extrabold">{item.routes?.destination}</h3>
                    </div>
                  </div>
                  <div className="mt-6 grid grid-cols-2 gap-3 rounded-xl bg-muted p-3 text-xs">
                    <span className="flex items-center gap-2">
                      <CalendarDays className="size-4 text-primary" />
                      {formatDate(item.departure_at)}
                    </span>
                    <span className="flex items-center gap-2">
                      <Users className="size-4 text-primary" />
                      {item.seats_available} مقاعد متاحة
                    </span>
                  </div>
                  <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
                    <strong className="text-lg text-primary">{formatMRU(item.price_mru)}</strong>
                    <div className="flex items-center gap-2">
                      {whatsappUrl && (
                        <a
                          href={whatsappUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex h-9 items-center gap-1 rounded-md border px-3 text-xs font-semibold hover:bg-accent"
                          aria-label="الاستفسار عبر واتساب"
                        >
                          <MessageCircle className="size-4" />
                          واتساب
                        </a>
                      )}
                      <Button
                        disabled={item.seats_available < 1}
                        onClick={() => setSelected(item.id)}
                      >
                        اختر مقعدك
                      </Button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
      {trip && (
        <div
          className="fixed inset-0 z-50 grid place-items-end bg-foreground/45 p-0 sm:place-items-center sm:p-4"
          onClick={(event) => {
            if (event.target === event.currentTarget && !loading) setSelected(null);
          }}
        >
          <form
            onSubmit={book}
            className="w-full max-w-lg rounded-t-3xl bg-card p-6 shadow-2xl sm:rounded-3xl"
            role="dialog"
            aria-modal="true"
            aria-label="تأكيد حجز المقعد"
          >
            <div className="flex justify-between">
              <div>
                <p className="text-xs font-bold text-primary">تأكيد مقعد الرحلة</p>
                <h2 className="mt-1 text-xl font-extrabold">
                  {trip.routes?.origin} ← {trip.routes?.destination}
                </h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  {formatDate(trip.departure_at)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="إغلاق"
                disabled={loading}
              >
                <X />
              </button>
            </div>
            <div className="mt-5">
              <Label htmlFor="passenger-name">اسم المسافر</Label>
              <Input
                id="passenger-name"
                disabled={loading}
                required
                minLength={2}
                maxLength={120}
                value={name}
                onChange={(event) => setName(event.target.value)}
                className="mt-2"
                placeholder="الاسم كما في وثيقة السفر"
              />
            </div>
            <div className="mt-4">
              <Label htmlFor="seat">رقم المقعد</Label>
              <Input
                id="seat"
                disabled={loading}
                type="number"
                required
                min={1}
                max={100}
                value={seat}
                onChange={(event) => setSeat(event.target.value)}
                className="mt-2"
              />
              <p className="mt-2 text-xs text-muted-foreground">
                يتحقق النظام من سعة المركبة ومنع تكرار المقعد لحظة الحجز.
              </p>
            </div>
            <div className="mt-5 flex justify-between rounded-xl bg-muted p-4">
              <span>سعر التذكرة</span>
              <strong className="text-primary">{formatMRU(trip.price_mru)}</strong>
            </div>
            <Button type="submit" disabled={loading} className="mt-5 h-11 w-full">
              {loading ? "جارٍ حجز المقعد..." : "تأكيد الحجز"}
            </Button>
          </form>
        </div>
      )}
    </>
  );
}

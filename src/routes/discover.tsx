import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import {
  BusFront,
  CalendarCheck2,
  Search,
  ShoppingBag,
  Wrench,
  SlidersHorizontal,
} from "lucide-react";
import { useState } from "react";
import { z } from "zod";
import { catalogQuery } from "@/lib/queries";
import { formatMRU, formatDate } from "@/lib/format";
import { EmptyState } from "@/components/EmptyState";
import { Button } from "@/components/ui/button";

const sectorSchema = z.enum(["all", "market", "services", "rental", "transport"]);
type Sector = z.infer<typeof sectorSchema>;
const filters: { id: Sector; label: string }[] = [
  { id: "all", label: "الكل" },
  { id: "market", label: "المنتجات" },
  { id: "services", label: "الخدمات" },
  { id: "rental", label: "التأجير" },
  { id: "transport", label: "الرحلات" },
];

export const Route = createFileRoute("/discover")({
  validateSearch: z.object({
    q: z.string().trim().max(100).optional().default(""),
    sector: sectorSchema.optional().default("all"),
    city: z.string().trim().max(80).optional().default(""),
  }),
  loaderDeps: ({ search }) => ({ q: search.q, sector: search.sector }),
  loader: ({ context, deps }) =>
    context.queryClient.ensureQueryData(catalogQuery(deps.q, deps.sector)),
  head: () => ({
    links: [{ rel: "canonical", href: "https://timinitt.ink/discover" }],
    meta: [
      { property: "og:url", content: "https://timinitt.ink/discover" },
      { property: "og:site_name", content: "TIMINIT" },
      { property: "og:locale", content: "ar_MR" },
      { title: "اكتشف | TIMINIT" },
      {
        name: "description",
        content: "ابحث وصنّف المنتجات والخدمات والمعدات والرحلات المتاحة على TIMINIT.",
      },
      { property: "og:title", content: "اكتشف TIMINIT" },
      { property: "og:description", content: "محرك اكتشاف موحد للأعمال والخدمات في موريتانيا." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DiscoverPage,
});

function DiscoverPage() {
  const { q, sector, city } = Route.useSearch();
  const { data } = useSuspenseQuery(catalogQuery(q, sector));
  const [value, setValue] = useState(q);
  const navigate = Route.useNavigate();
  const matchesCity = (candidate: string | null | undefined) =>
    !city || (candidate ?? "").trim().toLocaleLowerCase() === city.trim().toLocaleLowerCase();
  const products = data.products.filter((item) => matchesCity(item.stores?.city));
  const services = data.services.filter((item) => matchesCity(item.city));
  const rentals = data.rentals.filter((item) => matchesCity(item.city));
  const trips = data.trips.filter(
    (item) => matchesCity(item.routes?.origin) || matchesCity(item.routes?.destination),
  );
  const count = products.length + services.length + rentals.length + trips.length;
  const summaries = [
    { to: "/market" as const, label: "السوق", count: products.length, icon: ShoppingBag },
    { to: "/services" as const, label: "الخدمات", count: services.length, icon: CalendarCheck2 },
    { to: "/rental" as const, label: "التأجير", count: rentals.length, icon: Wrench },
    { to: "/transport" as const, label: "الرحلات", count: trips.length, icon: BusFront },
  ];
  function changeSector(next: Sector) {
    navigate({ search: { q, sector: next, city } });
  }

  return (
    <div className="section-shell py-8 md:py-12">
      <div className="flex items-center gap-2 text-xs font-extrabold text-primary">
        <SlidersHorizontal className="size-4" /> اكتشف TIMINIT
      </div>
      <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">ما الذي تبحث عنه؟</h1>
      <p className="mt-2 max-w-2xl text-sm leading-7 text-muted-foreground">
        ابحث في أسماء العروض وأوصافها ومدن الخدمات والتأجير ومسارات الرحلات، ثم صفِّ النتائج حسب القسم
        والمدينة.
      </p>
      <form
        className="surface-card mt-6 flex gap-2 rounded-2xl p-2"
        onSubmit={(event) => {
          event.preventDefault();
          navigate({ search: { q: value.trim(), sector, city } });
        }}
      >
        <label className="flex min-w-0 flex-1 items-center gap-3 px-3">
          <Search className="shrink-0 text-muted-foreground" />
          <input
            value={value}
            onChange={(event) => setValue(event.target.value)}
            className="h-11 min-w-0 flex-1 bg-transparent text-sm outline-none"
            placeholder="اسم منتج أو خدمة أو مدينة أو وجهة..."
            aria-label="عبارة البحث"
            maxLength={100}
          />
        </label>
        <Button type="submit" className="rounded-xl px-5">
          بحث
        </Button>
      </form>
      <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="تصفية النتائج حسب القسم">
        {filters.map((filter) => (
          <button
            key={filter.id}
            type="button"
            aria-pressed={sector === filter.id}
            onClick={() => changeSector(filter.id)}
            className={`rounded-full border px-4 py-2 text-xs font-extrabold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring ${sector === filter.id ? "border-primary bg-primary text-primary-foreground shadow-sm" : "bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground"}`}
          >
            {filter.label}
          </button>
        ))}
      </div>
      <div className="mt-4 max-w-sm">
        <label htmlFor="discover-city" className="text-sm font-bold">
          المدينة
        </label>
        <select
          id="discover-city"
          value={city}
          onChange={(event) => navigate({ search: { q, sector, city: event.target.value } })}
          className="mt-2 h-11 w-full rounded-xl border bg-card px-3 text-sm"
        >
          <option value="">كل المدن</option>
          {data.cities.map((item) => (
            <option key={item.id} value={item.name_ar}>
              {item.name_ar}
            </option>
          ))}
        </select>
        <p className="mt-1 text-xs text-muted-foreground">
          النتائج المعروضة مقتصرة على أحدث العناصر المحملة من كل قسم.
        </p>
      </div>
      <div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {summaries.map(({ to, label, count: total, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            search={
              to === "/transport"
                ? { from: city, to: "", date: "", sort: "departure" }
                : { q, city, sort: "newest" }
            }
            className="surface-card rounded-2xl p-4 transition-transform hover:-translate-y-0.5"
          >
            <Icon className="size-6 text-primary" />
            <div className="mt-3 font-extrabold">{label}</div>
            <div className="mt-1 text-xs text-muted-foreground">{total} نتيجة ظاهرة</div>
          </Link>
        ))}
      </div>
      <div className="mt-9 flex flex-wrap items-end justify-between gap-3 border-b pb-4">
        <div>
          <p className="text-xs font-bold text-primary">نتائج الاكتشاف</p>
          <h2 className="mt-1 text-xl font-extrabold">{q ? `نتائج «${q}»` : "العروض المتاحة"}</h2>
        </div>
        <span className="rounded-full bg-secondary px-3 py-1.5 text-xs font-extrabold text-secondary-foreground">
          {count} نتيجة معروضة
        </span>
      </div>
      {count === 0 ? (
        <div className="mt-5">
          <EmptyState
            icon={Search}
            title="لا توجد نتائج مطابقة"
            description={
              city
                ? "لا توجد عناصر مطابقة ضمن النتائج المحملة لهذه المدينة؛ جرّب مدينة أخرى أو أزل المرشح."
                : q
                  ? "جرّب عبارة أخرى أو غيّر القسم المحدد للبحث."
                  : "لا توجد عروض منشورة في هذا القسم حالياً. أضف عروضك الحقيقية لتظهر هنا."
            }
          />
        </div>
      ) : (
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((item) => (
            <Link
              to="/market"
              search={{ q: item.name, city, sort: "newest" }}
              key={item.id}
              className="surface-card rounded-2xl p-5"
            >
              <span className="grid size-10 place-items-center rounded-xl bg-secondary text-secondary-foreground">
                <ShoppingBag className="size-5" />
              </span>
              <h3 className="mt-4 font-extrabold">{item.name}</h3>
              <p className="mt-1 text-xs text-muted-foreground">
                {item.stores?.name} · {item.stores?.city}
              </p>
              <p className="mt-4 font-extrabold text-primary">{formatMRU(item.price_mru)}</p>
            </Link>
          ))}
          {services.map((item) => (
            <Link
              to="/services"
              search={{ q: item.name, city, sort: "newest" }}
              key={item.id}
              className="surface-card rounded-2xl p-5"
            >
              <span className="grid size-10 place-items-center rounded-xl bg-accent text-accent-foreground">
                <CalendarCheck2 className="size-5" />
              </span>
              <h3 className="mt-4 font-extrabold">{item.name}</h3>
              <p className="mt-1 text-xs text-muted-foreground">
                {item.businesses?.name} · {item.city}
              </p>
              <p className="mt-4 font-extrabold text-primary">{formatMRU(item.price_mru)}</p>
            </Link>
          ))}
          {rentals.map((item) => (
            <Link
              to="/rental"
              search={{ q: item.name, city, sort: "newest" }}
              key={item.id}
              className="surface-card rounded-2xl p-5"
            >
              <span className="grid size-10 place-items-center rounded-xl bg-muted text-info">
                <Wrench className="size-5" />
              </span>
              <h3 className="mt-4 font-extrabold">{item.name}</h3>
              <p className="mt-1 text-xs text-muted-foreground">
                {item.businesses?.name} · {item.city}
              </p>
              <p className="mt-4 font-extrabold text-primary">
                {formatMRU(item.price_per_day_mru)} / يوم
              </p>
            </Link>
          ))}
          {trips.map((item) => (
            <Link
              to="/transport"
              search={{
                from: item.routes?.origin ?? "",
                to: item.routes?.destination ?? "",
                date: "",
                sort: "departure",
              }}
              key={item.id}
              className="surface-card rounded-2xl p-5"
            >
              <span className="grid size-10 place-items-center rounded-xl bg-secondary text-secondary-foreground">
                <BusFront className="size-5" />
              </span>
              <h3 className="mt-4 font-extrabold">
                {item.routes?.origin} ← {item.routes?.destination}
              </h3>
              <p className="mt-1 text-xs text-muted-foreground">{formatDate(item.departure_at)}</p>
              <p className="mt-4 font-extrabold text-primary">{formatMRU(item.price_mru)}</p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  BusFront,
  CalendarCheck2,
  CheckCircle2,
  ChevronLeft,
  MapPin,
  Package,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
  Wrench,
} from "lucide-react";
import { useState } from "react";
import { catalogQuery } from "@/lib/queries";
import { formatMRU } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/EmptyState";

export const Route = createFileRoute("/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(catalogQuery()),
  head: () => ({
    links: [{ rel: "canonical", href: "https://www.timinitt.ink/" }],
    meta: [
      { property: "og:url", content: "https://www.timinitt.ink/" },
      { property: "og:site_name", content: "TIMINIT" },
      { property: "og:locale", content: "ar_MR" },
      { title: "TIMINIT | كل خدماتك في مكان واحد" },
      {
        name: "description",
        content:
          "تسوّق، احجز خدمة، استأجر معدات أو سافر بين المدن الموريتانية من حساب TIMINIT واحد.",
      },
      { property: "og:title", content: "TIMINIT | كل خدماتك في مكان واحد" },
      {
        property: "og:description",
        content: "المنظومة الرقمية الموريتانية للسوق والخدمات والتأجير والنقل.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HomePage,
});

const sectors = [
  {
    to: "/market",
    title: "السوق",
    subtitle: "منتجات من محلاتك المحلية",
    icon: ShoppingBag,
    color: "bg-secondary text-secondary-foreground",
  },
  {
    to: "/services",
    title: "الخدمات",
    subtitle: "خبراء ومواعيد تناسبك",
    icon: CalendarCheck2,
    color: "bg-accent text-accent-foreground",
  },
  {
    to: "/rental",
    title: "التأجير",
    subtitle: "معدات وأدوات عند الحاجة",
    icon: Wrench,
    color: "bg-muted text-info",
  },
  {
    to: "/transport",
    title: "النقل",
    subtitle: "رحلات ومقاعد محجوزة",
    icon: BusFront,
    color: "bg-secondary text-secondary-foreground",
  },
] as const;

function HomePage() {
  const { data } = useSuspenseQuery(catalogQuery());
  const [search, setSearch] = useState("");
  const navigate = useNavigate();
  const latest = [
    ...data.products.slice(0, 2).map((item) => ({
      id: item.id,
      name: item.name,
      meta: item.stores?.name ?? "متجر",
      price: item.price_mru,
      to: "/market",
    })),
    ...data.services.slice(0, 2).map((item) => ({
      id: item.id,
      name: item.name,
      meta: item.businesses?.name ?? item.city,
      price: item.price_mru,
      to: "/services",
    })),
  ];

  return (
    <>
      <section className="hero-pattern relative overflow-hidden text-primary-foreground">
        <div className="absolute -left-20 -top-20 size-72 rounded-full border-[55px] border-primary-foreground/5" />
        <div className="absolute -bottom-32 right-1/3 size-80 rounded-full border-[65px] border-primary-foreground/5" />
        <div className="section-shell relative grid gap-10 py-12 md:py-20 lg:grid-cols-[1.15fr_.85fr] lg:items-center">
          <div className="animate-rise">
            <div className="inline-flex items-center gap-2 rounded-full border border-primary-foreground/20 bg-primary-foreground/10 px-3 py-1.5 text-xs font-bold">
              <Sparkles className="size-4 text-sun" />
              صُنعت لموريتانيا، لتسهيل يومك
            </div>
            <h1 className="mt-6 max-w-2xl text-4xl font-extrabold leading-[1.3] tracking-tight sm:text-5xl lg:text-6xl">
              كل خدماتك.
              <br />
              <span className="text-sun">في مكانٍ واحد.</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-8 text-primary-foreground/80 sm:text-lg">
              من السوق إلى المواعيد والمعدات والرحلات — حساب واحد يربطك بأعمال وخدمات موثوقة في
              وطنك.
            </p>
            <form
              className="mt-8 flex max-w-2xl rounded-2xl bg-card p-2 shadow-2xl"
              onSubmit={(event) => {
                event.preventDefault();
                navigate({ to: "/discover", search: { q: search } });
              }}
            >
              <label className="flex min-w-0 flex-1 items-center gap-3 px-3 text-foreground">
                <Search className="size-5 shrink-0 text-muted-foreground" />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  className="h-11 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
                  placeholder="ابحث عن منتج، خدمة أو رحلة..."
                  aria-label="بحث"
                />
              </label>
              <Button type="submit" size="lg" className="rounded-xl px-5">
                بحث
              </Button>
            </form>
            <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-xs font-semibold text-primary-foreground/70">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="size-4" />
                دون مشاركة موقعك
              </span>
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="size-4" />
                صلاحيات آمنة
              </span>
              <span className="flex items-center gap-1.5">
                <MapPin className="size-4" />
                موريتانيا أولاً
              </span>
            </div>
          </div>
          <div className="relative hidden lg:block">
            <div className="ml-auto max-w-sm rotate-[-2deg] rounded-3xl bg-card p-5 text-card-foreground shadow-2xl">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-muted-foreground">يومك مع TIMINIT</span>
                <span className="rounded-full bg-secondary px-2.5 py-1 text-[10px] font-bold text-secondary-foreground">
                  حساب واحد
                </span>
              </div>
              <div className="mt-5 space-y-3">
                {[
                  { icon: Package, title: "طلبك من السوق", detail: "تابع حالة طلبك بوضوح" },
                  { icon: CalendarCheck2, title: "موعدك محجوز", detail: "اختر الوقت المناسب لك" },
                  { icon: BusFront, title: "رحلتك القادمة", detail: "مقعدك بانتظارك" },
                ].map(({ icon: Icon, title, detail }, index) => (
                  <div key={title} className="flex items-center gap-3 rounded-2xl border p-4">
                    <span className="grid size-11 place-items-center rounded-xl bg-secondary text-secondary-foreground">
                      <Icon className="size-5" />
                    </span>
                    <div className="flex-1">
                      <div className="text-sm font-bold">{title}</div>
                      <div className="mt-1 text-xs text-muted-foreground">{detail}</div>
                    </div>
                    <span className="font-latin text-xs text-muted-foreground">0{index + 1}</span>
                  </div>
                ))}
              </div>
              <div className="mt-4 rounded-2xl bg-foreground p-4 text-background">
                <div className="text-xs text-background/65">منصة الخدمات الذكية</div>
                <div className="mt-1 font-latin text-xl font-bold">TIMINIT</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section-shell py-12 md:py-16">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-xs font-bold text-primary">كل ما تحتاجه</p>
            <h2 className="mt-2 text-2xl font-extrabold md:text-3xl">ماذا تريد أن تنجز اليوم؟</h2>
          </div>
          <Link
            to="/discover"
            className="hidden items-center gap-1 text-sm font-bold text-primary sm:flex"
          >
            استكشف الكل
            <ArrowLeft className="size-4" />
          </Link>
        </div>
        <div className="mt-7 grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-5">
          {sectors.map(({ to, title, subtitle, icon: Icon, color }) => (
            <Link
              key={to}
              to={to}
              className="surface-card group rounded-2xl p-4 transition-transform hover:-translate-y-1 md:p-6"
            >
              <span className={`grid size-12 place-items-center rounded-2xl ${color}`}>
                <Icon className="size-6" />
              </span>
              <h3 className="mt-5 text-lg font-extrabold">{title}</h3>
              <p className="mt-1 min-h-10 text-xs leading-5 text-muted-foreground">{subtitle}</p>
              <span className="mt-4 flex items-center gap-1 text-xs font-bold text-primary">
                دخول
                <ChevronLeft className="size-4 transition-transform group-hover:-translate-x-1" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section className="border-y bg-card py-12 md:py-16">
        <div className="section-shell">
          <div className="flex items-end justify-between">
            <div>
              <p className="text-xs font-bold text-primary">أحدث الإضافات</p>
              <h2 className="mt-2 text-2xl font-extrabold">اكتشف ما يقدمه مجتمعك</h2>
            </div>
            <Link to="/discover" className="text-sm font-bold text-primary">
              عرض الكل
            </Link>
          </div>
          {latest.length ? (
            <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {latest.map((item) => (
                <Link key={item.id} to={item.to} className="surface-card rounded-2xl p-5">
                  <span className="grid size-11 place-items-center rounded-xl bg-secondary text-secondary-foreground">
                    <Store className="size-5" />
                  </span>
                  <h3 className="mt-4 font-bold">{item.name}</h3>
                  <p className="mt-1 text-xs text-muted-foreground">{item.meta}</p>
                  <p className="mt-4 font-bold text-primary">{formatMRU(item.price)}</p>
                </Link>
              ))}
            </div>
          ) : (
            <div className="mt-7">
              <EmptyState
                icon={Store}
                title="كن أول من يضيف نشاطه"
                description="لا توجد عروض منشورة بعد. أنشئ صفحة نشاطك وأضف منتجاتك أو خدماتك الحقيقية لتظهر هنا."
              />
            </div>
          )}
        </div>
      </section>

      <section className="section-shell py-12 md:py-16">
        <div className="overflow-hidden rounded-3xl bg-accent p-7 md:flex md:items-center md:justify-between md:p-10">
          <div>
            <span className="text-xs font-bold text-accent-foreground/70">
              لأصحاب الأعمال ومقدمي الخدمات
            </span>
            <h2 className="mt-2 text-2xl font-extrabold text-accent-foreground md:text-3xl">
              عملك يستحق أن يصل إلى الجميع.
            </h2>
            <p className="mt-3 max-w-xl text-sm leading-7 text-accent-foreground/75">
              أنشئ صفحتك، أدر منتجاتك وخدماتك ورحلاتك، وتابع كل عملياتك من مكان واحد.
            </p>
          </div>
          <Button asChild size="lg" className="mt-6 rounded-xl md:mt-0">
            <Link to="/studio">
              ابدأ نشاطك
              <ArrowLeft />
            </Link>
          </Button>
        </div>
      </section>
    </>
  );
}

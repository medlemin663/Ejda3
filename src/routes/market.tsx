import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import {
  MapPin,
  LocateFixed,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  ShoppingCart,
  Store,
  MessageCircle,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { catalogQuery } from "@/lib/queries";
import { formatMRU, formatNumber } from "@/lib/format";
import { buildWhatsAppUrl } from "@/lib/whatsapp";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { FavoriteButton } from "@/components/FavoriteButton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/market")({
  validateSearch: z.object({
    q: z.string().trim().max(100).optional().default(""),
    page: z.number().int().min(1).max(100000).optional().default(1),
    city: z.string().trim().max(80).optional().default(""),
    neighborhood: z.string().trim().max(80).optional().default(""),
    latitude: z.string().regex(/^-?\d{1,2}(\.\d{1,6})?$/).optional().default(""),
    longitude: z.string().regex(/^-?\d{1,3}(\.\d{1,6})?$/).optional().default(""),
    radiusKm: z.enum(["5", "10", "25", "50"]).optional().default("10"),
    deliveryOnly: z.boolean().optional().default(false),
    category: z.string().uuid().optional().default(""),
    condition: z.enum(["new", "used", "refurbished"]).or(z.literal("")).optional().default(""),
    saleType: z
      .enum(["sale", "rent", "exchange", "service"])
      .or(z.literal(""))
      .optional()
      .default(""),
    minPrice: z
      .string()
      .regex(/^\d{0,12}$/)
      .optional()
      .default(""),
    maxPrice: z
      .string()
      .regex(/^\d{0,12}$/)
      .optional()
      .default(""),
    sort: z
      .enum(["newest", "price-asc", "price-desc", "name", "rating", "popular", "nearest"])
      .optional()
      .default("newest"),
  }),
  loaderDeps: ({ search }) => ({
    q: search.q,
    page: search.page,
    category: search.category,
    city: search.city,
    neighborhood: search.neighborhood,
    latitude: search.latitude ? Number(search.latitude) : undefined,
    longitude: search.longitude ? Number(search.longitude) : undefined,
    radiusKm: search.latitude && search.longitude ? Number(search.radiusKm) : undefined,
    deliveryOnly: search.deliveryOnly,
    condition: search.condition,
    saleType: search.saleType,
    minPrice: search.minPrice,
    maxPrice: search.maxPrice,
    sort: search.sort,
  }),
  loader: ({ context, deps }) =>
    context.queryClient.ensureQueryData(
      catalogQuery(deps.q, "market", {
        categoryId: deps.category || undefined,
        city: deps.city || undefined,
        neighborhood: deps.neighborhood || undefined,
        latitude: deps.latitude,
        longitude: deps.longitude,
        radiusKm: deps.radiusKm,
        deliveryOnly: deps.deliveryOnly,
        condition: deps.condition || undefined,
        saleType: deps.saleType || undefined,
        minPrice: deps.minPrice ? Number(deps.minPrice) : undefined,
        maxPrice: deps.maxPrice ? Number(deps.maxPrice) : undefined,
        marketSort: deps.sort,
        page: deps.page,
      }),
    ),
  head: () => ({
    links: [{ rel: "canonical", href: "https://timinitt.ink/market" }],
    meta: [
      { property: "og:url", content: "https://timinitt.ink/market" },
      { property: "og:site_name", content: "TIMINIT" },
      { property: "og:locale", content: "ar_MR" },
      { title: "TIMINIT Market | تسوق من محلات موريتانيا" },
      {
        name: "description",
        content: "اشترِ منتجات حقيقية من المحلات الموريتانية وتابع طلبك من حساب واحد.",
      },
      { property: "og:title", content: "TIMINIT Market" },
      { property: "og:description", content: "السوق الموريتاني الموحد." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: MarketPage,
});

type CartItem = { id: string; name: string; price: number; quantity: number; stock: number };

function MarketPage() {
  const filters = Route.useSearch();
  const navigateRoute = Route.useNavigate();
  const { data } = useSuspenseQuery(
    catalogQuery(filters.q, "market", {
      categoryId: filters.category || undefined,
      city: filters.city || undefined,
      neighborhood: filters.neighborhood || undefined,
      latitude: filters.latitude ? Number(filters.latitude) : undefined,
      longitude: filters.longitude ? Number(filters.longitude) : undefined,
      radiusKm: filters.latitude && filters.longitude ? Number(filters.radiusKm) : undefined,
      deliveryOnly: filters.deliveryOnly,
      condition: filters.condition || undefined,
      saleType: filters.saleType || undefined,
      minPrice: filters.minPrice ? Number(filters.minPrice) : undefined,
      maxPrice: filters.maxPrice ? Number(filters.maxPrice) : undefined,
      marketSort: filters.sort,
      page: filters.page,
    }),
  );
  const [cart, setCart] = useState<CartItem[]>([]);
  const [storeId, setStoreId] = useState<string | null>(null);
  const [selectedStoreName, setSelectedStoreName] = useState<string | null>(null);
  const [address, setAddress] = useState("");
  const [loading, setLoading] = useState(false);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [userId, setUserId] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) setUserId(session?.user?.id ?? null);
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);
  const { data: favoriteIds = [] } = useQuery({
    queryKey: ["favorites", userId],
    enabled: Boolean(userId),
    queryFn: async () => {
      if (!userId) return [];
      const { data: rows, error } = await supabase
        .from("favorites")
        .select("product_id")
        .eq("user_id", userId)
        .limit(200);
      if (error) throw error;
      return (rows ?? []).map((row) => row.product_id);
    },
    staleTime: 30_000,
  });
  const favoriteSet = new Set(favoriteIds);
  const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const storeName =
    selectedStoreName ?? data.products.find((item) => item.store_id === storeId)?.stores?.name;
  // Preserve database ordering; sorting one page locally gives misleading global results.

  function add(product: {
    id: string;
    name: string;
    price_mru: number;
    stock: number;
    store_id: string;
    stores?: { name: string } | null;
  }) {
    const price = Number(product.price_mru);
    const stock = Number(product.stock);
    if (!Number.isFinite(price) || price < 0 || !Number.isSafeInteger(stock) || stock < 1) {
      toast.error("بيانات السعر أو المخزون لهذا المنتج غير صالحة");
      return;
    }
    const switchingStore = Boolean(storeId && storeId !== product.store_id);
    const current = switchingStore ? [] : cart;
    const found = current.find((item) => item.id === product.id);
    if (found && found.quantity >= stock) {
      toast.info("وصلت إلى الحد الأقصى المتاح من هذا المنتج");
      return;
    }
    setCart(
      found
        ? current.map((item) =>
            item.id === product.id ? { ...item, stock, quantity: item.quantity + 1 } : item,
          )
        : [
            ...current,
            {
              id: product.id,
              name: product.name,
              price,
              stock,
              quantity: 1,
            },
          ],
    );
    if (switchingStore) toast.info("بدأنا سلة جديدة لأن الطلب يتم من متجر واحد");
    setStoreId(product.store_id);
    setSelectedStoreName(product.stores?.name ?? "متجر");
  }
  function quantity(id: string, delta: number) {
    setCart((old) =>
      old.map((item) =>
        item.id === id
          ? { ...item, quantity: Math.max(1, Math.min(item.stock, item.quantity + delta)) }
          : item,
      ),
    );
  }
  function removeFromCart(id: string) {
    if (cart.length === 1 && cart[0]?.id === id) {
      setStoreId(null);
      setSelectedStoreName(null);
    }
    setCart((old) => old.filter((item) => item.id !== id));
  }
  async function checkout(event: React.FormEvent) {
    event.preventDefault();
    if (loading || !storeId || cart.length === 0) return;
    if (!address.trim()) {
      toast.error("أدخل عنوان التسليم");
      return;
    }

    setLoading(true);
    try {
      const { data: auth, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (!auth.user) {
        navigate({ to: "/auth", search: { redirect: "/market" } });
        return;
      }

      const { error } = await supabase.rpc("place_order", {
        p_store_id: storeId,
        p_items: cart.map((item) => ({ product_id: item.id, quantity: item.quantity })),
        p_delivery_address: address.trim(),
        p_notes: "",
      });
      if (error) {
        if (/insufficient stock|stock.*insufficient/i.test(error.message)) {
          await queryClient.invalidateQueries({ queryKey: ["catalog"] });
          toast.error("الكمية المطلوبة لم تعد متوفرة. حدّثنا المخزون؛ راجع سلتك.");
        } else {
          toast.error("تعذر إنشاء الطلب، حاول مرة أخرى");
        }
        return;
      }

      setCart([]);
      setStoreId(null);
      setSelectedStoreName(null);
      setAddress("");
      toast.success("تم إنشاء طلبك بنجاح");
      await queryClient.invalidateQueries({ queryKey: ["catalog"] });
      await queryClient.invalidateQueries({ queryKey: ["account"] });
      navigate({ to: "/account" });
    } catch (error) {
      console.error("[TIMINIT market checkout]", error);
      toast.error("تعذر الاتصال لإتمام الطلب. لم نؤكد إنشاءه؛ تحقق من طلباتك قبل إعادة المحاولة.");
    } finally {
      setLoading(false);
    }
  }
  return (
    <>
      <PageHeader
        eyebrow="TIMINIT MARKET"
        title="السوق الأقرب إليك"
        description="منتجات من محلات موريتانية، بمخزون وأسعار واضحة وطلبات قابلة للمتابعة."
        icon={ShoppingBag}
      />
      <div className="section-shell grid gap-8 py-8 lg:grid-cols-[1fr_340px]">
        <div>
          <form
            className="surface-card mb-5 grid gap-3 rounded-2xl p-4 sm:grid-cols-2 xl:grid-cols-4 sm:items-end"
            onSubmit={(event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              const minPrice = String(form.get("minPrice") ?? "");
              const maxPrice = String(form.get("maxPrice") ?? "");
              if (minPrice && maxPrice && Number(minPrice) > Number(maxPrice)) {
                toast.error("الحد الأدنى للسعر لا يمكن أن يتجاوز الحد الأعلى");
                return;
              }
              navigateRoute({
                search: {
                  q: String(form.get("q") ?? "").trim(),
                  city: String(form.get("city") ?? ""),
                  neighborhood: String(form.get("neighborhood") ?? ""),
                   latitude: filters.latitude,
                   longitude: filters.longitude,
                   radiusKm: filters.radiusKm,
                   latitude: filters.latitude,
                   longitude: filters.longitude,
                   radiusKm: filters.radiusKm,
                  deliveryOnly: form.get("deliveryOnly") === "on",
                  category: String(form.get("category") ?? ""),
                  condition: String(form.get("condition") ?? "") as typeof filters.condition,
                  saleType: String(form.get("saleType") ?? "") as typeof filters.saleType,
                  minPrice,
                  maxPrice,
                  sort: filters.sort,
                  page: 1,
                },
              });
            }}
          >
            <div>
              <Label htmlFor="market-search">ابحث عن منتج</Label>
              <Input
                id="market-search"
                name="q"
                key={filters.q}
                defaultValue={filters.q}
                maxLength={100}
                placeholder="اسم المنتج..."
                className="mt-2"
              />
            </div>
            <div>
              <Label htmlFor="market-city">المدينة</Label>
              <select
                id="market-city"
                name="city"
                value={filters.city}
                onChange={(event) =>
                  navigateRoute({ search: { ...filters, city: event.target.value, page: 1 } })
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
              <Label htmlFor="market-neighborhood">الحي أو السوق</Label>
              <Input
                id="market-neighborhood"
                name="neighborhood"
                defaultValue={filters.neighborhood}
                maxLength={80}
                placeholder="اسم الحي أو السوق"
                className="mt-2"
              />
            </div>
            <div>
              <Label htmlFor="market-sort">ترتيب حسب</Label>
              <select
                id="market-sort"
                value={filters.sort}
                onChange={(event) =>
                  navigateRoute({
                    search: {
                      ...filters,
                      sort: event.target.value as typeof filters.sort,
                      page: 1,
                    },
                  })
                }
                className="mt-2 h-10 w-full rounded-md border bg-background px-3 text-sm"
              >
                <option value="newest">الأحدث</option>
                <option value="price-asc">السعر: الأقل أولاً</option>
                <option value="price-desc">السعر: الأعلى أولاً</option>
                <option value="name">الاسم</option>
                <option value="rating">الأعلى تقييماً</option>
                <option value="popular">الأكثر تقييماً</option>
                <option value="nearest" disabled={!filters.latitude || !filters.longitude}>الأقرب إليك</option>
                <option value="nearest" disabled={!filters.latitude || !filters.longitude}>الأقرب إليك</option>
              </select>
            </div>
            <div className="flex flex-wrap items-center gap-2 rounded-lg border p-3 sm:col-span-2">
              <Button type="button" variant="outline" size="sm" onClick={() => {
                if (!navigator.geolocation) { toast.error("المتصفح لا يدعم تحديد الموقع"); return; }
                navigator.geolocation.getCurrentPosition(
                  (position) => navigateRoute({ search: { ...filters, latitude: position.coords.latitude.toFixed(6), longitude: position.coords.longitude.toFixed(6), sort: "nearest", page: 1 } }),
                  () => toast.error("تعذر تحديد موقعك. تحقق من إذن الموقع وحاول مجدداً."),
                  { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
                );
              }}><LocateFixed className="size-4" /> استخدم موقعي</Button>
              <Label htmlFor="market-radius">نطاق البحث</Label>
              <select id="market-radius" value={filters.radiusKm} onChange={(event) => navigateRoute({ search: { ...filters, radiusKm: event.target.value as typeof filters.radiusKm, page: 1 } })} className="h-9 rounded-md border bg-background px-2 text-sm">
                <option value="5">5 كم</option><option value="10">10 كم</option><option value="25">25 كم</option><option value="50">50 كم</option>
              </select>
            </div>
            <div className="flex items-center gap-3 rounded-lg border px-3 py-2">
              <input
                id="market-delivery-only"
                name="deliveryOnly"
                type="checkbox"
                defaultChecked={filters.deliveryOnly}
                className="size-4 accent-primary"
              />
              <Label htmlFor="market-delivery-only">المنتجات المتاحة للتوصيل فقط</Label>
            </div>
            <div>
              <Label htmlFor="market-category">التصنيف</Label>
              <select
                id="market-category"
                name="category"
                defaultValue={filters.category}
                className="mt-2 h-10 w-full rounded-md border bg-background px-3 text-sm"
              >
                <option value="">كل التصنيفات</option>
                {data.categories
                  .filter((category) => category.sector === "market")
                  .map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.parent_id ? "— " : ""}
                      {category.name_ar}
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <Label htmlFor="market-condition">حالة المنتج</Label>
              <select
                id="market-condition"
                name="condition"
                defaultValue={filters.condition}
                className="mt-2 h-10 w-full rounded-md border bg-background px-3 text-sm"
              >
                <option value="">كل الحالات</option>
                <option value="new">جديد</option>
                <option value="used">مستعمل</option>
                <option value="refurbished">مجدد</option>
              </select>
            </div>
            <div>
              <Label htmlFor="market-sale-type">نوع المعاملة</Label>
              <select
                id="market-sale-type"
                name="saleType"
                defaultValue={filters.saleType}
                className="mt-2 h-10 w-full rounded-md border bg-background px-3 text-sm"
              >
                <option value="">الكل</option>
                <option value="sale">بيع</option>
                <option value="rent">تأجير</option>
                <option value="exchange">مبادلة</option>
                <option value="service">خدمة</option>
              </select>
            </div>
            <div>
              <Label htmlFor="market-min-price">السعر من (MRU)</Label>
              <Input
                id="market-min-price"
                name="minPrice"
                type="number"
                min="0"
                step="1"
                defaultValue={filters.minPrice}
                className="mt-2"
              />
            </div>
            <div>
              <Label htmlFor="market-max-price">السعر إلى (MRU)</Label>
              <Input
                id="market-max-price"
                name="maxPrice"
                type="number"
                min="0"
                step="1"
                defaultValue={filters.maxPrice}
                className="mt-2"
              />
            </div>
            <div className="flex gap-2">
              <Button type="submit">
                <Search className="size-4" /> بحث
              </Button>
              {(filters.q ||
                filters.city ||
                filters.neighborhood ||
                filters.deliveryOnly ||
                filters.category ||
                filters.condition ||
                filters.saleType ||
                filters.minPrice ||
                filters.maxPrice ||
                filters.sort !== "newest") && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    navigateRoute({
                      search: {
                        q: "",
                        city: "",
                        neighborhood: "",
                         latitude: "",
                         longitude: "",
                         radiusKm: "10",
                        deliveryOnly: false,
                        category: "",
                        condition: "",
                        saleType: "",
                        minPrice: "",
                        maxPrice: "",
                        sort: "newest",
                      },
                    })
                  }
                >
                  <X className="size-4" /> مسح
                </Button>
              )}
            </div>
          </form>
          <p className="mb-4 text-xs text-muted-foreground">
            {filters.q ? `نتائج البحث عن: ${filters.q} · ` : ""}
            تطبق فلاتر التصنيف والمدينة والحي والتوصيل والحالة ونوع المعاملة ونطاق السعر والفرز
            بالتقييم على الخادم.
          </p>
          {data.products.length === 0 ? (
            <EmptyState
              icon={Store}
              title={filters.q || filters.city ? "لا توجد منتجات مطابقة" : "السوق بانتظار أول منتج"}
              description={
                filters.q || filters.city
                  ? "غيّر عبارة البحث أو المدينة لإظهار منتجات أخرى."
                  : "لا نعرض منتجات تجريبية. أضف متجرك ومنتجاتك الحقيقية لتصبح متاحة للشراء."
              }
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {data.products.map((product) => {
                const imageUrl = product.image_url?.startsWith("https://")
                  ? product.image_url
                  : (product.media_urls?.[0] ?? null);
                const whatsappUrl = buildWhatsAppUrl(
                  product.stores?.phone,
                  `مرحباً، أود الاستفسار عن المنتج ${product.name} بسعر ${formatMRU(product.price_mru)}. هل هو متاح؟`,
                );
                return (
                  <article key={product.id} className="surface-card flex flex-col rounded-2xl p-5">
                    {imageUrl ? (
                      <img
                        src={imageUrl}
                        alt={product.name}
                        loading="lazy"
                        className="mb-4 aspect-[4/3] w-full rounded-xl bg-muted object-cover"
                      />
                    ) : (
                      <div
                        aria-hidden="true"
                        className="mb-4 grid aspect-[4/3] w-full place-items-center rounded-xl bg-secondary text-secondary-foreground"
                      >
                        <ShoppingBag className="size-10" />
                      </div>
                    )}
                    <div className="flex items-start justify-between">
                      <span className="grid size-12 place-items-center rounded-2xl bg-secondary text-secondary-foreground">
                        <ShoppingBag />
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${product.stock > 0 ? "bg-secondary text-secondary-foreground" : "bg-muted text-muted-foreground"}`}
                      >
                        {product.stock > 0 ? `متوفر: ${product.stock}` : "نفد المخزون"}
                      </span>
                    </div>
                    <h2 className="mt-4 text-lg font-bold">{product.name}</h2>
                    <p className="mt-1 line-clamp-2 min-h-10 text-xs leading-5 text-muted-foreground">
                      {product.description || "منتج معروض من متجر مسجل على TIMINIT."}
                    </p>
                    <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <Store className="size-3.5" />
                        {product.stores?.name}
                      </span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="size-3.5" />
                        {product.stores?.city}
                      </span>
                      {product.neighborhood && <span>· {product.neighborhood}</span>}
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                      {Number(product.review_count) > 0 && (
                        <span className="rounded-full bg-secondary px-2 py-1 font-semibold">
                          ★ {formatNumber(product.average_rating)} (
                          {formatNumber(product.review_count)})
                        </span>
                      )}
                      {product.offers_delivery && (
                        <span className="rounded-full bg-secondary px-2 py-1 font-semibold">
                          التوصيل متاح
                        </span>
                      )}
                    </div>
                    <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
                      <strong className="text-primary">{formatMRU(product.price_mru)}</strong>
                      <div className="flex items-center gap-2">
                        {whatsappUrl && (
                          <a
                            href={whatsappUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`الاستفسار عبر واتساب عن ${product.name}`}
                            className="inline-flex h-9 items-center gap-1 rounded-md border px-3 text-xs font-semibold hover:bg-accent"
                          >
                            <MessageCircle className="size-4" />
                            واتساب
                          </a>
                        )}
                        <Button size="sm" disabled={product.stock < 1} onClick={() => add(product)}>
                          <Plus />
                          أضف
                        </Button>
                        <FavoriteButton
                          productId={product.id}
                          productName={product.name}
                          initialFavorite={favoriteSet.has(product.id)}
                        />
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
          {data.products.length > 0 && (
            <nav
              aria-label="صفحات نتائج السوق"
              className="mt-6 flex items-center justify-center gap-3"
            >
              <Button
                type="button"
                variant="outline"
                disabled={filters.page <= 1}
                onClick={() =>
                  navigateRoute({
                    search: { ...filters, page: Math.max(1, filters.page - 1) },
                  })
                }
              >
                السابق
              </Button>
              <span className="text-sm text-muted-foreground">صفحة {filters.page}</span>
              <Button
                type="button"
                variant="outline"
                disabled={!data.productsHasMore}
                onClick={() => navigateRoute({ search: { ...filters, page: filters.page + 1 } })}
              >
                التالي
              </Button>
            </nav>
          )}
        </div>
        <aside className="h-fit rounded-2xl border bg-card p-5 lg:sticky lg:top-24">
          <div className="flex items-center gap-2">
            <ShoppingCart className="text-primary" />
            <h2 className="font-extrabold">سلة المشتريات</h2>
            <span className="mr-auto rounded-full bg-secondary px-2 py-0.5 text-xs font-bold">
              {cart.reduce((sum, item) => sum + item.quantity, 0)}
            </span>
          </div>
          {cart.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              اختر منتجات لإضافتها إلى السلة
            </p>
          ) : (
            <form onSubmit={checkout} className="mt-5">
              <p className="mb-3 text-xs text-muted-foreground">
                الطلب من: <b className="text-foreground">{storeName}</b>
              </p>
              <div className="space-y-3">
                {cart.map((item) => (
                  <div key={item.id} className="rounded-xl bg-muted p-3">
                    <div className="flex justify-between gap-2 text-sm font-bold">
                      <span>{item.name}</span>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.id)}
                        aria-label={`حذف ${item.name}`}
                      >
                        <Trash2 className="size-4 text-destructive" />
                      </button>
                    </div>
                    <div className="mt-3 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => quantity(item.id, 1)}
                          className="grid size-7 place-items-center rounded-lg bg-card"
                        >
                          <Plus className="size-3" />
                        </button>
                        <span className="text-sm font-bold">{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() => quantity(item.id, -1)}
                          className="grid size-7 place-items-center rounded-lg bg-card"
                        >
                          <Minus className="size-3" />
                        </button>
                      </div>
                      <span className="text-xs font-bold">
                        {formatMRU(item.price * item.quantity)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
              <div className="my-4 border-t pt-4">
                <div className="flex justify-between font-extrabold">
                  <span>الإجمالي</span>
                  <span className="text-primary">{formatMRU(total)}</span>
                </div>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  الدفع نقداً عند الاستلام في هذه المرحلة.
                </p>
              </div>
              <Label htmlFor="address">عنوان التسليم</Label>
              <Input
                id="address"
                required
                maxLength={500}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="mt-2"
                placeholder="المدينة، الحي، أقرب معلم"
              />
              <Button disabled={loading} className="mt-4 w-full">
                {loading ? "جارٍ تأكيد الطلب..." : "تأكيد الطلب"}
              </Button>
            </form>
          )}
        </aside>
      </div>
    </>
  );
}

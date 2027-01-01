import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import {
  MapPin,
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
import { formatMRU } from "@/lib/format";
import { buildWhatsAppUrl } from "@/lib/whatsapp";
import {
  clearMarketCart,
  getMarketCartStorage,
  marketCartStorageKey,
  readMarketCart,
  writeMarketCart,
} from "@/lib/market-cart-persistence";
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
    inStockOnly: z.boolean().optional().default(false),
    favoritesOnly: z.boolean().optional().default(false),
    sort: z.enum(["newest", "price-asc", "price-desc", "name"]).optional().default("newest"),
  }),
  loaderDeps: ({ search }) => ({ q: search.q }),
  loader: ({ context, deps }) =>
    context.queryClient.ensureQueryData(catalogQuery(deps.q, "market")),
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
  const { data } = useSuspenseQuery(catalogQuery(filters.q, "market"));
  const [cart, setCart] = useState<CartItem[]>([]);
  const [storeId, setStoreId] = useState<string | null>(null);
  const [selectedStoreName, setSelectedStoreName] = useState<string | null>(null);
  const [address, setAddress] = useState("");
  const [loading, setLoading] = useState(false);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [userId, setUserId] = useState<string | null>(null);
  const cartStorageKey = marketCartStorageKey(userId);
  const [cartHydratedKey, setCartHydratedKey] = useState<string | null>(null);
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

  useEffect(() => {
    setCartHydratedKey(null);
    setCart([]);
    setStoreId(null);
    setSelectedStoreName(null);
    const storage = getMarketCartStorage();
    const saved = storage ? readMarketCart(storage, cartStorageKey) : null;
    if (saved) {
      setCart(saved.items);
      setStoreId(saved.storeId);
      setSelectedStoreName(saved.storeName);
    }
    setCartHydratedKey(cartStorageKey);
  }, [cartStorageKey]);

  useEffect(() => {
    if (cartHydratedKey !== cartStorageKey) return;
    const storage = getMarketCartStorage();
    if (!storage) return;
    if (!storeId || cart.length === 0) {
      clearMarketCart(storage, cartStorageKey);
      return;
    }
    writeMarketCart(storage, cartStorageKey, {
      storeId,
      storeName: selectedStoreName ?? "متجر",
      items: cart,
    });
  }, [cart, cartHydratedKey, cartStorageKey, selectedStoreName, storeId]);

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
  const products = [...data.products]
    .filter((item) => !filters.city || item.stores?.city === filters.city)
    .filter((item) => !filters.minPrice || Number(item.price_mru) >= Number(filters.minPrice))
    .filter((item) => !filters.maxPrice || Number(item.price_mru) <= Number(filters.maxPrice))
    .filter((item) => !filters.inStockOnly || item.stock > 0)
    .filter((item) => !filters.favoritesOnly || favoriteSet.has(item.id))
    .sort((a, b) => {
      if (filters.sort === "price-asc") return Number(a.price_mru) - Number(b.price_mru);
      if (filters.sort === "price-desc") return Number(b.price_mru) - Number(a.price_mru);
      if (filters.sort === "name") return a.name.localeCompare(b.name, "ar");
      return 0;
    });
  const hasActiveFilters = Boolean(
    filters.q ||
    filters.city ||
    filters.minPrice ||
    filters.maxPrice ||
    filters.inStockOnly ||
    filters.favoritesOnly ||
    filters.sort !== "newest",
  );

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
            id="market-search-form"
            className="surface-card mb-5 grid gap-3 rounded-2xl p-4 sm:grid-cols-[minmax(0,1fr)_180px_180px_auto] sm:items-end"
            onSubmit={(event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              navigateRoute({
                search: {
                  q: String(form.get("q") ?? "").trim(),
                  city: filters.city,
                  minPrice: String(form.get("minPrice") ?? ""),
                  maxPrice: String(form.get("maxPrice") ?? ""),
                  inStockOnly: form.get("inStockOnly") === "on",
                  favoritesOnly: form.get("favoritesOnly") === "on",
                  sort: filters.sort,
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
              <Label htmlFor="market-sort">ترتيب حسب</Label>
              <select
                id="market-sort"
                value={filters.sort}
                onChange={(event) =>
                  navigateRoute({
                    search: { ...filters, sort: event.target.value as typeof filters.sort },
                  })
                }
                className="mt-2 h-10 w-full rounded-md border bg-background px-3 text-sm"
              >
                <option value="newest">الأحدث</option>
                <option value="price-asc">السعر: الأقل أولاً</option>
                <option value="price-desc">السعر: الأعلى أولاً</option>
                <option value="name">الاسم</option>
              </select>
            </div>
            <div className="flex gap-2">
              <Button type="submit">
                <Search className="size-4" /> بحث
              </Button>
              {hasActiveFilters && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    navigateRoute({
                      search: {
                        q: "",
                        city: "",
                        minPrice: "",
                        maxPrice: "",
                        inStockOnly: false,
                        favoritesOnly: false,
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
          <div className="mb-4 grid gap-3 rounded-xl border bg-card p-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <Label htmlFor="market-min-price">أقل سعر (MRU)</Label>
              <Input
                key={filters.minPrice}
                id="market-min-price"
                name="minPrice"
                form="market-search-form"
                type="number"
                min="0"
                inputMode="numeric"
                defaultValue={filters.minPrice}
                placeholder="0"
              />
            </div>
            <div>
              <Label htmlFor="market-max-price">أعلى سعر (MRU)</Label>
              <Input
                key={filters.maxPrice}
                id="market-max-price"
                name="maxPrice"
                form="market-search-form"
                type="number"
                min="0"
                inputMode="numeric"
                defaultValue={filters.maxPrice}
                placeholder="بدون حد"
              />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                key={String(filters.inStockOnly)}
                name="inStockOnly"
                form="market-search-form"
                type="checkbox"
                defaultChecked={filters.inStockOnly}
                className="size-4 accent-primary"
              />
              المنتجات المتوفرة فقط
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                key={String(filters.favoritesOnly)}
                name="favoritesOnly"
                form="market-search-form"
                type="checkbox"
                defaultChecked={filters.favoritesOnly}
                className="size-4 accent-primary"
              />
              المفضلة فقط
            </label>
          </div>
          {filters.favoritesOnly && !userId && (
            <p className="mb-3 rounded-lg bg-muted p-3 text-xs text-muted-foreground">
              لعرض مفضلاتك، سجّل الدخول أولاً. المنتجات لا تُضاف إلى المفضلة تلقائياً.
            </p>
          )}
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <span className="text-xs text-muted-foreground">حدود سعر سريعة:</span>
            {[5000, 10000, 25000].map((limit) => (
              <Button
                key={limit}
                type="button"
                size="sm"
                variant={filters.maxPrice === String(limit) ? "default" : "outline"}
                onClick={() => navigateRoute({ search: { ...filters, maxPrice: String(limit) } })}
              >
                حتى {limit.toLocaleString("en-US")} MRU
              </Button>
            ))}
          </div>
          <p className="mb-4 text-xs text-muted-foreground">
            {filters.q ? `نتائج البحث عن: ${filters.q} · ` : ""}
            {products.length} منتج مطابق · تُطبّق المدينة والسعر والتوفر والمفضلة على نتائج الكتالوج
            (حتى 30 منتجاً).
          </p>
          {products.length === 0 ? (
            <EmptyState
              icon={Store}
              title={
                filters.q ||
                filters.city ||
                filters.minPrice ||
                filters.maxPrice ||
                filters.inStockOnly ||
                filters.favoritesOnly
                  ? "لا توجد منتجات مطابقة"
                  : "السوق بانتظار أول منتج"
              }
              description={
                filters.q ||
                filters.city ||
                filters.minPrice ||
                filters.maxPrice ||
                filters.inStockOnly ||
                filters.favoritesOnly
                  ? "خفف حدود السعر أو أوقف بعض المرشحات أو امسحها لإظهار منتجات أخرى."
                  : "لا نعرض منتجات تجريبية. أضف متجرك ومنتجاتك الحقيقية لتصبح متاحة للشراء."
              }
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {products.map((product) => {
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
                    <div className="mt-3 flex items-center gap-1 text-xs text-muted-foreground">
                      <Store className="size-3.5" />
                      {product.stores?.name}
                      <span>·</span>
                      <MapPin className="size-3.5" />
                      {product.stores?.city}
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

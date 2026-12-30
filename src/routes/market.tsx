import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import {
  MapPin,
  LayoutGrid,
  List,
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
import { catalogQuery, productDetailQuery } from "@/lib/queries";
import { formatMRU } from "@/lib/format";
import { buildWhatsAppUrl, normalizeMauritaniaWhatsAppNumber } from "@/lib/whatsapp";
import { loadCart, saveCart } from "@/lib/cart-storage";
import { ShareButton } from "@/components/ShareButton";
import { readAddress, readPref, writeAddress, writePref } from "@/lib/prefs";
import { MarketExtras } from "@/components/MarketExtras";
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
    sort: z.enum(["newest", "price-asc", "price-desc", "name"]).optional().default("newest"),
    product: z.string().uuid().optional(),
  }),
  loaderDeps: ({ search }) => ({ q: search.q, product: search.product }),
  loader: async ({ context, deps }) => {
    await context.queryClient.ensureQueryData(catalogQuery(deps.q, "market"));
    if (deps.product) await context.queryClient.ensureQueryData(productDetailQuery(deps.product));
  },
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
  const { data: productDetail } = useQuery({
    ...productDetailQuery(filters.product ?? ""),
    enabled: Boolean(filters.product),
  });
  const [cart, setCart] = useState<CartItem[]>([]);
  const [storeId, setStoreId] = useState<string | null>(null);
  const [selectedStoreName, setSelectedStoreName] = useState<string | null>(null);
  const [address, setAddress] = useState("");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [inStock, setInStock] = useState(false);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [onlyStore, setOnlyStore] = useState("");
  const [userId, setUserId] = useState<string | null>(null);
  useEffect(() => {
    setAddress(readAddress(userId));
  }, [userId]);
  const [note, setNote] = useState("");
  const [deliveryTime, setDeliveryTime] = useState("");
  const [cash, setCash] = useState("");
  const [saver, setSaver] = useState(false);
  const [recent, setRecent] = useState<string[]>([]);
  const [layoutMode, setLayoutMode] = useState<"grid" | "list">("grid");
  useEffect(() => {
    setLayoutMode(readPref("market-layout") === "list" ? "list" : "grid");
  }, []);
  useEffect(() => {
    setSaver(readPref("saver") === "1");
    const saved = readPref("searches").split("\n").filter(Boolean);
    const next = filters.q ? [filters.q, ...saved.filter((term) => term !== filters.q)] : saved;
    setRecent(next.slice(0, 5));
    writePref("searches", next.slice(0, 5).join("\n"));
  }, [filters.q]);
  const orderNotes = [
    note.trim(),
    deliveryTime && `وقت التوصيل المفضل: ${deliveryTime}`,
    cash && `أحتاج فكة من: ${cash} أوقية`,
  ]
    .filter(Boolean)
    .join(" | ");
  const [cartOwner, setCartOwner] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    const saved = loadCart(userId);
    setCart(saved?.items ?? []);
    setStoreId(saved?.storeId ?? null);
    setSelectedStoreName(saved?.storeName ?? null);
    setCartOwner(userId);
  }, [userId]);
  useEffect(() => {
    if (cartOwner !== userId) return;
    saveCart(
      storeId ? { storeId, storeName: selectedStoreName ?? "متجر", items: cart } : null,
      userId,
    );
  }, [cartOwner, userId, cart, storeId, selectedStoreName]);
  const [loading, setLoading] = useState(false);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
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
  const products = [...data.products]
    .filter((item) => !filters.city || item.stores?.city === filters.city)
    .filter((item) => !minPrice || Number(item.price_mru) >= Number(minPrice))
    .filter((item) => !maxPrice || Number(item.price_mru) <= Number(maxPrice))
    .filter((item) => !inStock || item.stock > 0)
    .filter((item) => !favoritesOnly || favoriteSet.has(item.id))
    .filter((item) => !onlyStore || item.store_id === onlyStore)
    .sort((a, b) => {
      if (filters.sort === "price-asc") return Number(a.price_mru) - Number(b.price_mru);
      if (filters.sort === "price-desc") return Number(b.price_mru) - Number(a.price_mru);
      if (filters.sort === "name") return a.name.localeCompare(b.name, "ar");
      return 0;
    });

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const orderText = [
    `طلب من ${storeName ?? "المتجر"}:`,
    ...cart.map((item) => `- ${item.name} × ${item.quantity}`),
    `الإجمالي: ${formatMRU(total)}`,
    orderNotes,
  ].join("\n");
  const orderUrl = buildWhatsAppUrl(
    data.products.find((item) => item.store_id === storeId)?.stores?.phone,
    orderText,
  );
  function undoable(message: string) {
    const snapshot = { cart, storeId, selectedStoreName };
    toast(message, {
      action: {
        label: "تراجع",
        onClick: () => {
          setCart(snapshot.cart);
          setStoreId(snapshot.storeId);
          setSelectedStoreName(snapshot.selectedStoreName);
        },
      },
    });
  }
  function clearCart() {
    undoable("أُفرغت السلة");
    setCart([]);
    setStoreId(null);
    setSelectedStoreName(null);
  }
  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast.success("تم النسخ");
    } catch {
      toast.error("تعذر النسخ");
    }
  }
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
    if (!switchingStore) toast.success("أُضيف إلى السلة");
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
    undoable("حُذف المنتج من السلة");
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
        p_notes: orderNotes,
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
      setNote("");
      setDeliveryTime("");
      setCash("");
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
  if (filters.product) {
    if (!productDetail) {
      return (
        <div className="section-shell py-10">
          <EmptyState
            icon={ShoppingBag}
            title="المنتج غير متاح"
            description="قد يكون المنتج حُذف أو أوقفه المتجر، أو لم يعد الرابط صالحاً."
          />
          <Button
            className="mt-4"
            variant="outline"
            onClick={() =>
              navigateRoute({
                search: { q: filters.q, city: filters.city, sort: filters.sort },
              })
            }
          >
            العودة إلى السوق
          </Button>
        </div>
      );
    }
    const detailImage = productDetail.image_url?.startsWith("https://")
      ? productDetail.image_url
      : (productDetail.media_urls?.[0] ?? null);
    const detailWhatsapp = buildWhatsAppUrl(
      productDetail.stores?.phone,
      `مرحباً، أود شراء المنتج ${productDetail.name} بسعر ${formatMRU(productDetail.price_mru)}.`,
    );
    return (
      <div className="section-shell py-8 md:py-10">
        <button
          type="button"
          className="mb-5 text-sm font-semibold text-primary underline"
          onClick={() =>
            navigateRoute({
              search: { q: filters.q, city: filters.city, sort: filters.sort },
            })
          }
        >
          العودة إلى نتائج السوق
        </button>
        <div className="grid gap-8 rounded-3xl border bg-card p-5 md:grid-cols-2 md:p-8">
          <div className="min-h-64 overflow-hidden rounded-2xl bg-muted">
            {detailImage ? (
              <img
                src={detailImage}
                alt={productDetail.name}
                className="h-full max-h-[520px] w-full object-contain"
              />
            ) : (
              <div className="grid min-h-64 place-items-center text-muted-foreground">
                <ShoppingBag className="size-16" />
              </div>
            )}
          </div>
          <div className="flex flex-col">
            <p className="text-xs font-bold tracking-wide text-primary">تفاصيل المنتج</p>
            <h1 className="mt-2 text-3xl font-extrabold">{productDetail.name}</h1>
            <p className="mt-4 whitespace-pre-wrap leading-8 text-muted-foreground">
              {productDetail.description || "لا يوجد وصف إضافي لهذا المنتج."}
            </p>
            <div className="mt-5 flex items-center gap-2 text-sm text-muted-foreground">
              <Store className="size-4" />
              {productDetail.stores?.name ?? "متجر TIMINIT"}
              {productDetail.stores?.city ? (
                <>
                  <span>·</span>
                  <MapPin className="size-4" />
                  {productDetail.stores.city}
                </>
              ) : null}
            </div>
            <p className="mt-6 text-2xl font-extrabold text-primary">
              {formatMRU(productDetail.price_mru)}
            </p>
            <p
              className={
                productDetail.stock > 0
                  ? "mt-2 text-sm text-emerald-700"
                  : "mt-2 text-sm text-destructive"
              }
            >
              {productDetail.stock > 0 ? `متوفر: ${productDetail.stock}` : "نفد المخزون حالياً"}
            </p>
            <div className="mt-auto flex flex-wrap gap-3 pt-8">
              <Button
                disabled={productDetail.stock < 1}
                onClick={() => {
                  add(productDetail);
                  navigateRoute({
                    search: { q: filters.q, city: filters.city, sort: filters.sort },
                  });
                  window.setTimeout(
                    () =>
                      document
                        .getElementById("cart")
                        ?.scrollIntoView({ behavior: "smooth", block: "start" }),
                    150,
                  );
                }}
              >
                <ShoppingCart className="size-4" />
                اشتر الآن
              </Button>
              <Button
                variant="outline"
                disabled={productDetail.stock < 1}
                onClick={() => {
                  add(productDetail);
                  toast.info("أُضيف المنتج إلى سلتك");
                }}
              >
                <Plus className="size-4" />
                أضف إلى السلة
              </Button>
              {detailWhatsapp && (
                <a
                  href={detailWhatsapp}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-10 items-center gap-2 rounded-md border px-4 text-sm font-semibold"
                >
                  <MessageCircle className="size-4" /> استفسر من المتجر
                </a>
              )}
            </div>
          </div>
        </div>
      </div>
    );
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
            className="surface-card mb-5 grid gap-3 rounded-2xl p-4 sm:grid-cols-[minmax(0,1fr)_180px_180px_auto] sm:items-end"
            onSubmit={(event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              navigateRoute({
                search: {
                  q: String(form.get("q") ?? "").trim(),
                  city: filters.city,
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
              {(filters.q || filters.city || filters.sort !== "newest") && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => navigateRoute({ search: { q: "", city: "", sort: "newest" } })}
                >
                  <X className="size-4" /> مسح
                </Button>
              )}
            </div>
          </form>
          <div className="mb-4 flex flex-wrap items-center gap-3 text-xs">
            <Input
              type="number"
              min="0"
              inputMode="numeric"
              className="w-28"
              placeholder="أدنى سعر"
              aria-label="أدنى سعر"
              value={minPrice}
              onChange={(e) => setMinPrice(e.target.value)}
            />
            <Input
              type="number"
              min="0"
              inputMode="numeric"
              className="w-28"
              placeholder="أعلى سعر"
              aria-label="أعلى سعر"
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
            />
            <label className="flex items-center gap-1">
              <input
                type="checkbox"
                checked={inStock}
                onChange={(e) => setInStock(e.target.checked)}
              />{" "}
              المتوفر فقط
            </label>
            {userId && (
              <label className="flex items-center gap-1">
                <input
                  type="checkbox"
                  checked={favoritesOnly}
                  onChange={(e) => setFavoritesOnly(e.target.checked)}
                />{" "}
                مفضلتي
              </label>
            )}
            {onlyStore && (
              <Button size="sm" variant="outline" onClick={() => setOnlyStore("")}>
                <X /> كل المتاجر
              </Button>
            )}
            <Button size="sm" variant="ghost" onClick={() => copy(window.location.href)}>
              نسخ رابط البحث
            </Button>
            <label className="flex items-center gap-1">
              <input
                type="checkbox"
                checked={saver}
                onChange={(e) => {
                  setSaver(e.target.checked);
                  writePref("saver", e.target.checked ? "1" : "0");
                }}
              />{" "}
              توفير البيانات
            </label>
            {recent.map((term) => (
              <Button
                key={term}
                size="sm"
                variant="outline"
                onClick={() => navigateRoute({ search: { ...filters, q: term } })}
              >
                {term}
              </Button>
            ))}
            <span role="status">{products.length} منتج</span>
            <div
              className="mr-auto inline-flex items-center gap-1 rounded-lg border p-1"
              aria-label="طريقة عرض المنتجات"
            >
              <Button
                size="sm"
                variant={layoutMode === "grid" ? "default" : "ghost"}
                aria-pressed={layoutMode === "grid"}
                onClick={() => {
                  setLayoutMode("grid");
                  writePref("market-layout", "grid");
                }}
              >
                <LayoutGrid className="size-4" /> شبكة
              </Button>
              <Button
                size="sm"
                variant={layoutMode === "list" ? "default" : "ghost"}
                aria-pressed={layoutMode === "list"}
                onClick={() => {
                  setLayoutMode("list");
                  writePref("market-layout", "list");
                }}
              >
                <List className="size-4" /> قائمة
              </Button>
            </div>
          </div>
          <p className="mb-4 text-xs text-muted-foreground">
            {filters.q ? `نتائج البحث عن: ${filters.q} · ` : ""}
            البحث يأتي من الكتالوج، وتُطبّق المدينة والفرز على النتائج المعروضة (حتى 30 منتجاً).
          </p>
          {products.length === 0 ? (
            <EmptyState
              icon={Store}
              title={data.products.length ? "لا توجد منتجات مطابقة" : "السوق بانتظار أول منتج"}
              description={
                data.products.length
                  ? "غيّر البحث أو خيارات التصفية لإظهار منتجات أخرى."
                  : "لا نعرض منتجات تجريبية. أضف متجرك ومنتجاتك الحقيقية لتصبح متاحة للشراء."
              }
            />
          ) : (
            <div
              className={
                layoutMode === "grid" ? "grid gap-4 sm:grid-cols-2 xl:grid-cols-3" : "grid gap-3"
              }
            >
              {products.map((product) => {
                const imageUrl = product.image_url?.startsWith("https://")
                  ? product.image_url
                  : (product.media_urls?.[0] ?? null);
                const phoneNumber = normalizeMauritaniaWhatsAppNumber(product.stores?.phone);
                const whatsappUrl = buildWhatsAppUrl(
                  product.stores?.phone,
                  product.stock > 0
                    ? `مرحباً، أود الاستفسار عن المنتج ${product.name} بسعر ${formatMRU(product.price_mru)}. هل هو متاح؟`
                    : `مرحباً، متى يتوفر المنتج ${product.name} من جديد؟`,
                );
                return (
                  <article
                    key={product.id}
                    className={`surface-card flex ${layoutMode === "grid" ? "flex-col rounded-2xl p-5" : "flex-row flex-wrap items-center gap-4 rounded-xl p-3 sm:flex-nowrap"}`}
                  >
                    {imageUrl && !saver ? (
                      <a
                        href={imageUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`تكبير صورة ${product.name}`}
                      >
                        <img
                          src={imageUrl}
                          alt={product.name}
                          loading="lazy"
                          className="mb-4 aspect-[4/3] w-full rounded-xl bg-muted object-cover"
                        />
                      </a>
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
                        {product.stock < 1
                          ? "نفد المخزون"
                          : product.stock <= 3
                            ? `آخر ${product.stock} قطع`
                            : `متوفر: ${product.stock}`}
                      </span>
                    </div>
                    <h2 className="mt-4 text-lg font-bold">
                      <button
                        type="button"
                        className="text-right hover:text-primary hover:underline"
                        onClick={() =>
                          navigateRoute({ search: { ...filters, product: product.id } })
                        }
                      >
                        {product.name}
                      </button>
                    </h2>
                    <p className="mt-1 line-clamp-2 min-h-10 text-xs leading-5 text-muted-foreground">
                      {product.description || "منتج معروض من متجر مسجل على TIMINIT."}
                    </p>
                    <div className="mt-3 flex items-center gap-1 text-xs text-muted-foreground">
                      <Store className="size-3.5" />
                      <button
                        type="button"
                        className="underline"
                        onClick={() => setOnlyStore(product.store_id)}
                      >
                        {product.stores?.name}
                      </button>
                      <span>·</span>
                      <MapPin className="size-3.5" />
                      {product.stores?.city}
                    </div>
                    <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
                      <strong className="text-primary">{formatMRU(product.price_mru)}</strong>
                      <div className="flex flex-wrap items-center gap-2">
                        {whatsappUrl && (
                          <a
                            href={whatsappUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`الاستفسار عبر واتساب عن ${product.name}`}
                            className="inline-flex h-9 items-center gap-1 rounded-md border px-3 text-xs font-semibold hover:bg-accent"
                          >
                            <MessageCircle className="size-4" />
                            {product.stock > 0 ? "واتساب" : "متى يتوفر؟"}
                          </a>
                        )}
                        {whatsappUrl && (
                          <a
                            href={phoneNumber ? `tel:+${phoneNumber}` : undefined}
                            className="inline-flex h-9 items-center rounded-md border px-3 text-xs font-semibold"
                          >
                            اتصال
                          </a>
                        )}
                        <Button size="sm" disabled={product.stock < 1} onClick={() => add(product)}>
                          <Plus />
                          أضف
                          {cart.find((item) => item.id === product.id) &&
                            ` (${cart.find((item) => item.id === product.id)?.quantity})`}
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={product.stock < 1}
                          onClick={() => {
                            add(product);
                            window.setTimeout(
                              () =>
                                document
                                  .getElementById("cart")
                                  ?.scrollIntoView({ behavior: "smooth", block: "start" }),
                              100,
                            );
                          }}
                        >
                          اشتر الآن
                        </Button>
                        <ShareButton productName={product.name} />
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
        <aside id="cart" className="h-fit rounded-2xl border bg-card p-5 lg:sticky lg:top-24">
          <div className="flex items-center gap-2">
            <ShoppingCart className="text-primary" />
            <h2 className="font-extrabold">سلة المشتريات</h2>
            <span className="mr-auto rounded-full bg-secondary px-2 py-0.5 text-xs font-bold">
              {cartCount}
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
                onChange={(e) => {
                  setAddress(e.target.value);
                  writeAddress(e.target.value, userId);
                }}
                className="mt-2"
                placeholder="المدينة، الحي، أقرب معلم"
              />
              <Input
                className="mt-2"
                aria-label="ملاحظة للمتجر"
                placeholder="ملاحظة للمتجر (اختياري)"
                maxLength={300}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
              <select
                aria-label="وقت التوصيل المفضل"
                value={deliveryTime}
                onChange={(e) => setDeliveryTime(e.target.value)}
                className="mt-2 h-10 w-full rounded-md border bg-background px-3 text-sm"
              >
                <option value="">وقت التوصيل: أي وقت</option>
                <option>صباحاً</option>
                <option>بعد الظهر</option>
                <option>مساءً</option>
              </select>
              <Input
                className="mt-2"
                type="number"
                min="0"
                aria-label="المبلغ الذي ستدفع به"
                placeholder="أحتاج فكة من مبلغ (اختياري)"
                value={cash}
                onChange={(e) => setCash(e.target.value)}
              />
              <Button disabled={loading} className="mt-4 w-full">
                {loading ? "جارٍ تأكيد الطلب..." : "تأكيد الطلب"}
              </Button>
              <div className="mt-3 flex flex-wrap gap-3 text-xs font-semibold">
                {orderUrl && (
                  <a href={orderUrl} target="_blank" rel="noopener noreferrer">
                    إرسال السلة للمتجر بواتساب
                  </a>
                )}
                <button type="button" onClick={() => copy(orderText)}>
                  نسخ الملخص
                </button>
                <button type="button" onClick={clearCart} className="text-destructive">
                  إفراغ السلة
                </button>
              </div>
            </form>
          )}
        </aside>
      </div>
      <MarketExtras count={cartCount} total={formatMRU(total)} />
    </>
  );
}

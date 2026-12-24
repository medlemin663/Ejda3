import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import {
  MapPin,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  ShoppingCart,
  Store,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { catalogQuery } from "@/lib/queries";
import { formatMRU } from "@/lib/format";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/market")({
  loader: ({ context }) => context.queryClient.ensureQueryData(catalogQuery("", "market")),
  head: () => ({
    meta: [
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
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const { data } = useSuspenseQuery(catalogQuery(search, "market"));
  const [cart, setCart] = useState<CartItem[]>([]);
  const [storeId, setStoreId] = useState<string | null>(null);
  const [selectedStoreName, setSelectedStoreName] = useState<string | null>(null);
  const [address, setAddress] = useState("");
  const [loading, setLoading] = useState(false);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const storeName = selectedStoreName;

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
            onSubmit={(event) => {
              event.preventDefault();
              setSearch(searchInput.trim());
            }}
            className="surface-card mb-5 flex flex-col gap-2 rounded-2xl p-3 sm:flex-row"
            role="search"
            aria-label="البحث في منتجات السوق"
          >
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute right-3 top-3 size-4 text-muted-foreground" />
              <Input
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                maxLength={100}
                aria-label="اسم المنتج"
                placeholder="ابحث عن منتج بالاسم..."
                className="pr-10"
              />
            </div>
            <Button type="submit" className="sm:min-w-28">
              بحث
            </Button>
            {search && (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setSearch("");
                  setSearchInput("");
                }}
                aria-label="مسح البحث"
              >
                <X className="size-4" />
                مسح
              </Button>
            )}
          </form>
          {search && (
            <p className="mb-4 text-xs text-muted-foreground">
              نتائج البحث عن: <strong className="text-foreground">{search}</strong>
              {" · "}
              {data.products.length} منتج
            </p>
          )}
          {data.products.length === 0 ? (
            <EmptyState
              icon={Store}
              title={search ? "لا توجد منتجات مطابقة" : "السوق بانتظار أول منتج"}
              description={
                search
                  ? "جرّب اسماً آخر أو امسح البحث لعرض المنتجات المتاحة."
                  : "لا نعرض منتجات تجريبية. أضف متجرك ومنتجاتك الحقيقية لتصبح متاحة للشراء."
              }
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {data.products.map((product) => {
                const imageUrl =
                  product.image_url?.startsWith("https://")
                    ? product.image_url
                    : (product.media_urls?.[0] ?? null);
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
                    <div className="mt-5 flex items-center justify-between gap-2">
                      <strong className="text-primary">{formatMRU(product.price_mru)}</strong>
                      <Button size="sm" disabled={product.stock < 1} onClick={() => add(product)}>
                        <Plus />
                        أضف
                      </Button>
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

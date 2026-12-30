import { createFileRoute } from "@tanstack/react-router";
import {
  canTransitionTripStatus,
  tripStatusLabels,
  type TripStatus,
} from "@/lib/transport-operations";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useId, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  Building2,
  BusFront,
  CalendarCheck2,
  ClipboardList,
  Copy,
  Package,
  Plus,
  Store,
  Users,
  Wrench,
} from "lucide-react";
import { toast } from "sonner";
import { accountQuery, catalogQuery } from "@/lib/queries";
import { formatDate, formatMRU, operationLabels, statusLabels } from "@/lib/format";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { EmptyState } from "@/components/EmptyState";
import { StudioOverview } from "@/components/StudioOverview";
import { MerchantAnalytics } from "@/components/MerchantAnalytics";
import { getMerchantAnalytics } from "@/lib/merchant-analytics.functions";
import { createSupportTicket } from "@/lib/support.functions";
import {
  createListingMediaSignedUrl,
  uploadListingMedia,
  validateListingMediaFiles,
} from "@/lib/listing-media";

export const Route = createFileRoute("/_authenticated/studio")({
  loader: ({ context }) => context.queryClient.ensureQueryData(accountQuery()),
  head: () => ({
    meta: [
      { title: "إدارة النشاط | TIMINIT" },
      {
        name: "description",
        content:
          "إنشاء وإدارة المؤسسات والمحلات والمنتجات والخدمات والمعدات وشركات النقل والرحلات.",
      },
      { property: "og:title", content: "استوديو أعمال TIMINIT" },
      { property: "og:description", content: "أدوات تشغيل الأنشطة والخدمات من حساب واحد." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: StudioPage,
});

type Tab = "business" | "market" | "services" | "rental" | "transport" | "operations";
const tabs = [
  { id: "business", label: "النشاط", icon: Building2 },
  { id: "market", label: "السوق", icon: Store },
  { id: "services", label: "الخدمات", icon: CalendarCheck2 },
  { id: "rental", label: "التأجير", icon: Wrench },
  { id: "transport", label: "النقل", icon: BusFront },
  { id: "operations", label: "العمليات", icon: ClipboardList },
] as const;

function StudioPage() {
  const { data } = useSuspenseQuery(accountQuery());
  const [tab, setTab] = useState<Tab>("business");
  const [businessId, setBusinessId] = useState(data.businesses[0]?.id ?? "");
  const [loading, setLoading] = useState(false);
  const [transitioning, setTransitioning] = useState<string | null>(null);
  const [verificationBusy, setVerificationBusy] = useState<string | null>(null);
  const [selectedCategoryId, setSelectedCategoryId] = useState("");
  const submitSupportTicket = useServerFn(createSupportTicket);
  const { data: marketCatalog } = useQuery({
    ...catalogQuery("", "market"),
    enabled: tab === "market",
  });
  const selectedCategory = marketCatalog?.categories.find(
    (category) => category.id === selectedCategoryId,
  );
  const categoryAttributeSchema = (selectedCategory?.attributes_schema ?? {}) as Record<
    string,
    {
      type?: string;
      options?: string[];
      label_ar?: string;
      min?: number;
      max?: number;
      required?: boolean;
    }
  >;
  const queryClient = useQueryClient();
  const business = data.businesses.find((item) => item.id === businessId) ?? data.businesses[0];
  const businessIds = data.businesses.map((item) => item.id);
  const { data: merchantAnalytics } = useQuery({
    queryKey: ["merchant-analytics", business?.id ?? "all"],
    enabled: businessIds.length > 0,
    queryFn: () => getMerchantAnalytics({ data: { businessId: business?.id ?? null } }),
    staleTime: 60_000,
  });
  const { data: ownerOperations = [] } = useQuery({
    queryKey: ["owner-operations", businessIds],
    enabled: businessIds.length > 0,
    queryFn: async () => {
      const { data: rows, error } = await supabase
        .from("operations")
        .select("id,reference,operation_type,status,amount_mru,created_at,businesses(name)")
        .in("business_id", businessIds)
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return rows;
    },
  });
  const storeIds = business?.stores.map((store) => store.id) ?? [];
  const { data: inventory = [], refetch: refetchInventory } = useQuery({
    queryKey: ["studio-inventory", business?.id],
    enabled: tab === "market" && storeIds.length > 0,
    queryFn: async () => {
      const { data: rows, error } = await supabase
        .from("products")
        .select("id,name,price_mru,stock,is_active,store_id,stores(name)")
        .in("store_id", storeIds)
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return rows ?? [];
    },
  });
  const { data: serviceItems = [], refetch: refetchServices } = useQuery({
    queryKey: ["studio-services", business?.id],
    enabled: tab === "services" && !!business,
    queryFn: async () => {
      if (!business) return [];
      const { data: rows, error } = await supabase
        .from("services")
        .select("id,name,description,price_mru,duration_minutes,city,is_active")
        .eq("business_id", business.id)
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return rows ?? [];
    },
  });
  const { data: rentalItems = [], refetch: refetchRentals } = useQuery({
    queryKey: ["studio-rentals", business?.id],
    enabled: tab === "rental" && !!business,
    queryFn: async () => {
      if (!business) return [];
      const { data: rows, error } = await supabase
        .from("rental_items")
        .select("id,name,description,price_per_day_mru,deposit_mru,city,is_active")
        .eq("business_id", business.id)
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return rows ?? [];
    },
  });
  const { data: transport, refetch: refetchTransport } = useQuery({
    queryKey: ["transport-studio", business?.id],
    enabled: tab === "transport" && !!business,
    queryFn: async () => {
      if (!business) throw new Error("اختر نشاطاً قبل عرض بيانات النقل");
      const { data: company, error } = await supabase
        .from("transport_companies")
        .select("id,business_id")
        .eq("business_id", business.id)
        .maybeSingle();
      if (error) throw error;
      if (!company)
        return {
          company: null,
          vehicles: [],
          routes: [],
          drivers: [],
          trips: [],
          bookings: [],
        };
      const [vehicles, routes, drivers] = await Promise.all([
        supabase
          .from("vehicles")
          .select("id,registration_number,vehicle_type,capacity")
          .eq("company_id", company.id)
          .order("created_at"),
        supabase
          .from("routes")
          .select("id,origin,destination")
          .eq("company_id", company.id)
          .order("created_at"),
        supabase
          .from("drivers")
          .select("id,full_name,license_number,is_verified,is_active")
          .eq("company_id", company.id)
          .order("created_at"),
      ]);
      if (vehicles.error || routes.error || drivers.error) {
        throw vehicles.error || routes.error || drivers.error;
      }
      const routeIds = (routes.data ?? []).map((route) => route.id);
      const trips = routeIds.length
        ? await supabase
            .from("trips")
            .select(
              "id,departure_at,price_mru,seats_available,status,route_id,vehicle_id,driver_id",
            )
            .in("route_id", routeIds)
            .order("departure_at", { ascending: false })
            .limit(30)
        : { data: [], error: null };
      if (trips.error) throw trips.error;
      const tripIds = (trips.data ?? []).map((trip) => trip.id);
      const bookings = tripIds.length
        ? await supabase
            .from("trip_bookings")
            .select("id,trip_id,seat_number,status,checked_in_at")
            .in("trip_id", tripIds)
        : { data: [], error: null };
      if (bookings.error) throw bookings.error;
      return {
        company,
        vehicles: vehicles.data ?? [],
        routes: routes.data ?? [],
        drivers: drivers.data ?? [],
        trips: trips.data ?? [],
        bookings: bookings.data ?? [],
      };
    },
  });
  async function invalidate() {
    await queryClient.invalidateQueries({ queryKey: ["account"] });
    await queryClient.invalidateQueries({ queryKey: ["catalog"] });
    await queryClient.invalidateQueries({ queryKey: ["studio-inventory"] });
    await queryClient.invalidateQueries({ queryKey: ["studio-services"] });
    await queryClient.invalidateQueries({ queryKey: ["studio-rentals"] });
    await queryClient.invalidateQueries({ queryKey: ["transport-studio"] });
    await queryClient.invalidateQueries({ queryKey: ["owner-operations"] });
  }
  async function run(
    action: () => PromiseLike<{ error: { message: string } | null }>,
    success: string,
    reset?: () => void,
  ) {
    if (loading) return;
    setLoading(true);
    try {
      const { error } = await action();
      if (error) {
        toast.error(error.message);
        return;
      }
      toast.success(success);
      reset?.();
      await invalidate();
    } catch (error) {
      console.error("[TIMINIT studio action]", error);
      toast.error("تعذر تنفيذ العملية بسبب مشكلة في الاتصال. حاول مجدداً.");
    } finally {
      setLoading(false);
    }
  }
  async function transition(
    id: string,
    status: "confirmed" | "in_progress" | "completed" | "cancelled",
  ) {
    if (transitioning) return;
    setTransitioning(id);
    try {
      const { error } = await supabase.rpc("transition_operation", {
        p_operation_id: id,
        p_status: status,
        p_note: "تحديث من إدارة النشاط",
      });
      if (error) {
        toast.error(error.message);
        return;
      }
      toast.success("تم تحديث حالة العملية");
      await queryClient.invalidateQueries({ queryKey: ["owner-operations"] });
      await queryClient.invalidateQueries({ queryKey: ["account"] });
    } catch (error) {
      console.error("[TIMINIT operation transition]", error);
      toast.error("تعذر تحديث العملية بسبب مشكلة في الاتصال.");
    } finally {
      setTransitioning(null);
    }
  }
  const field = (form: HTMLFormElement, name: string) =>
    String(new FormData(form).get(name) ?? "").trim();

  return (
    <div className="section-shell py-8 md:py-10">
      <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
        <div>
          <p className="text-sm font-bold text-primary">TIMINIT BUSINESS</p>
          <h1 className="mt-2 text-3xl font-extrabold">إدارة نشاطك</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            أنشئ وشغّل أعمالك من حساب واحد، بصلاحيات مستقلة لكل نشاط.
          </p>
        </div>
        {data.businesses.length > 0 && (
          <div className="w-full md:w-72">
            <Label>النشاط الحالي</Label>
            <Select value={business?.id ?? ""} onValueChange={setBusinessId}>
              <SelectTrigger className="mt-2 h-11">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {data.businesses.map((item) => (
                  <SelectItem key={item.id} value={item.id}>
                    {item.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
      </div>
      <StudioOverview businesses={data.businesses} operations={ownerOperations} />
      {merchantAnalytics && <MerchantAnalytics data={merchantAnalytics} />}
      <div className="mt-7 flex gap-2 overflow-x-auto pb-2">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            aria-pressed={tab === id}
            onClick={() => setTab(id)}
            className={`flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold ${tab === id ? "bg-primary text-primary-foreground" : "bg-card text-muted-foreground border"}`}
          >
            <Icon className="size-4" />
            {label}
          </button>
        ))}
      </div>
      <div className="mt-6">
        {tab === "business" && (
          <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const form = e.currentTarget;
                const name = field(form, "name");
                const type = field(form, "business_type");
                await run(
                  () =>
                    supabase.rpc("create_business_with_referral", {
                      p_name: name,
                      p_slug: `biz-${Date.now().toString(36)}`,
                      p_business_type: type,
                      p_description: field(form, "description"),
                      p_city: field(form, "city"),
                      p_phone: field(form, "phone"),
                      p_referral_code: field(form, "referral_code") || null,
                    }),
                  "تم إنشاء نشاطك",
                  () => form.reset(),
                );
              }}
              className="surface-card rounded-2xl p-6"
            >
              <div className="flex items-center gap-3">
                <Plus className="text-primary" />
                <h2 className="text-xl font-extrabold">إنشاء نشاط جديد</h2>
              </div>
              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                <Field label="اسم النشاط" name="name" required />
                <div>
                  <Label>نوع النشاط</Label>
                  <Select name="business_type" defaultValue="shop">
                    <SelectTrigger className="mt-2">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="shop">محل تجاري</SelectItem>
                      <SelectItem value="individual">بائع فردي</SelectItem>
                      <SelectItem value="service_provider">مقدم خدمات</SelectItem>
                      <SelectItem value="rental">تأجير معدات</SelectItem>
                      <SelectItem value="transport">شركة نقل</SelectItem>
                      <SelectItem value="organization">مؤسسة</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <Field label="المدينة" name="city" required />
                <Field label="هاتف النشاط" name="phone" required dir="ltr" />
                <Field
                  label="رمز دعوة النشاط (اختياري)"
                  name="referral_code"
                  maxLength={24}
                  dir="ltr"
                  placeholder="PERSONAL CODE / BIZ-XXXXXXXX"
                />
              </div>
              <div className="mt-4">
                <Label>وصف النشاط</Label>
                <Textarea
                  name="description"
                  maxLength={2000}
                  className="mt-2"
                  placeholder="عرّف العملاء بنشاطك وما تقدمه..."
                />
              </div>
              <Button disabled={loading} className="mt-5">
                إنشاء النشاط
              </Button>
            </form>
            <div className="space-y-4">
              {data.businesses.map((item) => (
                <article
                  key={item.id}
                  className={`w-full rounded-2xl border p-5 ${business?.id === item.id ? "border-primary bg-secondary" : "bg-card"}`}
                >
                  <button
                    type="button"
                    aria-pressed={business?.id === item.id}
                    onClick={() => setBusinessId(item.id)}
                    className="w-full text-right"
                  >
                    <div className="flex justify-between gap-3">
                      <h3 className="font-extrabold">{item.name}</h3>
                      <span className="text-xs text-muted-foreground">
                        مستوى الحساب {item.verification_level}
                      </span>
                    </div>
                    <p className="mt-2 text-xs text-muted-foreground">
                      {item.city} · {item.stores.length} متاجر · {item.services.length} خدمات
                    </p>
                  </button>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                    <div>
                      <span className="block text-xs text-muted-foreground">رمز دعوة الأنشطة</span>
                      <span className="font-latin text-sm font-bold tracking-wider" dir="ltr">
                        {item.referral_code}
                      </span>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={verificationBusy === item.id}
                      onClick={async () => {
                        if (verificationBusy) return;
                        setVerificationBusy(item.id);
                        try {
                          const ticket = await submitSupportTicket({
                            data: {
                              category: "support",
                              subject: `طلب بدء توثيق النشاط: ${item.name}`.slice(0, 180),
                              message: `أرغب في بدء مراجعة توثيق النشاط التجاري في TIMINIT.\nاسم النشاط: ${item.name}\nمعرف النشاط: ${item.id}\nالمدينة: ${item.city}\n\nيرجى تزويدي بقائمة المتطلبات والقناة الآمنة المعتمدة لتقديم المستندات. لم أرفق أي وثائق هوية في هذه التذكرة.`,
                            },
                          });
                          toast.success(
                            `تم فتح طلب الدعم ${ticket.reference} لبدء إجراءات التوثيق`,
                          );
                        } catch (error) {
                          toast.error(
                            error instanceof Error ? error.message : "تعذر فتح طلب التوثيق",
                          );
                        } finally {
                          setVerificationBusy(null);
                        }
                      }}
                    >
                      {verificationBusy === item.id ? "جارٍ فتح الطلب..." : "طلب بدء التوثيق"}
                    </Button>
                    <p className="mt-2 text-[11px] leading-5 text-muted-foreground">
                      هذا طلب لبدء المراجعة فقط، وليس شارة توثيق. لا ترسل وثائق الهوية عبر تذكرة
                      الدعم.
                    </p>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t pt-3">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(item.referral_code);
                          toast.success("تم نسخ رمز دعوة النشاط");
                        } catch {
                          toast.error("تعذر نسخ الرمز؛ يمكنك تحديده ونسخه يدوياً");
                        }
                      }}
                    >
                      <Copy className="size-4" />
                      نسخ الرمز
                    </Button>
                    <p className="text-[11px] leading-5 text-muted-foreground">
                      هذا طلب لبدء المراجعة فقط، وليس شارة توثيق. لا ترسل وثائق الهوية عبر تذكرة
                      الدعم.
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        )}
        {tab !== "business" && !business && (
          <EmptyState
            icon={Building2}
            title="أنشئ نشاطك أولاً"
            description="قبل إضافة منتجات أو خدمات أو رحلات، أنشئ ملف النشاط الذي سيديرها."
            action={false}
          />
        )}
        {business && tab === "market" && (
          <div className="space-y-8">
            <div className="grid gap-6 lg:grid-cols-2">
              <FormCard
                title="إضافة متجر"
                icon={Store}
                onSubmit={async (form) => {
                  await run(
                    () =>
                      supabase.from("stores").insert({
                        business_id: business.id,
                        name: field(form, "name"),
                        city: field(form, "city"),
                        address: field(form, "address"),
                        phone: field(form, "phone"),
                        description: field(form, "description"),
                      }),
                    "تم إنشاء المتجر",
                    () => form.reset(),
                  );
                }}
              >
                <Field label="اسم المتجر" name="name" required />
                <Field label="المدينة" name="city" required />
                <Field label="العنوان" name="address" required />
                <Field label="الهاتف" name="phone" required />
                <Submit loading={loading} label="إنشاء المتجر" />
              </FormCard>
              <FormCard
                title="إضافة منتج"
                icon={Package}
                onSubmit={async (form) => {
                  const files = form.querySelector<HTMLInputElement>('input[name="media"]')?.files;
                  const mediaError = files?.length ? validateListingMediaFiles(files) : null;
                  if (mediaError) {
                    toast.error(mediaError);
                    return;
                  }
                  await run(
                    async () => {
                      if (!selectedCategoryId) {
                        toast.error("اختر تصنيفاً للمنتج");
                        return { error: { message: "category_required" } };
                      }
                      const attributes = Object.entries(categoryAttributeSchema).reduce<
                        Record<string, string | number | boolean>
                      >((result, [key, definition]) => {
                        const raw = field(form, `attribute_${key}`);
                        if (!raw) return result;
                        if (definition.type === "number") {
                          const value = Number(raw);
                          if (
                            !Number.isFinite(value) ||
                            (definition.min !== undefined && value < definition.min) ||
                            (definition.max !== undefined && value > definition.max)
                          ) {
                            throw new Error(`قيمة الخاصية ${definition.label_ar ?? key} غير صالحة`);
                          }
                          result[key] = value;
                        } else if (definition.type === "boolean") {
                          result[key] = raw === "true";
                        } else {
                          result[key] = raw;
                        }
                        return result;
                      }, {});
                      const mediaUrls = files?.length
                        ? await uploadListingMedia(files, "products")
                        : [];
                      return supabase.from("products").insert({
                        store_id: field(form, "store_id"),
                        category_id: selectedCategoryId,
                        condition: field(form, "condition") || "new",
                        sale_type: field(form, "sale_type") || "sale",
                        attributes,
                        name: field(form, "name"),
                        description: field(form, "description"),
                        price_mru: Number(field(form, "price")),
                        stock: Number(field(form, "stock")),
                        is_active: true,
                        ...(mediaUrls.length ? { media_urls: mediaUrls } : {}),
                      });
                    },
                    "تم نشر المنتج",
                    () => {
                      form.reset();
                      setSelectedCategoryId("");
                    },
                  );
                }}
              >
                <div>
                  <Label>المتجر</Label>
                  <Select name="store_id" required>
                    <SelectTrigger className="mt-2">
                      <SelectValue placeholder="اختر المتجر" />
                    </SelectTrigger>
                    <SelectContent>
                      {business.stores.map((store) => (
                        <SelectItem key={store.id} value={store.id}>
                          {store.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <Field label="اسم المنتج" name="name" required />
                <div>
                  <Label>تصنيف المنتج</Label>
                  <Select
                    name="category_id"
                    value={selectedCategoryId}
                    onValueChange={setSelectedCategoryId}
                    required
                  >
                    <SelectTrigger className="mt-2">
                      <SelectValue placeholder="اختر المجال والتصنيف" />
                    </SelectTrigger>
                    <SelectContent>
                      {(marketCatalog?.categories ?? [])
                        .filter((category) => category.sector === "market")
                        .map((category) => (
                          <SelectItem key={category.id} value={category.id}>
                            {category.name_ar}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label>حالة المنتج</Label>
                    <Select name="condition" defaultValue="new">
                      <SelectTrigger className="mt-2">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="new">جديد</SelectItem>
                        <SelectItem value="used">مستعمل</SelectItem>
                        <SelectItem value="refurbished">مجدد</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>نوع المعاملة</Label>
                    <Select name="sale_type" defaultValue="sale">
                      <SelectTrigger className="mt-2">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="sale">بيع</SelectItem>
                        <SelectItem value="rent">تأجير</SelectItem>
                        <SelectItem value="exchange">مبادلة</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                {selectedCategory && Object.keys(categoryAttributeSchema).length > 0 && (
                  <div className="rounded-xl border bg-muted/30 p-4">
                    <p className="mb-3 text-sm font-bold">مواصفات {selectedCategory.name_ar}</p>
                    <div className="grid gap-3 sm:grid-cols-2">
                      {Object.entries(categoryAttributeSchema).map(([key, definition]) => (
                        <div key={key}>
                          <Label htmlFor={`attribute-${key}`}>
                            {definition.label_ar ?? key.replaceAll("_", " ")}
                          </Label>
                          {definition.type === "select" ? (
                            <Select name={`attribute_${key}`}>
                              <SelectTrigger id={`attribute-${key}`} className="mt-2">
                                <SelectValue placeholder="اختر قيمة" />
                              </SelectTrigger>
                              <SelectContent>
                                {(definition.options ?? []).map((option) => (
                                  <SelectItem key={option} value={option}>
                                    {option}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          ) : definition.type === "boolean" ? (
                            <Select name={`attribute_${key}`}>
                              <SelectTrigger id={`attribute-${key}`} className="mt-2">
                                <SelectValue placeholder="حدد الخيار" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="true">نعم</SelectItem>
                                <SelectItem value="false">لا</SelectItem>
                              </SelectContent>
                            </Select>
                          ) : (
                            <Input
                              id={`attribute-${key}`}
                              name={`attribute_${key}`}
                              type={
                                definition.type === "number"
                                  ? "number"
                                  : definition.type === "date"
                                    ? "date"
                                    : "text"
                              }
                              min={definition.min}
                              max={definition.max}
                              required={definition.required}
                              className="mt-2"
                            />
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                <div className="grid grid-cols-2 gap-3">
                  <Field
                    label="السعر بالأوقية"
                    name="price"
                    type="number"
                    min="0"
                    step="0.01"
                    required
                  />
                  <Field label="المخزون" name="stock" type="number" min="0" required />
                </div>
                <div>
                  <Label>الوصف</Label>
                  <Textarea name="description" maxLength={3000} className="mt-2" />
                </div>
                <MediaField />
                <Submit loading={loading} label="نشر المنتج" disabled={!business.stores.length} />
              </FormCard>
            </div>
            <section className="mt-8">
              <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-primary">إدارة المخزون</p>
                  <h2 className="mt-1 text-xl font-extrabold">منتجات متاجرك</h2>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => refetchInventory()}
                >
                  تحديث القائمة
                </Button>
              </div>
              {inventory.length === 0 ? (
                <div className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">
                  لا توجد منتجات في متاجرك حتى الآن. أضف أول منتج من النموذج أعلاه.
                </div>
              ) : (
                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                  {inventory.map((product) => (
                    <InventoryProduct
                      key={product.id}
                      product={product}
                      onSaved={async () => {
                        await refetchInventory();
                        await queryClient.invalidateQueries({ queryKey: ["catalog"] });
                      }}
                    />
                  ))}
                </div>
              )}
              {inventory.length === 100 && (
                <p className="mt-3 text-xs text-muted-foreground">
                  تُعرض أول 100 منتج. ستضاف صفحات للتصفح عند توسيع إدارة المخزون.
                </p>
              )}
            </section>
          </div>
        )}
        {business && tab === "services" && (
          <div className="space-y-6">
            <FormCard
              title="نشر خدمة قابلة للحجز"
              icon={CalendarCheck2}
              onSubmit={async (form) => {
                const files = form.querySelector<HTMLInputElement>('input[name="media"]')?.files;
                const mediaError = files?.length ? validateListingMediaFiles(files) : null;
                if (mediaError) {
                  toast.error(mediaError);
                  return;
                }
                await run(
                  async () => {
                    const mediaPaths = files?.length
                      ? await uploadListingMedia(files, "services")
                      : [];
                    const imageUrl = mediaPaths[0]
                      ? await createListingMediaSignedUrl(mediaPaths[0])
                      : null;
                    return supabase.from("services").insert({
                      business_id: business.id,
                      name: field(form, "name"),
                      description: field(form, "description"),
                      price_mru: Number(field(form, "price")),
                      duration_minutes: Number(field(form, "duration")),
                      city: field(form, "city"),
                      ...(imageUrl ? { image_url: imageUrl } : {}),
                    });
                  },
                  "تم نشر الخدمة",
                  () => form.reset(),
                );
              }}
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="اسم الخدمة" name="name" required />
                <Field label="المدينة" name="city" defaultValue={business.city} required />
                <Field
                  label="السعر بالأوقية"
                  name="price"
                  type="number"
                  min="0"
                  step="0.01"
                  required
                />
                <Field
                  label="المدة بالدقائق"
                  name="duration"
                  type="number"
                  min="15"
                  max="1440"
                  defaultValue="60"
                  required
                />
              </div>
              <div>
                <Label>وصف الخدمة</Label>
                <Textarea name="description" maxLength={3000} className="mt-2" />
              </div>
              <MediaField single />
              <Submit loading={loading} label="نشر الخدمة" />
            </FormCard>
            <section>
              <div className="mb-4 flex items-end justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-primary">إدارة الخدمات</p>
                  <h2 className="mt-1 text-xl font-extrabold">خدمات {business.name}</h2>
                </div>
                <Button type="button" variant="outline" size="sm" onClick={() => refetchServices()}>
                  تحديث القائمة
                </Button>
              </div>
              {serviceItems.length === 0 ? (
                <div className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">
                  لا توجد خدمات لهذا النشاط بعد.
                </div>
              ) : (
                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                  {serviceItems.map((item) => (
                    <ManagedListingCard
                      key={item.id}
                      name={item.name}
                      location={item.city}
                      details={`${item.duration_minutes} دقيقة`}
                      price={item.price_mru}
                      priceUnit="للخدمة"
                      active={item.is_active}
                      onToggle={async (isActive) => {
                        const { error } = await supabase
                          .from("services")
                          .update({ is_active: isActive })
                          .eq("id", item.id);
                        if (error) toast.error("تعذر تحديث حالة الخدمة");
                        else {
                          toast.success(isActive ? "تم نشر الخدمة" : "تم إخفاء الخدمة");
                          await refetchServices();
                          await queryClient.invalidateQueries({ queryKey: ["catalog"] });
                        }
                      }}
                    />
                  ))}
                </div>
              )}
              {serviceItems.length === 100 && (
                <p className="mt-3 text-xs text-muted-foreground">تُعرض أول 100 خدمة لهذا النشاط.</p>
              )}
            </section>
          </div>
        )}
        {business && tab === "rental" && (
          <div className="space-y-6">
            <FormCard
              title="نشر معدة للتأجير"
              icon={Wrench}
              onSubmit={async (form) => {
                const files = form.querySelector<HTMLInputElement>('input[name="media"]')?.files;
                const mediaError = files?.length ? validateListingMediaFiles(files) : null;
                if (mediaError) {
                  toast.error(mediaError);
                  return;
                }
                await run(
                  async () => {
                    const mediaUrls = files?.length
                      ? await uploadListingMedia(files, "rentals")
                      : [];
                    return supabase.from("rental_items").insert({
                      business_id: business.id,
                      name: field(form, "name"),
                      description: field(form, "description"),
                      price_per_day_mru: Number(field(form, "price")),
                      deposit_mru: Number(field(form, "deposit") || 0),
                      city: field(form, "city"),
                      ...(mediaUrls.length ? { media_urls: mediaUrls } : {}),
                    });
                  },
                  "تم نشر المعدة",
                  () => form.reset(),
                );
              }}
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="اسم المعدة" name="name" required />
                <Field label="المدينة" name="city" defaultValue={business.city} required />
                <Field
                  label="سعر اليوم بالأوقية"
                  name="price"
                  type="number"
                  min="0"
                  step="0.01"
                  required
                />
                <Field
                  label="الضمان بالأوقية"
                  name="deposit"
                  type="number"
                  min="0"
                  step="0.01"
                  defaultValue="0"
                />
              </div>
              <div>
                <Label>المواصفات وشروط التأجير</Label>
                <Textarea name="description" maxLength={3000} className="mt-2" />
              </div>
              <MediaField />
              <Submit loading={loading} label="نشر المعدة" />
            </FormCard>
            <section>
              <div className="mb-4 flex items-end justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-primary">إدارة التأجير</p>
                  <h2 className="mt-1 text-xl font-extrabold">معدات {business.name}</h2>
                </div>
                <Button type="button" variant="outline" size="sm" onClick={() => refetchRentals()}>
                  تحديث القائمة
                </Button>
              </div>
              {rentalItems.length === 0 ? (
                <div className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">
                  لا توجد معدات منشورة لهذا النشاط بعد.
                </div>
              ) : (
                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                  {rentalItems.map((item) => (
                    <ManagedListingCard
                      key={item.id}
                      name={item.name}
                      location={item.city}
                      details={`الضمان ${formatMRU(item.deposit_mru)}`}
                      price={item.price_per_day_mru}
                      priceUnit="لليوم"
                      active={item.is_active}
                      onToggle={async (isActive) => {
                        const { error } = await supabase
                          .from("rental_items")
                          .update({ is_active: isActive })
                          .eq("id", item.id);
                        if (error) toast.error("تعذر تحديث حالة المعدة");
                        else {
                          toast.success(isActive ? "تم نشر المعدة" : "تم إخفاء المعدة");
                          await refetchRentals();
                          await queryClient.invalidateQueries({ queryKey: ["catalog"] });
                        }
                      }}
                    />
                  ))}
                </div>
              )}
              {rentalItems.length === 100 && (
                <p className="mt-3 text-xs text-muted-foreground">تُعرض أول 100 معدة لهذا النشاط.</p>
              )}
            </section>
          </div>
        )}
        {business && tab === "transport" && (
          <div className="space-y-6">
            {!transport?.company ? (
              <FormCard
                title="تسجيل شركة النقل"
                icon={BusFront}
                onSubmit={async (form) => {
                  await run(
                    () =>
                      supabase.from("transport_companies").insert({
                        business_id: business.id,
                        license_number: field(form, "license"),
                      }),
                    "تم تسجيل شركة النقل",
                    () => form.reset(),
                  );
                }}
              >
                <Field label="رقم الترخيص (إن وجد)" name="license" />
                <Submit loading={loading} label="تسجيل الشركة" />
              </FormCard>
            ) : (
              <>
                <FormCard
                  title="إضافة سائق"
                  icon={Users}
                  onSubmit={async (form) => {
                    const companyId = transport?.company?.id;
                    if (!companyId) {
                      toast.error("تعذر العثور على شركة النقل");
                      return;
                    }
                    const fullName = field(form, "driver_name");
                    const licenseNumber = field(form, "driver_license");
                    if (fullName.length < 3 || licenseNumber.length < 3) {
                      toast.error("أدخل اسم السائق ورقم رخصة صالحين");
                      return;
                    }
                    await run(
                      () =>
                        supabase.from("drivers").insert({
                          company_id: companyId,
                          full_name: fullName,
                          license_number: licenseNumber,
                        }),
                      "تمت إضافة السائق",
                      () => form.reset(),
                    );
                  }}
                >
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="اسم السائق" name="driver_name" minLength={3} required />
                    <Field label="رقم رخصة القيادة" name="driver_license" minLength={3} required />
                  </div>
                  <Submit loading={loading} label="إضافة السائق" />
                </FormCard>
                <div className="grid gap-6 lg:grid-cols-2">
                  <FormCard
                    title="إضافة مركبة"
                    icon={BusFront}
                    onSubmit={async (form) => {
                      const companyId = transport?.company?.id;
                      if (!companyId) {
                        toast.error("تعذر العثور على شركة النقل");
                        return;
                      }
                      const capacity = Number(field(form, "capacity"));
                      if (!Number.isInteger(capacity) || capacity < 1 || capacity > 100) {
                        toast.error("أدخل سعة صحيحة للمركبة بين 1 و100 مقعد");
                        return;
                      }
                      await run(
                        () =>
                          supabase.from("vehicles").insert({
                            company_id: companyId,
                            registration_number: field(form, "registration"),
                            vehicle_type: field(form, "type"),
                            capacity,
                          }),
                        "تمت إضافة المركبة",
                        () => form.reset(),
                      );
                    }}
                  >
                    <Field label="رقم التسجيل" name="registration" required />
                    <Field label="نوع المركبة" name="type" defaultValue="حافلة" required />
                    <Field
                      label="عدد المقاعد"
                      name="capacity"
                      type="number"
                      min="1"
                      max="100"
                      required
                    />
                    <Submit loading={loading} label="إضافة المركبة" />
                  </FormCard>
                  <FormCard
                    title="إضافة مسار"
                    icon={BusFront}
                    onSubmit={async (form) => {
                      const companyId = transport?.company?.id;
                      if (!companyId) {
                        toast.error("تعذر العثور على شركة النقل");
                        return;
                      }
                      const origin = field(form, "origin");
                      const destination = field(form, "destination");
                      if (origin.toLocaleLowerCase() === destination.toLocaleLowerCase()) {
                        toast.error("مدينة الانطلاق والوجهة يجب أن تكونا مختلفتين");
                        return;
                      }
                      await run(
                        () =>
                          supabase.from("routes").insert({
                            company_id: companyId,
                            origin,
                            destination,
                          }),
                        "تمت إضافة المسار",
                        () => form.reset(),
                      );
                    }}
                  >
                    <Field label="نقطة الانطلاق" name="origin" required />
                    <Field label="الوجهة" name="destination" required />
                    <Submit loading={loading} label="إضافة المسار" />
                  </FormCard>
                </div>
                <FormCard
                  title="جدولة رحلة"
                  icon={CalendarCheck2}
                  onSubmit={async (form) => {
                    const routeId = field(form, "route_id");
                    const vehicleId = field(form, "vehicle_id");
                    const vehicle = transport.vehicles.find((v) => v.id === vehicleId);
                    const departure = new Date(field(form, "departure"));
                    const price = Number(field(form, "price"));
                    if (
                      !Number.isFinite(departure.getTime()) ||
                      departure.getTime() <= Date.now()
                    ) {
                      toast.error("اختر موعد انطلاق صحيحاً في المستقبل");
                      return;
                    }
                    if (!Number.isFinite(price) || price < 0) {
                      toast.error("أدخل سعراً صحيحاً غير سالب");
                      return;
                    }
                    if (!routeId || !vehicle || vehicle.capacity < 1) {
                      toast.error("اختر مساراً ومركبة صالحة قبل نشر الرحلة");
                      return;
                    }
                    await run(
                      () =>
                        supabase.from("trips").insert({
                          route_id: routeId,
                          vehicle_id: vehicleId,
                          departure_at: departure.toISOString(),
                          price_mru: price,
                          seats_available: vehicle.capacity,
                        }),
                      "تم نشر الرحلة",
                      () => form.reset(),
                    );
                  }}
                >
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <Label>المسار</Label>
                      <Select name="route_id" required>
                        <SelectTrigger className="mt-2">
                          <SelectValue placeholder="اختر المسار" />
                        </SelectTrigger>
                        <SelectContent>
                          {transport.routes.map((route) => (
                            <SelectItem key={route.id} value={route.id}>
                              {route.origin} ← {route.destination}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label>المركبة</Label>
                      <Select name="vehicle_id" required>
                        <SelectTrigger className="mt-2">
                          <SelectValue placeholder="اختر المركبة" />
                        </SelectTrigger>
                        <SelectContent>
                          {transport.vehicles.map((vehicle) => (
                            <SelectItem key={vehicle.id} value={vehicle.id}>
                              {vehicle.registration_number} · {vehicle.capacity} مقاعد
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <Field label="موعد الانطلاق" name="departure" type="datetime-local" required />
                    <Field
                      label="سعر المقعد بالأوقية"
                      name="price"
                      type="number"
                      min="0"
                      step="0.01"
                      required
                    />
                  </div>
                  <Submit
                    loading={loading}
                    label="نشر الرحلة"
                    disabled={!transport.routes.length || !transport.vehicles.length}
                  />
                </FormCard>
                <section className="surface-card rounded-2xl p-5">
                  <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold text-primary">تشغيل النقل</p>
                      <h2 className="mt-1 text-xl font-extrabold">رحلات الشركة</h2>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => refetchTransport()}
                    >
                      تحديث الرحلات
                    </Button>
                  </div>
                  {transport.trips.length === 0 ? (
                    <p className="rounded-xl border border-dashed p-5 text-sm text-muted-foreground">
                      لا توجد رحلات مسجلة ضمن آخر 30 رحلة.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {transport.trips.map((trip) => {
                        const route = transport.routes.find((item) => item.id === trip.route_id);
                        const vehicle = transport.vehicles.find(
                          (item) => item.id === trip.vehicle_id,
                        );
                        const driver = transport.drivers.find((item) => item.id === trip.driver_id);
                        const bookings = transport.bookings.filter(
                          (item) => item.trip_id === trip.id,
                        );
                        const allowedStatuses = (
                          [
                            "scheduled",
                            "boarding",
                            "departed",
                            "completed",
                            "cancelled",
                          ] as TripStatus[]
                        ).filter((status) =>
                          canTransitionTripStatus(trip.status as TripStatus, status),
                        );
                        return (
                          <article key={trip.id} className="rounded-xl border p-4">
                            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                              <div>
                                <h3 className="font-bold">
                                  {route ? `${route.origin} ← ${route.destination}` : "مسار الرحلة"}
                                </h3>
                                <p className="mt-1 text-xs text-muted-foreground">
                                  {formatDate(trip.departure_at)} ·{" "}
                                  {vehicle?.registration_number ?? "مركبة غير محددة"} ·{" "}
                                  {trip.seats_available} مقاعد متاحة
                                </p>
                                <p className="mt-1 text-xs text-muted-foreground">
                                  {bookings.length} حجوزات مسجلة ·{" "}
                                  {bookings.filter((item) => item.checked_in_at).length} تم تسجيل
                                  حضورهم
                                </p>
                              </div>
                              <div className="flex items-center gap-3">
                                <span className="rounded-full bg-secondary px-2.5 py-1 text-xs font-bold">
                                  {tripStatusLabels[trip.status as TripStatus] ?? trip.status}
                                </span>
                                <strong className="text-sm text-primary">
                                  {formatMRU(trip.price_mru)}
                                </strong>
                              </div>
                            </div>
                            <div className="mt-4 grid gap-3 border-t pt-4 sm:grid-cols-2">
                              <div>
                                <Label htmlFor={`driver-${trip.id}`}>السائق المسؤول</Label>
                                <Select
                                  value={trip.driver_id ?? "unassigned"}
                                  onValueChange={(value) => {
                                    void run(
                                      () =>
                                        supabase
                                          .from("trips")
                                          .update({
                                            driver_id: value === "unassigned" ? null : value,
                                          })
                                          .eq("id", trip.id),
                                      "تم تحديث سائق الرحلة",
                                    );
                                  }}
                                  disabled={
                                    loading || ["completed", "cancelled"].includes(trip.status)
                                  }
                                >
                                  <SelectTrigger id={`driver-${trip.id}`} className="mt-2">
                                    <SelectValue placeholder="اختر السائق" />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="unassigned">بدون سائق</SelectItem>
                                    {transport.drivers
                                      .filter((item) => item.is_active)
                                      .map((item) => (
                                        <SelectItem key={item.id} value={item.id}>
                                          {item.full_name}
                                          {item.is_verified ? " · موثق" : " · غير موثق"}
                                        </SelectItem>
                                      ))}
                                  </SelectContent>
                                </Select>
                                {driver && (
                                  <p className="mt-1 text-xs text-muted-foreground">
                                    الرخصة: {driver.license_number}
                                  </p>
                                )}
                              </div>
                              <div>
                                <Label htmlFor={`trip-status-${trip.id}`}>حالة الرحلة</Label>
                                <Select
                                  value={trip.status}
                                  onValueChange={(value) => {
                                    if (
                                      !canTransitionTripStatus(
                                        trip.status as TripStatus,
                                        value as TripStatus,
                                      )
                                    ) {
                                      toast.error("انتقال حالة الرحلة غير مسموح");
                                      return;
                                    }
                                    void run(
                                      () =>
                                        supabase
                                          .from("trips")
                                          .update({ status: value })
                                          .eq("id", trip.id),
                                      "تم تحديث حالة الرحلة",
                                    );
                                  }}
                                  disabled={loading || allowedStatuses.length === 0}
                                >
                                  <SelectTrigger id={`trip-status-${trip.id}`} className="mt-2">
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value={trip.status}>
                                      {tripStatusLabels[trip.status as TripStatus] ?? trip.status}
                                    </SelectItem>
                                    {allowedStatuses.map((status) => (
                                      <SelectItem key={status} value={status}>
                                        {tripStatusLabels[status]}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              </div>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  )}
                </section>
              </>
            )}
          </div>
        )}
        {business && tab === "operations" && (
          <div>
            {ownerOperations.length === 0 ? (
              <EmptyState
                icon={ClipboardList}
                title="لا توجد عمليات على أنشطتك"
                description="ستظهر هنا طلبات وحجوزات العملاء لتتمكن من تأكيدها وتنفيذها وإكمالها."
                action={false}
              />
            ) : (
              <div className="space-y-4">
                {ownerOperations.map((operation) => (
                  <article key={operation.id} className="surface-card rounded-2xl p-5">
                    <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="font-extrabold">
                            {operationLabels[operation.operation_type]}
                          </h2>
                          <span className="rounded-full bg-secondary px-2.5 py-1 text-xs font-bold">
                            {statusLabels[operation.status]}
                          </span>
                        </div>
                        <p className="mt-2 text-xs text-muted-foreground">
                          {operation.businesses?.name} · {formatDate(operation.created_at)}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground" dir="ltr">
                          {operation.reference}
                        </p>
                      </div>
                      <strong className="text-primary">{formatMRU(operation.amount_mru)}</strong>
                    </div>
                    <div className="mt-4 flex flex-wrap gap-2 border-t pt-4">
                      {operation.status === "pending" && (
                        <Button
                          size="sm"
                          disabled={transitioning !== null}
                          onClick={() => transition(operation.id, "confirmed")}
                        >
                          تأكيد
                        </Button>
                      )}
                      {["confirmed", "paid"].includes(operation.status) && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={transitioning !== null}
                          onClick={() => transition(operation.id, "in_progress")}
                        >
                          بدء التنفيذ
                        </Button>
                      )}
                      {["confirmed", "paid", "in_progress"].includes(operation.status) && (
                        <Button
                          size="sm"
                          disabled={transitioning !== null}
                          onClick={() => transition(operation.id, "completed")}
                        >
                          إكمال العملية
                        </Button>
                      )}
                      {["pending", "confirmed"].includes(operation.status) && (
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={transitioning !== null}
                          onClick={() => transition(operation.id, "cancelled")}
                        >
                          إلغاء
                        </Button>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function InventoryProduct({
  product,
  onSaved,
}: {
  product: {
    id: string;
    name: string;
    price_mru: number;
    stock: number;
    is_active: boolean;
    stores: { name: string } | null;
  };
  onSaved: () => Promise<void>;
}) {
  const [stock, setStock] = useState(String(product.stock));
  const [busy, setBusy] = useState(false);
  const [active, setActive] = useState(product.is_active);
  async function saveStock() {
    const quantity = Number(stock);
    if (!Number.isSafeInteger(quantity) || quantity < 0 || quantity > 1_000_000) {
      toast.error("أدخل كمية صحيحة بين صفر ومليون");
      return;
    }
    setBusy(true);
    try {
      const { error } = await supabase
        .from("products")
        .update({ stock: quantity })
        .eq("id", product.id);
      if (error) {
        toast.error("تعذر تحديث المخزون");
        return;
      }
      toast.success("تم تحديث المخزون");
      await onSaved();
    } catch (error) {
      console.error("[TIMINIT inventory stock]", error);
      toast.error("تعذر الاتصال لتحديث المخزون.");
    } finally {
      setBusy(false);
    }
  }
  async function toggleActive() {
    setBusy(true);
    const next = !active;
    try {
      const { error } = await supabase
        .from("products")
        .update({ is_active: next })
        .eq("id", product.id);
      if (error) {
        toast.error("تعذر تغيير حالة المنتج");
        return;
      }
      setActive(next);
      toast.success(next ? "أصبح المنتج ظاهراً في السوق" : "تم إخفاء المنتج من السوق");
      await onSaved();
    } catch (error) {
      console.error("[TIMINIT inventory visibility]", error);
      toast.error("تعذر الاتصال لتغيير حالة المنتج.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <article className="surface-card rounded-2xl p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate font-extrabold">{product.name}</h3>
          <p className="mt-1 text-xs text-muted-foreground">{product.stores?.name ?? "المتجر"}</p>
        </div>
        <span
          className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${active ? "bg-secondary text-secondary-foreground" : "bg-muted text-muted-foreground"}`}
        >
          {active ? "منشور" : "مخفي"}
        </span>
      </div>
      <p className="mt-3 text-sm font-bold text-primary">{formatMRU(product.price_mru)}</p>
      <div className="mt-4 flex items-end gap-2">
        <div className="min-w-0 flex-1">
          <Label htmlFor={`stock-${product.id}`}>الكمية المتاحة</Label>
          <Input
            id={`stock-${product.id}`}
            type="number"
            min="0"
            max="1000000"
            step="1"
            value={stock}
            onChange={(event) => setStock(event.target.value)}
            className="mt-2"
          />
        </div>
        <Button
          type="button"
          size="sm"
          disabled={busy || stock === String(product.stock)}
          onClick={saveStock}
        >
          حفظ المخزون
        </Button>
      </div>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={busy}
        onClick={toggleActive}
        className="mt-3 w-full"
      >
        {active ? "إخفاء المنتج من السوق" : "إعادة نشر المنتج"}
      </Button>
    </article>
  );
}

function ManagedListingCard({
  name,
  location,
  details,
  price,
  priceUnit,
  active,
  onToggle,
}: {
  name: string;
  location: string;
  details: string;
  price: number | string;
  priceUnit: string;
  active: boolean;
  onToggle: (active: boolean) => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  async function toggle() {
    setBusy(true);
    try {
      await onToggle(!active);
    } catch {
      toast.error("تعذر تحديث حالة العرض");
    } finally {
      setBusy(false);
    }
  }
  return (
    <article className="surface-card rounded-2xl p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate font-extrabold">{name}</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            {location} · {details}
          </p>
        </div>
        <span
          className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${active ? "bg-secondary text-secondary-foreground" : "bg-muted text-muted-foreground"}`}
        >
          {active ? "منشور" : "مخفي"}
        </span>
      </div>
      <p className="mt-3 text-sm font-bold text-primary">
        {formatMRU(price)} {priceUnit}
      </p>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={busy}
        onClick={() => void toggle()}
        className="mt-3 w-full"
      >
        {active ? "إخفاء من العرض" : "إعادة النشر"}
      </Button>
    </article>
  );
}

function FormCard({
  title,
  icon: Icon,
  onSubmit,
  children,
}: {
  title: string;
  icon: typeof Store;
  onSubmit: (form: HTMLFormElement) => void;
  children: React.ReactNode;
}) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(e.currentTarget);
      }}
      className="surface-card h-fit rounded-2xl p-6"
    >
      <div className="mb-5 flex items-center gap-3">
        <Icon className="text-primary" />
        <h2 className="text-xl font-extrabold">{title}</h2>
      </div>
      <div className="space-y-4">{children}</div>
    </form>
  );
}
function Field({
  label,
  name,
  ...props
}: { label: string; name: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} name={name} className="mt-2" {...props} />
    </div>
  );
}
function Submit({
  loading,
  label,
  disabled,
}: {
  loading: boolean;
  label: string;
  disabled?: boolean;
}) {
  return (
    <Button disabled={loading || disabled} className="w-full">
      {loading ? "جارٍ الحفظ..." : label}
    </Button>
  );
}

function MediaField({ single = false }: { single?: boolean }) {
  const id = useId();
  return (
    <div>
      <Label htmlFor={id}>صور اختيارية</Label>
      <Input
        id={id}
        name="media"
        type="file"
        accept="image/jpeg,image/png,image/webp,image/avif"
        multiple={!single}
        className="mt-2"
      />
      <p className="mt-1 text-xs text-muted-foreground">
        JPG أو PNG أو WebP أو AVIF، بحد أقصى 5 ميغابايت للصورة
        {single ? "، وتُستخدم الصورة الأولى فقط" : "، حتى 4 صور"}.
      </p>
    </div>
  );
}

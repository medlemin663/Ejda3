import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { toast } from "sonner";
import {
  Handshake,
  Megaphone,
  PlusCircle,
  BadgeCheck,
  Clock3,
  Pause,
  Play,
  XCircle,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { formatDate, formatMRU } from "@/lib/format";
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

export const Route = createFileRoute("/_authenticated/brokerage")({
  ssr: false,
  component: BrokeragePage,
});

type Listing = {
  id: string;
  title: string;
  description: string;
  category: string;
  city: string;
  status: "open" | "paused" | "closed";
  created_at: string;
  is_mine: boolean;
};
type Agreement = {
  id: string;
  listing_id: string;
  owner_id: string;
  broker_id: string;
  proposed_by: string;
  pricing_model:
    "fixed_commission" | "percentage_commission" | "fixed_markup" | "percentage_markup";
  pricing_value: number;
  base_price_mru: number;
  customer_price_mru: number;
  owner_net_mru: number;
  broker_earning_mru: number;
  owner_approved_at: string | null;
  broker_approved_at: string | null;
  status: "pending" | "active" | "rejected" | "withdrawn" | "completed";
  created_at: string;
};
type PublicOffer = {
  id: string;
  agreement_id: string;
  listing_id: string;
  broker_id: string;
  owner_id: string;
  broker_display_name: string;
  title: string;
  description: string;
  category: string;
  city: string;
  display_price_mru: number;
  is_active: boolean;
  created_at: string;
};
type CustomerOffer = {
  id: string;
  broker_display_name: string;
  title: string;
  description: string;
  category: string;
  city: string;
  display_price_mru: number;
  created_at: string;
};
type Promotion = {
  id: string;
  public_offer_id: string;
  placement: "featured" | "homepage" | "category";
  duration_days: number;
  budget_mru: number;
  status: "pending_review" | "approved" | "active" | "rejected" | "expired";
  starts_at: string | null;
  ends_at: string | null;
  created_at: string;
};

const db = supabase as unknown as SupabaseClient;
const pricingLabels: Record<Agreement["pricing_model"], string> = {
  fixed_commission: "عمولة بمبلغ ثابت",
  percentage_commission: "عمولة بنسبة مئوية",
  fixed_markup: "زيادة ثابتة على السعر",
  percentage_markup: "زيادة بنسبة مئوية على السعر",
};
const promotionLabels: Record<Promotion["status"], string> = {
  pending_review: "بانتظار مراجعة المنصة",
  approved: "تمت الموافقة – بانتظار التفعيل",
  active: "الترويج نشط",
  rejected: "مرفوض",
  expired: "منتهي",
};

function BrokeragePage() {
  const queryClient = useQueryClient();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("عقارات");
  const [city, setCity] = useState("");
  const [basePrice, setBasePrice] = useState("");
  const [proposalModel, setProposalModel] =
    useState<Agreement["pricing_model"]>("percentage_commission");
  const [proposalValue, setProposalValue] = useState("5");
  const [counterBrokerId, setCounterBrokerId] = useState("");
  const [counterAgreementId, setCounterAgreementId] = useState("");
  const [promotionOfferId, setPromotionOfferId] = useState("");
  const [promotionPlacement, setPromotionPlacement] = useState<
    "featured" | "homepage" | "category"
  >("featured");
  const [promotionDays, setPromotionDays] = useState("7");
  const [promotionBudget, setPromotionBudget] = useState("0");

  const query = useQuery({
    queryKey: ["brokerage"],
    queryFn: async () => {
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError || !authData.user) throw new Error("يجب تسجيل الدخول لاستخدام الوساطة");
      const userId = authData.user.id;
      const [
        listingResult,
        agreementResult,
        offerResult,
        customerOfferResult,
        promotionResult,
      ] = await Promise.all([
        db.rpc("get_brokerage_listings_for_user"),
        db
          .from("brokerage_agreements")
          .select("*")
          .or(`owner_id.eq.${userId},broker_id.eq.${userId}`)
          .order("created_at", { ascending: false })
          .limit(100),
        db.rpc("get_my_brokerage_management_offers"),
        db.rpc("get_active_brokerage_public_offers"),
        db
          .from("brokerage_promotions")
          .select(
            "id,public_offer_id,placement,duration_days,budget_mru,status,starts_at,ends_at,created_at",
          )
          .order("created_at", { ascending: false })
          .limit(50),
      ]);
      const failure =
        listingResult.error ||
        agreementResult.error ||
        offerResult.error ||
        customerOfferResult.error ||
        promotionResult.error;
      if (failure) throw failure;
      return {
        userId,
        listings: (listingResult.data ?? []) as Listing[],
        agreements: (agreementResult.data ?? []) as Agreement[],
        offers: (offerResult.data ?? []) as PublicOffer[],
        customerOffers: (customerOfferResult.data ?? []) as CustomerOffer[],
        promotions: (promotionResult.data ?? []) as Promotion[],
      };
    },
  });

  function refresh() {
    return queryClient.invalidateQueries({ queryKey: ["brokerage"] });
  }
  const createListing = useMutation({
    mutationFn: async () => {
      const userId = query.data?.userId;
      const price = Number(basePrice);
      if (!userId || !Number.isFinite(price) || price <= 0 || price > 100000000000) {
        throw new Error("أدخل السعر الأصلي الصحيح");
      }
      const { error } = await db.from("brokerage_listings").insert({
        owner_id: userId,
        title: title.trim(),
        description: description.trim(),
        category,
        city: city.trim(),
        base_price_mru: price,
        status: "open",
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success("تم نشر العرض في قائمة الوساطة");
      setTitle("");
      setDescription("");
      setCity("");
      setBasePrice("");
      await refresh();
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "تعذر نشر العرض"),
  });
  const submitProposal = useMutation({
    mutationFn: async (listingId: string) => {
      const value = Number(proposalValue);
      if (!Number.isFinite(value) || value <= 0) throw new Error("أدخل نسبة أو مبلغاً صحيحاً");
      const { data, error } = await db.rpc("submit_brokerage_proposal", {
        p_listing_id: listingId,
        p_pricing_model: proposalModel,
        p_pricing_value: value,
        p_broker_id: counterBrokerId.trim() || null,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: async () => {
      toast.success("تم إرسال المقترح للطرف الآخر");
      setCounterBrokerId("");
      await refresh();
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "تعذر إرسال المقترح"),
  });
  const respond = useMutation({
    mutationFn: async ({ id, accept }: { id: string; accept: boolean }) => {
      const { error } = await db.rpc("respond_brokerage_proposal", {
        p_agreement_id: id,
        p_accept: accept,
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success("تم تسجيل قرارك");
      await refresh();
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "تعذر تسجيل القرار"),
  });
  const toggleOffer = useMutation({
    mutationFn: async ({ id, active }: { id: string; active: boolean }) => {
      const { error } = await db.rpc("set_brokerage_offer_active", {
        p_public_offer_id: id,
        p_is_active: active,
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success("تم تحديث حالة العرض");
      await refresh();
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "تعذر تحديث العرض"),
  });
  const requestPromotion = useMutation({
    mutationFn: async () => {
      const days = Number(promotionDays);
      const budget = Number(promotionBudget);
      if (
        !promotionOfferId ||
        !Number.isInteger(days) ||
        days < 1 ||
        days > 30 ||
        !Number.isFinite(budget) ||
        budget < 0
      ) {
        throw new Error("تحقق من العرض والمدة والميزانية");
      }
      const { error } = await db.rpc("request_brokerage_promotion", {
        p_public_offer_id: promotionOfferId,
        p_placement: promotionPlacement,
        p_duration_days: days,
        p_budget_mru: budget,
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success("أُرسل طلب الترويج للمراجعة");
      await refresh();
    },
    onError: (error) =>
      toast.error(error instanceof Error ? error.message : "تعذر إرسال طلب الترويج"),
  });

  if (query.isLoading)
    return <div className="section-shell py-12 text-muted-foreground">جارٍ تحميل الوساطة...</div>;
  if (query.isError || !query.data)
    return (
      <div className="section-shell py-12">
        <h1 className="text-2xl font-extrabold">تعذر تحميل الوساطة</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {query.error instanceof Error ? query.error.message : "تحقق من الاتصال ثم أعد المحاولة."}
        </p>
        <Button className="mt-4" onClick={() => query.refetch()}>
          إعادة المحاولة
        </Button>
      </div>
    );

  const { userId, listings, agreements, offers, customerOffers, promotions } = query.data;
  const openListings = listings.filter((item) => item.status === "open" && !item.is_mine);
  const myOffers = offers.filter((item) => item.broker_id === userId || item.owner_id === userId);
  const offerTitle = (id: string) =>
    [...offers, ...customerOffers].find((item) => item.id === id)?.title ?? "عرض وساطة";

  function handleListingSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (title.trim().length < 3 || city.trim().length < 2) {
      toast.error("أدخل عنواناً ومدينة صحيحين");
      return;
    }
    createListing.mutate();
  }

  return (
    <div className="section-shell py-8 md:py-10">
      <div className="flex flex-wrap items-center gap-3">
        <div className="grid size-12 place-items-center rounded-2xl bg-primary text-primary-foreground">
          <Handshake />
        </div>
        <div>
          <p className="text-sm font-bold text-primary">TIMINIT BROKERAGE</p>
          <h1 className="text-3xl font-extrabold">الوساطة والصمصرة</h1>
        </div>
      </div>
      <p className="mt-3 max-w-3xl text-sm leading-7 text-muted-foreground">
        يحدد صاحب العرض السعر الأصلي، ويقترح الوسيط عمولته أو زيادته. لا يرى الزبون السعر الأصلي أو
        تفاصيل الاتفاق؛ بل يرى السعر النهائي المتفق عليه فقط.
      </p>

      <section className="mt-8 grid gap-6 lg:grid-cols-[1fr_1.2fr]">
        <form onSubmit={handleListingSubmit} className="surface-card space-y-4 rounded-3xl p-6">
          <div className="flex items-center gap-2">
            <PlusCircle className="text-primary" />
            <h2 className="text-xl font-extrabold">أضف عرضاً للوساطة</h2>
          </div>
          <div>
            <Label htmlFor="broker-title">عنوان العرض</Label>
            <Input
              id="broker-title"
              required
              minLength={3}
              maxLength={160}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-2"
              placeholder="مثال: منزل للبيع أو معدة للإيجار"
            />
          </div>
          <div>
            <Label>التصنيف</Label>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger className="mt-2">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {[
                  "عقارات",
                  "سيارات ومركبات",
                  "معدات وآلات",
                  "مواشٍ ومنتجات زراعية",
                  "خدمات",
                  "أخرى",
                ].map((item) => (
                  <SelectItem key={item} value={item}>
                    {item}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label htmlFor="broker-city">المدينة</Label>
            <Input
              id="broker-city"
              required
              minLength={2}
              maxLength={80}
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="mt-2"
            />
          </div>
          <div>
            <Label htmlFor="broker-price">السعر الأصلي السري (MRU)</Label>
            <Input
              id="broker-price"
              dir="ltr"
              type="number"
              min="1"
              step="0.01"
              required
              value={basePrice}
              onChange={(e) => setBasePrice(e.target.value)}
              className="mt-2 text-left"
            />
            <p className="mt-1 text-xs text-muted-foreground">
              لا يظهر هذا السعر في واجهة الزبائن. يُكشف فقط لصاحب العرض، وتُحسب عليه شروط الوساطة.
            </p>
          </div>
          <div>
            <Label htmlFor="broker-description">التفاصيل</Label>
            <Textarea
              id="broker-description"
              maxLength={5000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-2"
            />
          </div>
          <Button className="w-full" disabled={createListing.isPending}>
            {createListing.isPending ? "جارٍ النشر..." : "نشر العرض للوسطاء"}
          </Button>
        </form>

        <div className="surface-card rounded-3xl p-6">
          <h2 className="text-xl font-extrabold">العروض المتاحة للوساطة</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            قدّم عرضك كنسبة أو مبلغ، أو اقترح زيادة على السعر الأصلي.
          </p>
          <div className="mt-4 space-y-3">
            {openListings.length === 0 ? (
              <p className="rounded-xl bg-muted p-4 text-sm text-muted-foreground">
                لا توجد عروض مفتوحة حالياً.
              </p>
            ) : (
              openListings.map((item) => (
                <article key={item.id} className="rounded-2xl border p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-extrabold">{item.title}</h3>
                    <span className="rounded-full bg-secondary px-3 py-1 text-xs font-bold">
                      {item.category}
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-muted-foreground">
                    {item.city} · {item.description || "لا يوجد وصف إضافي"}
                  </p>
                  <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
                    <div>
                      <Label>نوع الاتفاق</Label>
                      <Select
                        value={proposalModel}
                        onValueChange={(v) => setProposalModel(v as Agreement["pricing_model"])}
                      >
                        <SelectTrigger className="mt-2">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="fixed_commission">عمولة بمبلغ ثابت</SelectItem>
                          <SelectItem value="percentage_commission">عمولة بنسبة مئوية</SelectItem>
                          <SelectItem value="fixed_markup">زيادة ثابتة</SelectItem>
                          <SelectItem value="percentage_markup">زيادة بنسبة مئوية</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label>القيمة {proposalModel.includes("percentage") ? "(%)" : "(MRU)"}</Label>
                      <Input
                        type="number"
                        min="0.01"
                        step="0.01"
                        value={proposalValue}
                        onChange={(e) => setProposalValue(e.target.value)}
                        className="mt-2"
                        dir="ltr"
                      />
                    </div>
                    <Button
                      className="self-end"
                      disabled={submitProposal.isPending}
                      onClick={() => submitProposal.mutate(item.id)}
                    >
                      إرسال مقترح
                    </Button>
                  </div>
                </article>
              ))
            )}
          </div>
        </div>
      </section>

      <section className="mt-8">
        <h2 className="text-xl font-extrabold">اتفاقات الوساطة</h2>
        <div className="mt-4 space-y-3">
          {agreements.length === 0 ? (
            <p className="surface-card rounded-2xl p-5 text-sm text-muted-foreground">
              لا توجد اتفاقات بعد.
            </p>
          ) : (
            agreements.map((item) => {
              const listing = listings.find((row) => row.id === item.listing_id);
              const waitingForMe =
                item.status === "pending" &&
                ((item.owner_id === userId && !item.owner_approved_at) ||
                  (item.broker_id === userId && !item.broker_approved_at));
              return (
                <article key={item.id} className="surface-card rounded-2xl p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="font-extrabold">{listing?.title ?? "عرض وساطة"}</h3>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {pricingLabels[item.pricing_model]} · {item.pricing_value}
                        {item.pricing_model.includes("percentage") ? "%" : " MRU"}
                      </p>
                    </div>
                    <span className="rounded-full bg-secondary px-3 py-1 text-xs font-bold">
                      {item.status === "pending"
                        ? "بانتظار موافقة الطرفين"
                        : item.status === "active"
                          ? "اتفاق نشط"
                          : item.status === "rejected"
                            ? "مرفوض"
                            : item.status}
                    </span>
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    <Amount label="السعر الأصلي (سري)" value={item.base_price_mru} />
                    <Amount label="سعر الزبون" value={item.customer_price_mru} />
                    <Amount label="صافي المالك" value={item.owner_net_mru} />
                    <Amount label="استحقاق الوسيط" value={item.broker_earning_mru} />
                  </div>
                  <p className="mt-3 text-xs text-muted-foreground">
                    تاريخ المقترح: {formatDate(item.created_at)} · لا يصبح العرض منشوراً إلا بعد
                    موافقة الطرفين.
                  </p>
                  {waitingForMe && (
                    <div className="mt-4 flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        disabled={respond.isPending}
                        onClick={() => respond.mutate({ id: item.id, accept: true })}
                      >
                        <BadgeCheck className="size-4" /> موافقة على الاتفاق
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={respond.isPending}
                        onClick={() => respond.mutate({ id: item.id, accept: false })}
                      >
                        <XCircle className="size-4" /> رفض
                      </Button>
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
        {agreements.some((item) => item.owner_id === userId && item.status === "pending") && (
          <div className="surface-card mt-4 rounded-2xl p-5">
            <h3 className="font-extrabold">تقديم عرض مقابل للوسيط</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              أدخل معرف الوسيط من الاتفاق، ثم حدد العمولة أو الزيادة التي تقترحها. لن يتغير الاتفاق
              السابق.
            </p>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              <div>
                <Label>المقترح الذي تريد الرد عليه</Label>
                <Select
                  value={counterAgreementId}
                  onValueChange={(id) => {
                    setCounterAgreementId(id);
                    const agreement = agreements.find((item) => item.id === id);
                    setCounterBrokerId(agreement?.broker_id ?? "");
                  }}
                >
                  <SelectTrigger className="mt-2">
                    <SelectValue placeholder="اختر المقترح" />
                  </SelectTrigger>
                  <SelectContent>
                    {agreements
                      .filter((item) => item.owner_id === userId && item.status === "pending")
                      .map((item) => (
                        <SelectItem key={item.id} value={item.id}>
                          {listings.find((row) => row.id === item.listing_id)?.title ?? "عرض"} ·{" "}
                          {item.broker_id.slice(0, 8)}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>نوع العرض المقابل</Label>
                <Select
                  value={proposalModel}
                  onValueChange={(v) => setProposalModel(v as Agreement["pricing_model"])}
                >
                  <SelectTrigger className="mt-2">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="fixed_commission">عمولة بمبلغ ثابت</SelectItem>
                    <SelectItem value="percentage_commission">عمولة بنسبة مئوية</SelectItem>
                    <SelectItem value="fixed_markup">زيادة ثابتة</SelectItem>
                    <SelectItem value="percentage_markup">زيادة بنسبة مئوية</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>
                  قيمة العرض المقابل {proposalModel.includes("percentage") ? "(%)" : "(MRU)"}
                </Label>
                <Input
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={proposalValue}
                  onChange={(e) => setProposalValue(e.target.value)}
                  className="mt-2"
                />
              </div>
              <Button
                className="self-end"
                disabled={!counterAgreementId || !counterBrokerId || submitProposal.isPending}
                onClick={() => {
                  const agreement = agreements.find((item) => item.id === counterAgreementId);
                  if (agreement) submitProposal.mutate(agreement.listing_id);
                }}
              >
                إرسال عرض مقابل
              </Button>
            </div>
          </div>
        )}
      </section>

      <section className="mt-8">
        <div className="flex items-center gap-2">
          <Megaphone className="text-primary" />
          <h2 className="text-xl font-extrabold">ترويج عروض الوساطة</h2>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          اطلب إبراز العرض في الصفحة الرئيسية أو قسمه أو قائمة العروض المميزة. التفعيل بعد مراجعة
          المنصة.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { label: "إجمالي الطلبات", value: promotions.length },
            {
              label: "بانتظار المراجعة",
              value: promotions.filter((item) => item.status === "pending_review").length,
            },
            {
              label: "نشطة حالياً",
              value: promotions.filter(
                (item) =>
                  item.status === "active" &&
                  !!item.starts_at &&
                  !!item.ends_at &&
                  new Date(item.starts_at).getTime() <= Date.now() &&
                  new Date(item.ends_at).getTime() > Date.now(),
              ).length,
            },
            {
              label: "ميزانيات مقترحة",
              value: formatMRU(
                promotions.reduce((sum, item) => sum + Number(item.budget_mru ?? 0), 0),
              ),
            },
          ].map((metric) => (
            <article key={metric.label} className="surface-card rounded-2xl p-4">
              <p className="text-xs text-muted-foreground">{metric.label}</p>
              <p className="mt-2 text-xl font-extrabold">{metric.value}</p>
            </article>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          هذه مؤشرات لطلبات الترويج والميزانيات المقترحة فقط؛ ليست إنفاقاً محصّلاً أو مشاهدات أو نقرات.
        </p>
        <div className="surface-card mt-4 rounded-3xl p-5">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <Label>العرض المنشور</Label>
              <Select value={promotionOfferId} onValueChange={setPromotionOfferId}>
                <SelectTrigger className="mt-2">
                  <SelectValue placeholder="اختر العرض" />
                </SelectTrigger>
                <SelectContent>
                  {myOffers.map((offer) => (
                    <SelectItem key={offer.id} value={offer.id}>
                      {offer.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>مكان الترويج</Label>
              <Select
                value={promotionPlacement}
                onValueChange={(v) => setPromotionPlacement(v as typeof promotionPlacement)}
              >
                <SelectTrigger className="mt-2">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="featured">العروض المميزة</SelectItem>
                  <SelectItem value="homepage">الصفحة الرئيسية</SelectItem>
                  <SelectItem value="category">صفحة التصنيف</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>المدة (أيام)</Label>
              <Input
                type="number"
                min="1"
                max="30"
                value={promotionDays}
                onChange={(e) => setPromotionDays(e.target.value)}
                className="mt-2"
              />
            </div>
            <div>
              <Label>ميزانية مقترحة (MRU)</Label>
              <Input
                type="number"
                min="0"
                step="0.01"
                value={promotionBudget}
                onChange={(e) => setPromotionBudget(e.target.value)}
                className="mt-2"
              />
            </div>
          </div>
          <Button
            className="mt-4"
            disabled={requestPromotion.isPending || !promotionOfferId}
            onClick={() => requestPromotion.mutate()}
          >
            {requestPromotion.isPending ? "جارٍ الإرسال..." : "طلب ترويج العرض"}
          </Button>
        </div>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {promotions.map((item) => (
            <article key={item.id} className="surface-card rounded-2xl p-4">
              <div className="flex items-center justify-between gap-2">
                <b>{offerTitle(item.public_offer_id)}</b>
                <span className="rounded-full bg-secondary px-2 py-1 text-xs font-bold">
                  {promotionLabels[item.status]}
                </span>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                {item.placement} · {item.duration_days} أيام · ميزانية مقترحة{" "}
                {formatMRU(item.budget_mru)}
              </p>
              {item.starts_at && (
                <p className="mt-1 text-xs text-muted-foreground">
                  من {formatDate(item.starts_at)} إلى{" "}
                  {item.ends_at ? formatDate(item.ends_at) : "—"}
                </p>
              )}
            </article>
          ))}
        </div>
      </section>

      <section className="mt-8">
        <div className="flex items-center gap-2">
          <Megaphone className="text-primary" />
          <h2 className="text-xl font-extrabold">العروض المروّجة</h2>
        </div>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {promotions
            .filter(
              (item) =>
                item.status === "active" &&
                item.starts_at &&
                item.ends_at &&
                new Date(item.starts_at).getTime() <= Date.now() &&
                new Date(item.ends_at).getTime() > Date.now(),
            )
            .map((item) => (
              <article
                key={item.id}
                className="rounded-2xl border-2 border-primary/30 bg-primary/5 p-4"
              >
                <div className="flex items-center gap-2 text-primary">
                  <Megaphone className="size-4" />
                  <span className="text-xs font-extrabold">عرض مروّج</span>
                </div>
                <h3 className="mt-2 font-extrabold">{offerTitle(item.public_offer_id)}</h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  {item.placement} · ينتهي {item.ends_at ? formatDate(item.ends_at) : "—"}
                </p>
              </article>
            ))}
          {promotions.filter(
            (item) =>
              item.status === "active" &&
              item.starts_at &&
              item.ends_at &&
              new Date(item.starts_at).getTime() <= Date.now() &&
              new Date(item.ends_at).getTime() > Date.now(),
          ).length === 0 && (
            <p className="surface-card rounded-2xl p-5 text-sm text-muted-foreground">
              لا توجد عروض مروّجة نشطة حالياً.
            </p>
          )}
        </div>
      </section>

      <section className="mt-8">
        <h2 className="text-xl font-extrabold">عروض الوسطاء الظاهرة للزبائن</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {customerOffers.map((item) => (
              <article key={item.id} className="surface-card rounded-2xl p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-secondary px-2 py-1 text-xs font-bold">
                    {item.category}
                  </span>
                  <span className="text-xs text-muted-foreground">{item.city}</span>
                </div>
                <h3 className="mt-3 text-lg font-extrabold">{item.title}</h3>
                <p className="mt-2 line-clamp-3 text-sm text-muted-foreground">
                  {item.description}
                </p>
                <p className="mt-4 text-xl font-extrabold text-primary">
                  {formatMRU(item.display_price_mru)}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  بواسطة {item.broker_display_name}
                </p>
                {(item.broker_id === userId || item.owner_id === userId) && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="mt-3"
                    disabled={toggleOffer.isPending}
                    onClick={() => toggleOffer.mutate({ id: item.id, active: !item.is_active })}
                  >
                    {item.is_active ? <Pause className="size-4" /> : <Play className="size-4" />}
                    {item.is_active ? "إيقاف العرض" : "إعادة نشر العرض"}
                  </Button>
                )}
              </article>
            ))}
          {customerOffers.length === 0 && (
            <p className="surface-card rounded-2xl p-5 text-sm text-muted-foreground">
              لا توجد عروض وساطة منشورة بعد.
            </p>
          )}
        </div>
      </section>

      <div className="mt-8 rounded-2xl bg-accent p-5 text-sm leading-7 text-accent-foreground">
        <Clock3 className="mb-2 size-5" />
        السعر الأصلي والعمولة وصافي المالك تبقى بيانات خاصة بين الطرفين. الزبون يرى السعر النهائي
        فقط. طلبات الترويج لا تُخصم من المحفظة ولا تصبح نشطة قبل اعتماد المنصة.
      </div>
    </div>
  );
}

function Amount({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl bg-muted p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 font-extrabold">{formatMRU(value)}</p>
    </div>
  );
}

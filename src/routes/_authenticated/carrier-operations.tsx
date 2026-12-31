import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  Building2,
  ClipboardList,
  Package,
  Plus,
  Power,
  RefreshCw,
  Truck,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatMRU } from "@/lib/format";
import {
  getAllowedShipmentStatusTransitions,
  shipmentStatusLabels,
  type ShipmentStatus,
} from "@/lib/transport-shipping";
import { callShipmentRpc } from "@/lib/shipment-rpc";

export const Route = createFileRoute("/_authenticated/carrier-operations")({
  component: CarrierOperationsPage,
});

type BusinessRow = {
  id: string;
  name: string;
  city: string;
};
type CarrierCompany = {
  id: string;
  business_id: string;
  is_active: boolean;
  businessName: string;
  city: string;
};
type RateCard = {
  id: string;
  carrier_company_id: string;
  origin: string;
  destination: string;
  package_type: "envelope" | "parcel" | "goods";
  base_fee_mru: number | string;
  per_kg_mru: number | string;
  minimum_fee_mru: number | string;
  maximum_weight_kg: number | string;
  volumetric_divisor_cm3_per_kg: number | string | null;
  is_active: boolean;
  valid_until: string | null;
  created_at: string;
};
type Shipment = {
  id: string;
  tracking_code: string;
  status: ShipmentStatus;
  origin: string;
  destination: string;
  package_type: string;
  actual_weight_kg: number | string;
  estimated_fee_mru: number | string | null;
  service_level: string;
  created_at: string;
  updated_at: string;
};
type CompanyWorkspace = CarrierCompany & {
  rates: RateCard[];
  shipments: Shipment[];
};
type Workspace = {
  companies: CompanyWorkspace[];
  schemaReady: boolean;
};
type LooseResult = {
  data: unknown;
  error: { message: string } | null;
};
type LooseQuery = PromiseLike<LooseResult> & {
  select(columns?: string): LooseQuery;
  eq(column: string, value: string | number | boolean): LooseQuery;
  order(column: string, options?: { ascending?: boolean }): LooseQuery;
  insert(values: Record<string, unknown>): LooseQuery;
  update(values: Record<string, unknown>): LooseQuery;
};
const looseDb = supabase as unknown as {
  from: (table: string) => LooseQuery;
};

function rows<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}
function isMissingShippingSchema(message: string): boolean {
  return /shipment_rate_cards|shipment_requests|schema cache|does not exist|could not find the table/i.test(
    message,
  );
}
function formNumber(value: FormDataEntryValue | null): number {
  return Number(String(value ?? "").trim());
}
function dateLabel(value: string): string {
  return new Date(value).toLocaleString("ar-MR", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}
function money(value: number | string | null): string {
  return value === null ? "بانتظار التسعير" : formatMRU(Number(value));
}

async function loadCarrierWorkspace(): Promise<Workspace> {
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError) throw authError;
  if (!auth.user) throw new Error("يجب تسجيل الدخول");

  const { data: businesses, error: businessError } = await supabase
    .from("businesses")
    .select("id,name,city")
    .eq("owner_id", auth.user.id)
    .eq("business_type", "transport");
  if (businessError) throw businessError;

  const companies: CarrierCompany[] = [];
  for (const business of (businesses ?? []) as BusinessRow[]) {
    const { data, error } = await supabase
      .from("transport_companies")
      .select("id,business_id,is_active")
      .eq("business_id", business.id)
      .maybeSingle();
    if (error) throw error;
    if (data) {
      companies.push({
        ...(data as { id: string; business_id: string; is_active: boolean }),
        businessName: business.name,
        city: business.city,
      });
    }
  }
  if (!companies.length) return { companies: [], schemaReady: true };

  const workspaces: CompanyWorkspace[] = [];
  for (const company of companies) {
    const [rateResult, shipmentResult] = await Promise.all([
      looseDb
        .from("shipment_rate_cards")
        .select(
          "id,carrier_company_id,origin,destination,package_type,base_fee_mru,per_kg_mru,minimum_fee_mru,maximum_weight_kg,volumetric_divisor_cm3_per_kg,is_active,valid_until,created_at",
        )
        .eq("carrier_company_id", company.id)
        .order("created_at", { ascending: false }),
      looseDb
        .from("shipment_requests")
        .select(
          "id,tracking_code,status,origin,destination,package_type,actual_weight_kg,estimated_fee_mru,service_level,created_at,updated_at",
        )
        .eq("carrier_company_id", company.id)
        .order("created_at", { ascending: false }),
    ]);
    const missing = rateResult.error ?? shipmentResult.error;
    if (missing && isMissingShippingSchema(missing.message)) {
      return { companies: [], schemaReady: false };
    }
    if (rateResult.error) throw rateResult.error;
    if (shipmentResult.error) throw shipmentResult.error;
    workspaces.push({
      ...company,
      rates: rows<RateCard>(rateResult.data),
      shipments: rows<Shipment>(shipmentResult.data),
    });
  }
  return { companies: workspaces, schemaReady: true };
}

// prettier-ignore
function CarrierOperationsPage() {
  const queryClient = useQueryClient();
  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ["carrier-operations"], queryFn: loadCarrierWorkspace, staleTime: 15_000,
  });
  const [companyId, setCompanyId] = useState("");
  const [savingRate, setSavingRate] = useState(false);
  const [editingRate, setEditingRate] = useState<RateCard | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [proofCodes, setProofCodes] = useState<Record<string, string>>({});
  const company = data?.companies.find((item) => item.id === companyId) ?? data?.companies[0] ?? null;

  async function saveRate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!company || savingRate) return;
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const origin = String(form.get("origin") ?? "").trim();
    const destination = String(form.get("destination") ?? "").trim();
    const packageType = String(form.get("package_type") ?? "");
    const baseFee = formNumber(form.get("base_fee_mru"));
    const perKg = formNumber(form.get("per_kg_mru"));
    const minimumFee = formNumber(form.get("minimum_fee_mru"));
    const maximumWeight = formNumber(form.get("maximum_weight_kg"));
    const divisorRaw = String(form.get("volumetric_divisor_cm3_per_kg") ?? "").trim();
    const divisor = divisorRaw ? Number(divisorRaw) : null;
    const untilRaw = String(form.get("valid_until") ?? "").trim();
    const until = untilRaw ? new Date(untilRaw) : null;
    if (origin.length < 2 || destination.length < 2 || origin.toLocaleLowerCase() === destination.toLocaleLowerCase()) {
      toast.error("تحقق من مدينتي الإرسال والاستلام"); return;
    }
    if (!["envelope", "parcel", "goods"].includes(packageType)) { toast.error("اختر نوع شحنة صحيحاً"); return; }
    if (![baseFee, perKg, minimumFee].every((v) => Number.isFinite(v) && v >= 0) ||
      !Number.isFinite(maximumWeight) || maximumWeight <= 0 ||
      (divisor !== null && (!Number.isFinite(divisor) || divisor <= 0))) {
      toast.error("تحقق من قيم التعرفة والوزن ومعامل الحجم"); return;
    }
    if (until && !Number.isFinite(until.getTime())) { toast.error("تاريخ انتهاء التعرفة غير صالح"); return; }
    setSavingRate(true);
    try {
      const payload: Record<string, unknown> = {
        origin, destination, package_type: packageType, base_fee_mru: baseFee, per_kg_mru: perKg,
        minimum_fee_mru: minimumFee, maximum_weight_kg: maximumWeight,
        volumetric_divisor_cm3_per_kg: divisor, valid_until: until?.toISOString() ?? null,
        updated_at: new Date().toISOString(),
      };
      const request = editingRate
        ? looseDb.from("shipment_rate_cards").update(payload).eq("id", editingRate.id).eq("carrier_company_id", company.id)
        : looseDb.from("shipment_rate_cards").insert({ ...payload, carrier_company_id: company.id, is_active: false });
      const { error: saveError } = await request;
      if (saveError) throw saveError;
      toast.success(editingRate ? "تم تحديث التعرفة؛ بقيت حالتها كما كانت" : "تم حفظ التعرفة غير مفعّلة. فعّلها بعد مراجعة السعر");
      setEditingRate(null); formElement.reset();
      await queryClient.invalidateQueries({ queryKey: ["carrier-operations"] });
    } catch (caught) {
      console.error("[TIMINIT carrier rate save]", caught);
      toast.error("تعذر حفظ التعرفة. تحقق من صلاحيات الشركة والبيانات.");
    } finally { setSavingRate(false); }
  }

  async function toggleRate(rate: RateCard) {
    if (!company || busyId) return;
    if (!rate.is_active && rate.valid_until && new Date(rate.valid_until).getTime() <= Date.now()) {
      toast.error("انتهت صلاحية هذه التعرفة؛ عدّل تاريخها قبل التفعيل"); return;
    }
    const next = !rate.is_active;
    setBusyId(rate.id);
    try {
      const { error: updateError } = await looseDb.from("shipment_rate_cards")
        .update({ is_active: next, updated_at: new Date().toISOString() })
        .eq("id", rate.id).eq("carrier_company_id", company.id);
      if (updateError) throw updateError;
      toast.success(next ? "تم تفعيل التعرفة" : "تم إيقاف التعرفة");
      await queryClient.invalidateQueries({ queryKey: ["carrier-operations"] });
    } catch (caught) {
      console.error("[TIMINIT carrier rate status]", caught);
      toast.error("تعذر تغيير حالة التعرفة؛ تحقق من صلاحية المالك");
    } finally { setBusyId(null); }
  }

  async function verifyDelivery(shipment: Shipment) {
    const code = (proofCodes[shipment.id] ?? "").trim();
    if (!/^[0-9a-fA-F]{32}$/.test(code) || busyId) {
      toast.error("أدخل رمز التسليم الكامل المكوّن من 32 خانة");
      return;
    }
    setBusyId(shipment.id);
    try {
      const { data, error } = await callShipmentRpc("verify_shipment_delivery_code", {
        p_shipment_id: shipment.id,
        p_code: code,
      });
      if (error) throw error;
      if (data !== true) {
        toast.error("الرمز غير صحيح أو منتهي أو سبق استخدامه؛ راجع العميل قبل المحاولة مجدداً.");
        return;
      }
      toast.success("تم التحقق من الرمز وتسجيل التسليم");
      setProofCodes((current) => ({ ...current, [shipment.id]: "" }));
      await queryClient.invalidateQueries({ queryKey: ["carrier-operations"] });
    } catch (caught) {
      console.error("[TIMINIT delivery proof verification]", caught);
      toast.error("تعذر التحقق من رمز التسليم أو لا تملك صلاحية هذه الشحنة.");
    } finally {
      setBusyId(null);
    }
  }

  async function transitionShipment(shipment: Shipment, next: ShipmentStatus) {
    if (busyId) return;
    setBusyId(shipment.id);
    try {
      const { error: transitionError } = await callShipmentRpc("transition_shipment", {
        p_shipment_id: shipment.id, p_status: next, p_note: "تحديث الحالة من لوحة تشغيل شركة النقل",
      });
      if (transitionError) throw transitionError;
      toast.success("تم تحديث حالة الشحنة");
      await queryClient.invalidateQueries({ queryKey: ["carrier-operations"] });
    } catch (caught) {
      console.error("[TIMINIT shipment transition]", caught);
      toast.error("رفضت قاعدة البيانات التغيير أو تعذر الاتصال. حدّث القائمة قبل إعادة المحاولة.");
      await queryClient.invalidateQueries({ queryKey: ["carrier-operations"] });
    } finally { setBusyId(null); }
  }

  return (
    <>
      <PageHeader eyebrow="TIMINIT CARRIER OPERATIONS" title="تشغيل شركة النقل"
        description="إدارة تعرفة الشحن ومتابعة الشحنات المسندة إلى شركتك. الصلاحيات النهائية تُفرض في قاعدة البيانات." icon={Truck} />
      <div className="section-shell space-y-7 py-8">
        {isLoading ? (
          <div className="surface-card rounded-2xl p-6 text-sm text-muted-foreground">جارٍ تحميل بيانات شركات النقل...</div>
        ) : error ? (
          <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-5 text-sm">
            تعذر تحميل لوحة الناقل. تحقق من الاتصال وصلاحيات مالك الشركة.
            <Button variant="outline" size="sm" className="mt-3 block" onClick={() => void refetch()}>إعادة المحاولة</Button>
          </div>
        ) : !data?.schemaReady ? (
          <div className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-5">
            <div className="flex items-center gap-2 font-extrabold"><AlertCircle className="size-5 text-amber-600" />قاعدة الشحن لم تُفعّل بعد</div>
            <p className="mt-2 text-sm leading-7 text-muted-foreground">
              واجهة التشغيل جاهزة في هذا الفرع، لكن جداول الشحن ودوالها غير موجودة في قاعدة الإنتاج حالياً. لم تُنشأ أو تُعدّل أي بيانات. يجب اختبار migration في PostgreSQL معزول أولاً.
            </p>
          </div>
        ) : !data?.companies.length ? (
          <EmptyState icon={Building2} title="لا توجد شركة نقل مملوكة لهذا الحساب"
            description="تظهر هذه اللوحة لمالك نشاط مصنف كشركة نقل فقط. صلاحيات الموظفين والسائقين لم تُفتح في هذه المرحلة." action={false} />
        ) : company ? (
          <>
            <div className="surface-card flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-center sm:justify-between">
              <div><p className="text-xs font-bold text-primary">مساحة الشركة</p><h2 className="mt-1 text-lg font-extrabold">{company.businessName}</h2>
                <p className="mt-1 text-xs text-muted-foreground">{company.city || "لم تُحدد المدينة"} · {company.is_active ? "نشطة" : "موقوفة"}</p></div>
              {data.companies.length > 1 && <div className="min-w-52"><Label htmlFor="carrier-company">اختر الشركة</Label>
                <select id="carrier-company" value={company.id} onChange={(event) => { setCompanyId(event.target.value); setEditingRate(null); }}
                  className="mt-2 h-10 w-full rounded-md border bg-background px-3 text-sm">
                  {data.companies.map((item) => <option key={item.id} value={item.id}>{item.businessName}</option>)}
                </select></div>}
              <Button variant="outline" size="sm" disabled={isFetching} onClick={() => void refetch()}><RefreshCw className="size-4" />تحديث</Button>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="surface-card rounded-2xl p-5"><p className="text-xs text-muted-foreground">التعرفات المنشورة</p><strong className="mt-2 block text-2xl">{company.rates.filter((rate) => rate.is_active).length}</strong></div>
              <div className="surface-card rounded-2xl p-5"><p className="text-xs text-muted-foreground">الشحنات المسندة</p><strong className="mt-2 block text-2xl">{company.shipments.length}</strong></div>
              <div className="surface-card rounded-2xl p-5"><p className="text-xs text-muted-foreground">تحتاج متابعة</p><strong className="mt-2 block text-2xl">{company.shipments.filter((item) => !["delivered", "cancelled", "returned"].includes(item.status)).length}</strong></div>
            </div>

            <section className="surface-card rounded-2xl p-5 sm:p-6">
              <div className="mb-5 flex items-center gap-2"><Plus className="size-5 text-primary" />
                <div><h2 className="font-extrabold">{editingRate ? "تعديل تعرفة" : "إضافة تعرفة شحن"}</h2>
                  <p className="text-xs text-muted-foreground">التعرفة الجديدة تحفظ غير مفعّلة حتى تراجعها وتفعّلها بنفسك.</p></div></div>
              <form key={editingRate?.id ?? "new-rate"} onSubmit={saveRate} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div><Label htmlFor="rate-origin">مدينة الإرسال</Label><Input id="rate-origin" name="origin" required minLength={2} maxLength={100} defaultValue={editingRate?.origin ?? ""} className="mt-2" /></div>
                <div><Label htmlFor="rate-destination">مدينة الاستلام</Label><Input id="rate-destination" name="destination" required minLength={2} maxLength={100} defaultValue={editingRate?.destination ?? ""} className="mt-2" /></div>
                <div><Label htmlFor="rate-package">نوع الشحنة</Label><select id="rate-package" name="package_type" defaultValue={editingRate?.package_type ?? "parcel"} className="mt-2 h-10 w-full rounded-md border bg-background px-3 text-sm"><option value="envelope">ظرف</option><option value="parcel">طرد</option><option value="goods">بضاعة</option></select></div>
                <div><Label htmlFor="rate-base">الرسوم الأساسية MRU</Label><Input id="rate-base" name="base_fee_mru" type="number" min="0" step="0.01" required defaultValue={editingRate ? Number(editingRate.base_fee_mru) : 0} className="mt-2" /></div>
                <div><Label htmlFor="rate-per-kg">لكل كيلوغرام MRU</Label><Input id="rate-per-kg" name="per_kg_mru" type="number" min="0" step="0.01" required defaultValue={editingRate ? Number(editingRate.per_kg_mru) : 0} className="mt-2" /></div>
                <div><Label htmlFor="rate-minimum">الحد الأدنى MRU</Label><Input id="rate-minimum" name="minimum_fee_mru" type="number" min="0" step="0.01" required defaultValue={editingRate ? Number(editingRate.minimum_fee_mru) : 0} className="mt-2" /></div>
                <div><Label htmlFor="rate-max-weight">أقصى وزن بالكيلوغرام</Label><Input id="rate-max-weight" name="maximum_weight_kg" type="number" min="0.01" step="0.01" required defaultValue={editingRate ? Number(editingRate.maximum_weight_kg) : 30} className="mt-2" /></div>
                <div><Label htmlFor="rate-divisor">معامل الحجم (سم³/كغ)</Label><Input id="rate-divisor" name="volumetric_divisor_cm3_per_kg" type="number" min="0.01" step="0.01" defaultValue={editingRate?.volumetric_divisor_cm3_per_kg ? Number(editingRate.volumetric_divisor_cm3_per_kg) : ""} className="mt-2" /></div>
                <div className="sm:col-span-2"><Label htmlFor="rate-valid-until">صالحة حتى (اختياري)</Label><Input id="rate-valid-until" name="valid_until" type="datetime-local" defaultValue={editingRate?.valid_until ? new Date(editingRate.valid_until).toISOString().slice(0, 16) : ""} className="mt-2" /></div>
                <div className="flex flex-wrap items-end gap-2 sm:col-span-2 lg:col-span-4">
                  <Button type="submit" disabled={savingRate || !company.is_active}>{savingRate ? "جارٍ الحفظ..." : editingRate ? "حفظ التعديل" : "حفظ التعرفة"}</Button>
                  {editingRate && <Button type="button" variant="outline" onClick={() => setEditingRate(null)}>إلغاء التعديل</Button>}
                  {!company.is_active && <span className="text-xs text-destructive">الشركة موقوفة؛ لا يمكن تعديل التعرفات.</span>}
                </div>
              </form>
            </section>

            <section className="space-y-3"><div className="flex items-center gap-2"><ClipboardList className="size-5 text-primary" /><h2 className="text-lg font-extrabold">تعرفات الشركة</h2></div>
              {company.rates.length === 0 ? <EmptyState icon={Package} title="لا توجد تعرفات بعد" description="أضف تعرفة دقيقة للمسار ونوع الشحنة قبل استقبال الطلبات المسعّرة." action={false} /> :
                <div className="grid gap-3 lg:grid-cols-2">{company.rates.map((rate) => <article key={rate.id} className="surface-card rounded-2xl p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2"><div><h3 className="font-extrabold">{rate.origin} ← {rate.destination}</h3>
                    <p className="mt-1 text-xs text-muted-foreground">{rate.package_type === "envelope" ? "ظرف" : rate.package_type === "goods" ? "بضاعة" : "طرد"} · حتى {rate.maximum_weight_kg} كغ</p></div>
                    <span className={rate.is_active ? "rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary" : "rounded-full bg-muted px-3 py-1 text-xs font-bold text-muted-foreground"}>{rate.is_active ? "مفعّلة" : "متوقفة"}</span></div>
                  <p className="mt-3 text-sm">أساسي: {formatMRU(Number(rate.base_fee_mru))} · لكل كغ: {formatMRU(Number(rate.per_kg_mru))}</p>
                  <p className="mt-1 text-xs text-muted-foreground">حد أدنى: {formatMRU(Number(rate.minimum_fee_mru))}{rate.valid_until ? " · تنتهي " + dateLabel(rate.valid_until) : " · دون تاريخ انتهاء"}</p>
                  <div className="mt-4 flex flex-wrap gap-2"><Button size="sm" variant="outline" disabled={Boolean(busyId) || !company.is_active} onClick={() => setEditingRate(rate)}>تعديل</Button>
                    <Button size="sm" variant={rate.is_active ? "destructive" : "default"} disabled={Boolean(busyId) || !company.is_active} onClick={() => void toggleRate(rate)}><Power className="size-4" />{rate.is_active ? "إيقاف" : "تفعيل"}</Button></div>
                </article>)}</div>}
            </section>

            <section className="space-y-3"><div className="flex items-center gap-2"><Package className="size-5 text-primary" /><h2 className="text-lg font-extrabold">الشحنات المسندة للشركة</h2></div>
              <p className="text-xs leading-6 text-muted-foreground">تظهر هنا الطلبات التي طابقت تعرفة منشورة عند إنشائها. الطلبات التي لا تملك تعرفة مطابقة تبقى غير مسندة؛ صندوق عروض الأسعار وإسناد السائقين يحتاجان مرحلة صلاحيات مستقلة.</p>
              {company.shipments.length === 0 ? <EmptyState icon={Truck} title="لا توجد شحنات مسندة" description="ستظهر الطلبات هنا عندما يختار العميل مساراً ونوع شحنة تطابق تعرفة نشطة." action={false} /> :
                <div className="space-y-3">{company.shipments.map((shipment) => {
                  const nextStatuses = getAllowedShipmentStatusTransitions(shipment.status);
                  return <article key={shipment.id} className="surface-card rounded-2xl p-4 sm:p-5">
                    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start"><div>
                      <div className="flex flex-wrap items-center gap-2"><h3 className="font-extrabold">{shipment.origin} ← {shipment.destination}</h3>
                        <span className="rounded-full bg-secondary px-2.5 py-1 text-xs font-bold text-secondary-foreground">{shipmentStatusLabels[shipment.status]}</span></div>
                      <p className="mt-2 text-xs text-muted-foreground" dir="ltr">{shipment.tracking_code}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{shipment.package_type} · {shipment.actual_weight_kg} كغ · {shipment.service_level === "urgent" ? "مستعجلة" : "عادية"}</p>
                      <p className="mt-1 text-xs text-muted-foreground">تاريخ الطلب: {dateLabel(shipment.created_at)} · آخر تحديث: {dateLabel(shipment.updated_at)}</p>
                    </div><strong className="text-primary">{money(shipment.estimated_fee_mru)}</strong></div>
                    {nextStatuses.length > 0 && <div className="mt-4 flex flex-wrap gap-2">{nextStatuses.map((next) =>
                      <Button key={next} size="sm" variant="outline" disabled={Boolean(busyId)} onClick={() => void transitionShipment(shipment, next)}>
                        {busyId === shipment.id ? "جارٍ التحديث..." : "تحديث إلى: " + shipmentStatusLabels[next]}
                      </Button>)}</div>}
                    {["at_destination", "out_for_delivery"].includes(shipment.status) && (
                      <div className="mt-4 grid gap-2 rounded-xl border border-primary/20 bg-primary/5 p-3 sm:grid-cols-[minmax(0,1fr)_auto]">
                        <div>
                          <Label htmlFor={`delivery-proof-${shipment.id}`}>رمز التسليم الذي يقدمه المستلم</Label>
                          <Input id={`delivery-proof-${shipment.id}`} value={proofCodes[shipment.id] ?? ""} onChange={(event) => setProofCodes((current) => ({ ...current, [shipment.id]: event.target.value.toUpperCase().slice(0, 32) }))} maxLength={32} autoComplete="off" className="mt-2 font-mono" dir="ltr" placeholder="32 خانة" />
                        </div>
                        <Button type="button" className="self-end" disabled={Boolean(busyId)} onClick={() => void verifyDelivery(shipment)}>
                          {busyId === shipment.id ? "جارٍ التحقق..." : "تأكيد التسليم بالرمز"}
                        </Button>
                      </div>
                    )}
                  </article>;
                })}</div>}
            </section>
          </>
        ) : null}
      </div>
    </>
  );
}

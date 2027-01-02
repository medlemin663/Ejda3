import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Package, Search, Truck } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  normalizePublicShipmentTrackingEvents,
  shipmentStatusLabels,
  type ShipmentPublicTrackingEvent,
  type ShipmentStatus,
} from "@/lib/transport-shipping";
import {
  callShipmentRpc,
  getShipmentTimeline,
  getShipmentTrackingCode,
  getShipmentIdByTrackingCode,
  type ShipmentTimelineEvent,
} from "@/lib/shipment-rpc";

const searchSchema = z.object({
  tracking: z.string().trim().max(40).optional().default(""),
});

type TrackingResult = {
  tracking_code: string;
  status: string;
  origin: string;
  destination: string;
  created_at: string;
  updated_at: string;
};

export const Route = createFileRoute("/shipping")({
  validateSearch: searchSchema,
  component: ShippingPage,
});

function ShippingPage() {
  const search = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const [submitting, setSubmitting] = useState(false);
  const [trackingLoading, setTrackingLoading] = useState(false);
  const [tracking, setTracking] = useState<TrackingResult | null>(null);
  const [timeline, setTimeline] = useState<ShipmentTimelineEvent[]>([]);
  const [publicTimeline, setPublicTimeline] = useState<ShipmentPublicTrackingEvent[]>([]);
  const [deliveryCode, setDeliveryCode] = useState<string | null>(null);
  const [issuingDeliveryCode, setIssuingDeliveryCode] = useState(false);

  async function loadPublicTimeline(trackingCode: string): Promise<ShipmentPublicTrackingEvent[]> {
    const { data, error } = await callShipmentRpc("get_shipment_tracking_timeline", {
      p_tracking_code: trackingCode,
    });
    if (error) throw error;
    const first = Array.isArray(data) ? data[0] : null;
    if (!first || typeof first !== "object") return [];
    return normalizePublicShipmentTrackingEvents((first as Record<string, unknown>)["events"]);
  }

  async function createRequest(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const text = (key: string) => String(form.get(key) ?? "").trim();
    const numeric = (key: string) => {
      const value = text(key);
      return value ? Number(value) : null;
    };
    const actualWeight = numeric("actual_weight_kg");
    const length = numeric("length_cm");
    const width = numeric("width_cm");
    const height = numeric("height_cm");
    if (actualWeight === null || !Number.isFinite(actualWeight) || actualWeight <= 0) {
      toast.error("أدخل وزناً صحيحاً أكبر من صفر");
      return;
    }
    if (
      [length, width, height].some((value) => value !== null) &&
      [length, width, height].some(
        (value) => value === null || !Number.isFinite(value) || value <= 0,
      )
    ) {
      toast.error("أدخل الأبعاد الثلاثة معاً أو اتركها جميعاً فارغة");
      return;
    }
    setSubmitting(true);
    try {
      const { data: auth, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (!auth.user) {
        navigate({ to: "/auth", search: { redirect: "/shipping" } });
        return;
      }
      const { data, error } = await callShipmentRpc("create_shipment_request", {
        p_origin: text("origin"),
        p_destination: text("destination"),
        p_package_type: text("package_type"),
        p_actual_weight_kg: actualWeight,
        p_length_cm: length,
        p_width_cm: width,
        p_height_cm: height,
        p_service_level: text("service_level"),
        p_sender_name: text("sender_name"),
        p_sender_phone: text("sender_phone"),
        p_recipient_name: text("recipient_name"),
        p_recipient_phone: text("recipient_phone"),
        p_origin_landmark: text("origin_landmark"),
        p_destination_landmark: text("destination_landmark"),
        p_contents_description: text("contents_description"),
        p_pickup_mode: text("pickup_mode"),
        p_delivery_mode: text("delivery_mode"),
      });
      if (error) {
        if (
          error.message.includes("Could not find the function") ||
          error.message.includes("schema cache")
        ) {
          toast.error("خدمة طلب الشحن لم تُفعّل في قاعدة البيانات بعد؛ لم يُنشأ أي طلب.");
        } else {
          toast.error("تعذر إنشاء طلب الشحن. راجع البيانات وحاول مجدداً.");
        }
        return;
      }
      toast.success("تم تسجيل طلب الشحن");
      formElement.reset();
      setTracking(null);
      setTimeline([]);
      setPublicTimeline([]);
      setDeliveryCode(null);
      navigate({ to: "/shipping", search: { tracking: "" } });
      if (typeof data === "string") {
        try {
          const trackingCode = await getShipmentTrackingCode(data);
          if (trackingCode) {
            const { data: trackingRows, error: trackingError } = await callShipmentRpc(
              "get_shipment_tracking",
              { p_tracking_code: trackingCode },
            );
            if (trackingError) throw trackingError;
            const first = Array.isArray(trackingRows) ? trackingRows[0] : null;
            if (first) {
              setTracking(first as unknown as TrackingResult);
              setTimeline(await getShipmentTimeline(trackingCode));
              try {
                setPublicTimeline(await loadPublicTimeline(trackingCode));
              } catch (publicTimelineError) {
                console.error("[TIMINIT public shipment timeline]", publicTimelineError);
                setPublicTimeline([]);
              }
              navigate({ to: "/shipping", search: { tracking: trackingCode } });
            }
          }
        } catch (trackingError) {
          console.error("[TIMINIT shipment tracking after create]", trackingError);
          toast.info("تم تسجيل الطلب، لكن تعذر جلب رقم التتبع الآن. احتفظ بمرجع الطلب من حسابك.");
        }
      }
    } catch (error) {
      console.error("[TIMINIT shipment request]", error);
      toast.error("تعذر الاتصال. لم نؤكد إنشاء الطلب؛ تحقق من سجل الشحن قبل إعادة المحاولة.");
    } finally {
      setSubmitting(false);
    }
  }

  async function lookupTracking(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = new FormData(event.currentTarget).get("tracking");
    const value = String(code ?? "")
      .trim()
      .toUpperCase();
    if (!value) {
      toast.error("أدخل رقم التتبع");
      return;
    }
    setTracking(null);
    setTimeline([]);
    setPublicTimeline([]);
    setDeliveryCode(null);
    setTrackingLoading(true);
    try {
      const { data, error } = await callShipmentRpc("get_shipment_tracking", {
        p_tracking_code: value,
      });
      if (error) throw error;
      const first = Array.isArray(data) ? data[0] : null;
      setTracking((first as unknown as TrackingResult | null) ?? null);
      if (!first) {
        setTimeline([]);
        setPublicTimeline([]);
        toast.error("لم نعثر على شحنة بهذا الرقم");
      } else {
        try {
          setTimeline(await getShipmentTimeline(value));
        } catch (timelineError) {
          console.error("[TIMINIT shipment timeline]", timelineError);
          setTimeline([]);
        }
        try {
          setPublicTimeline(await loadPublicTimeline(value));
        } catch (publicTimelineError) {
          // Keep the existing basic tracking and private participant timeline usable
          // while older environments have not yet applied the additive migration.
          console.error("[TIMINIT public shipment timeline]", publicTimelineError);
          setPublicTimeline([]);
        }
      }
      navigate({ to: "/shipping", search: { tracking: value } });
    } catch (error) {
      console.error("[TIMINIT shipment tracking]", error);
      toast.error("تعذر جلب حالة الشحنة حالياً");
    } finally {
      setTrackingLoading(false);
    }
  }

  async function issueDeliveryCode() {
    if (!tracking || issuingDeliveryCode || deliveryCode) return;
    setIssuingDeliveryCode(true);
    try {
      const shipmentId = await getShipmentIdByTrackingCode(tracking.tracking_code);
      if (!shipmentId) throw new Error("Shipment is not visible to this account");
      const { data, error } = await callShipmentRpc("issue_shipment_delivery_code", {
        p_shipment_id: shipmentId,
      });
      if (error) throw error;
      if (typeof data !== "string" || !/^[0-9a-f]{32}$/i.test(data)) {
        throw new Error("Delivery code response was invalid");
      }
      setDeliveryCode(data.toUpperCase());
      toast.success("أنشأنا رمز تسليم لمرة واحدة. شاركه مع المستلم فقط.");
    } catch (error) {
      console.error("[TIMINIT issue delivery code]", error);
      toast.error(
        "لا يمكن إصدار رمز التسليم الآن. تأكد أنك صاحب الشحنة وأنها وصلت لمرحلة التسليم.",
      );
    } finally {
      setIssuingDeliveryCode(false);
    }
  }

  const status = tracking?.status as ShipmentStatus | undefined;

  // prettier-ignore
  return (
    <>
      <PageHeader
        eyebrow="TIMINIT SHIPPING"
        title="إرسال الطرود بين المدن"
        description="أدخل بيانات الشحنة والعنوان بالمعالم القريبة. لا نعرض سعراً تقديرياً إلا عند وجود تعرفة منشورة مطابقة."
        icon={Truck}
      />
      <div className="section-shell grid gap-6 py-8 lg:grid-cols-[minmax(0,1.4fr)_minmax(280px,0.8fr)]">
        <section className="surface-card rounded-2xl p-5 sm:p-6">
          <div className="mb-5 flex items-center gap-3">
            <Package className="size-6 text-primary" />
            <div>
              <h2 className="text-lg font-extrabold">بيانات طلب الشحن</h2>
              <p className="text-sm text-muted-foreground">الحقول ذات العلامة * مطلوبة.</p>
            </div>
          </div>
          <form onSubmit={createRequest} className="grid gap-4 sm:grid-cols-2">
            <div><Label htmlFor="ship-origin">مدينة الإرسال *</Label><Input id="ship-origin" name="origin" required minLength={2} maxLength={100} className="mt-2" /></div>
            <div><Label htmlFor="ship-destination">مدينة الاستلام *</Label><Input id="ship-destination" name="destination" required minLength={2} maxLength={100} className="mt-2" /></div>
            <div>
              <Label htmlFor="ship-type">نوع الشحنة *</Label>
              <select id="ship-type" name="package_type" required className="mt-2 h-10 w-full rounded-md border bg-background px-3 text-sm">
                <option value="parcel">طرد</option><option value="envelope">ظرف</option><option value="goods">بضاعة</option>
              </select>
            </div>
            <div><Label htmlFor="ship-weight">الوزن بالكيلوغرام *</Label><Input id="ship-weight" name="actual_weight_kg" type="number" min="0.01" max="10000" step="0.01" required className="mt-2" /></div>
            <div><Label htmlFor="ship-length">الطول (سم)</Label><Input id="ship-length" name="length_cm" type="number" min="0.01" max="2000" step="0.01" className="mt-2" /></div>
            <div><Label htmlFor="ship-width">العرض (سم)</Label><Input id="ship-width" name="width_cm" type="number" min="0.01" max="2000" step="0.01" className="mt-2" /></div>
            <div><Label htmlFor="ship-height">الارتفاع (سم)</Label><Input id="ship-height" name="height_cm" type="number" min="0.01" max="2000" step="0.01" className="mt-2" /></div>
            <div>
              <Label htmlFor="ship-service">سرعة الخدمة *</Label>
              <select id="ship-service" name="service_level" className="mt-2 h-10 w-full rounded-md border bg-background px-3 text-sm"><option value="standard">عادية</option><option value="urgent">مستعجلة</option></select>
            </div>
            <div><Label htmlFor="ship-sender">اسم المرسل *</Label><Input id="ship-sender" name="sender_name" required minLength={2} maxLength={120} className="mt-2" /></div>
            <div><Label htmlFor="ship-sender-phone">هاتف المرسل *</Label><Input id="ship-sender-phone" name="sender_phone" type="tel" required minLength={7} maxLength={24} className="mt-2" /></div>
            <div><Label htmlFor="ship-recipient">اسم المستلم *</Label><Input id="ship-recipient" name="recipient_name" required minLength={2} maxLength={120} className="mt-2" /></div>
            <div><Label htmlFor="ship-recipient-phone">هاتف المستلم *</Label><Input id="ship-recipient-phone" name="recipient_phone" type="tel" required minLength={7} maxLength={24} className="mt-2" /></div>
            <div><Label htmlFor="ship-origin-landmark">عنوان الإرسال / أقرب معلم *</Label><Input id="ship-origin-landmark" name="origin_landmark" required minLength={2} maxLength={240} className="mt-2" /></div>
            <div><Label htmlFor="ship-destination-landmark">عنوان الاستلام / أقرب معلم *</Label><Input id="ship-destination-landmark" name="destination_landmark" required minLength={2} maxLength={240} className="mt-2" /></div>
            <div className="sm:col-span-2"><Label htmlFor="ship-contents">وصف محتويات الشحنة *</Label><Input id="ship-contents" name="contents_description" required minLength={2} maxLength={500} className="mt-2" /></div>
            <div>
              <Label htmlFor="ship-pickup">طريقة الاستلام *</Label>
              <select id="ship-pickup" name="pickup_mode" className="mt-2 h-10 w-full rounded-md border bg-background px-3 text-sm"><option value="office">تسليم إلى مكتب الناقل</option><option value="door">استلام من العنوان</option></select>
            </div>
            <div>
              <Label htmlFor="ship-delivery">طريقة التسليم *</Label>
              <select id="ship-delivery" name="delivery_mode" className="mt-2 h-10 w-full rounded-md border bg-background px-3 text-sm"><option value="office">استلام من مكتب الناقل</option><option value="door">توصيل إلى العنوان</option></select>
            </div>
            <div className="sm:col-span-2"><Button type="submit" disabled={submitting} className="w-full">{submitting ? "جارٍ إرسال الطلب..." : "تسجيل طلب الشحن"}</Button></div>
          </form>
        </section>
        <aside className="space-y-5">
          <section className="surface-card rounded-2xl p-5">
            <div className="mb-3 flex items-center gap-2"><Search className="size-5 text-primary" /><h2 className="font-extrabold">تتبع شحنة</h2></div>
            <form onSubmit={lookupTracking} className="space-y-3">
              <Label htmlFor="tracking-code">رقم التتبع</Label>
              <Input id="tracking-code" name="tracking" defaultValue={search.tracking} placeholder="مثال: TM..." maxLength={40} />
              <Button type="submit" variant="outline" disabled={trackingLoading} className="w-full">{trackingLoading ? "جارٍ البحث..." : "عرض الحالة"}</Button>
            </form>
            {tracking && (
              <div className="mt-4 rounded-xl bg-muted p-4 text-sm">
                <p className="font-extrabold">{tracking.tracking_code}</p>
                <p className="mt-2">الحالة: {status ? shipmentStatusLabels[status] : tracking.status}</p>
                <p className="mt-1">{tracking.origin} ← {tracking.destination}</p>
                <p className="mt-1 text-xs text-muted-foreground">آخر تحديث: {new Date(tracking.updated_at).toLocaleString("ar-MR")}</p>
                {status && ["at_destination", "out_for_delivery"].includes(status) && (
                  <div className="mt-4 border-t pt-4">
                    <p className="text-xs text-muted-foreground">أصدر رمزاً لمرة واحدة وشاركه مع المستلم لتأكيد التسليم.</p>
                    {deliveryCode ? (
                      <div className="mt-2 rounded-lg border bg-background p-3">
                        <p className="text-xs font-bold text-primary">رمز التسليم — يظهر مرة واحدة</p>
                        <p className="mt-2 break-all text-center font-mono text-lg font-extrabold tracking-wider" dir="ltr">{deliveryCode}</p>
                        <Button type="button" size="sm" variant="outline" className="mt-2 w-full" onClick={() => void navigator.clipboard.writeText(deliveryCode)}>نسخ الرمز</Button>
                      </div>
                    ) : (
                      <Button type="button" size="sm" className="mt-2 w-full" disabled={issuingDeliveryCode} onClick={() => void issueDeliveryCode()}>
                        {issuingDeliveryCode ? "جارٍ إصدار الرمز..." : "إصدار رمز التسليم"}
                      </Button>
                    )}
                  </div>
                )}
                {timeline.length > 0 ? (
                  <div className="mt-4 border-t pt-4">
                    <h3 className="font-bold">سجل حركة الشحنة</h3>
                    <ol className="mt-3 space-y-3">
                      {timeline.map((event) => {
                        const eventStatus = event.to_status as ShipmentStatus;
                        return (
                          <li key={event.id} className="flex gap-3 text-sm">
                            <span className="mt-2 size-2 shrink-0 rounded-full bg-primary" />
                            <div className="min-w-0">
                              <p className="font-semibold">
                                {shipmentStatusLabels[eventStatus] ?? event.to_status}
                              </p>
                              {event.note && (
                                <p className="mt-1 text-xs text-muted-foreground">{event.note}</p>
                              )}
                              <time className="mt-1 block text-[11px] text-muted-foreground">
                                {new Date(event.created_at).toLocaleString("ar-MR")}
                              </time>
                            </div>
                          </li>
                        );
                      })}
                    </ol>
                  </div>
                ) : publicTimeline.length > 0 ? (
                  <div className="mt-4 border-t pt-4">
                    <h3 className="font-bold">سجل تحديثات الشحنة</h3>
                    <ol className="mt-3 space-y-3">
                      {publicTimeline.map((event, index) => (
                        <li key={`${event.status}-${event.created_at}-${index}`} className="flex gap-3 text-sm">
                          <span className="mt-2 size-2 shrink-0 rounded-full bg-primary" />
                          <div className="min-w-0">
                            <p className="font-semibold">{shipmentStatusLabels[event.status]}</p>
                            <time dateTime={event.created_at} className="mt-1 block text-[11px] text-muted-foreground">
                              {new Date(event.created_at).toLocaleString("ar-MR")}
                            </time>
                          </div>
                        </li>
                      ))}
                    </ol>
                  </div>
                ) : (
                  <p className="mt-3 text-xs text-muted-foreground">
                    لا تتوفر تحديثات إضافية لهذه الشحنة بعد.
                  </p>
                )}
              </div>
            )}
            <p className="mt-3 text-xs text-muted-foreground">التتبع العام لا يعرض أسماء أو أرقام هواتف أطراف الشحنة.</p>
          </section>
          <section className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-4 text-sm">
            <p className="font-bold">ملاحظة حول السعر</p>
            <p className="mt-1 text-muted-foreground">لا يتم احتساب أو عرض أجرة تقديرية إلا وفق تعرفة ناقل منشورة ونشطة. عند غيابها ينتقل الطلب إلى انتظار التسعير.</p>
          </section>
        </aside>
      </div>
    </>
  );
}

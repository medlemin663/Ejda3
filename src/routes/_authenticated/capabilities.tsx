import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import {
  BadgeCheck,
  BriefcaseBusiness,
  FileCheck2,
  LoaderCircle,
  RefreshCw,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

type Capability = {
  id: string;
  parent_id: string | null;
  level: number;
  code: string;
  name_ar: string;
  name_fr: string | null;
  name_en: string | null;
  kyc_level: number;
};
type Requirement = {
  requirement_type: "document" | "fee" | "reason" | "commission";
  is_required: boolean;
  document_name_ar: string | null;
  document_required: boolean;
  reason_min_chars: number | null;
  reason_max_chars: number | null;
};
type Application = {
  id: string;
  capability_id: string;
  status: string;
  reason_text: string | null;
  created_at: string;
  submitted_at: string | null;
};

export const Route = createFileRoute("/_authenticated/capabilities")({
  head: () => ({ meta: [{ title: "أنشطتي وتفعيل القدرات | TIMINIT" }] }),
  component: CapabilitiesPage,
});

function CapabilitiesPage() {
  const client = useQueryClient();
  const [capabilityId, setCapabilityId] = useState("");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const { data, isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: ["capability-center"],
    queryFn: async () => {
      const { data: userData, error: userError } = await supabase.auth.getUser();
      if (userError || !userData.user) throw new Error("يجب تسجيل الدخول أولاً");
      const [capabilitiesResult, applicationsResult] = await Promise.all([
        supabase
          .from("capability_taxonomy")
          .select("id,parent_id,level,code,name_ar,name_fr,name_en,kyc_level")
          .eq("is_active", true)
          .order("sort_order"),
        supabase
          .from("capability_applications")
          .select("id,capability_id,status,reason_text,created_at,submitted_at")
          .eq("applicant_id", userData.user.id)
          .order("created_at", { ascending: false }),
      ]);
      if (capabilitiesResult.error) throw capabilitiesResult.error;
      if (applicationsResult.error) throw applicationsResult.error;
      return {
        capabilities: (capabilitiesResult.data ?? []) as Capability[],
        applications: (applicationsResult.data ?? []) as Application[],
      };
    },
  });
  const labels: Record<string, string> = {
    draft: "مسودة",
    submitted: "مرسل للمراجعة",
    payment_pending: "بانتظار الدفع",
    under_review: "قيد المراجعة",
    approved: "مقبول",
    rejected: "مرفوض",
    withdrawn: "مسحوب",
    expired: "منتهي",
  };

  async function submitApplication(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const selected = data?.capabilities.find((item) => item.id === capabilityId);
    const trimmed = reason.trim();
    if (!selected) {
      toast.error("اختر النشاط المطلوب تفعيله");
      return;
    }
    setSaving(true);
    try {
      const { data: userData, error: userError } = await supabase.auth.getUser();
      if (userError || !userData.user) {
        throw new Error("انتهت الجلسة؛ سجل الدخول مجدداً");
      }
      const requirementsResult = await supabase
        .from("capability_requirements")
        .select(
          "requirement_type,is_required,document_required,document_name_ar,reason_min_chars,reason_max_chars",
        )
        .eq("capability_id", selected.id)
        .order("sort_order");
      if (requirementsResult.error) throw requirementsResult.error;
      const requirements = (requirementsResult.data ?? []) as Requirement[];
      const requiredDocuments = requirements.filter(
        (item) =>
          item.is_required &&
          item.requirement_type === "document" &&
          item.document_required,
      );
      const requiredFees = requirements.filter(
        (item) => item.is_required && item.requirement_type === "fee",
      );
      if (requiredDocuments.length || requiredFees.length) {
        const pending = [
          requiredDocuments.length
            ? `الوثائق المطلوبة: ${requiredDocuments
                .map((item) => item.document_name_ar || "وثيقة")
                .join("، ")}`
            : "",
          requiredFees.length ? "يتطلب هذا النشاط سداد رسوم معتمدة" : "",
        ]
          .filter(Boolean)
          .join("؛ ");
        throw new Error(
          `لا يمكن إرسال الطلب قبل استكمال المتطلبات. ${pending}. رفع الوثائق والدفع الإلكتروني غير متاحين في هذه المرحلة.`,
        );
      }
      const reasonRequirement = requirements.find(
        (item) => item.is_required && item.requirement_type === "reason",
      );
      if (reasonRequirement) {
        const min = reasonRequirement.reason_min_chars ?? 0;
        const max = reasonRequirement.reason_max_chars ?? 500;
        if (trimmed.length < min || trimmed.length > max) {
          throw new Error(`اكتب مبرراً بين ${min} و${max} حرفاً لهذا النشاط`);
        }
      }
      if (trimmed.length > 500) {
        throw new Error("لا يمكن أن يتجاوز المبرر 500 حرف");
      }
      const { error } = await supabase.from("capability_applications").insert({
        applicant_id: userData.user.id,
        capability_id: selected.id,
        status: "submitted",
        reason_text: trimmed || null,
        requirements_snapshot: requirements,
        submitted_at: new Date().toISOString(),
      });
      if (error) throw error;
      toast.success("تم إرسال طلب تفعيل النشاط للمراجعة");
      setReason("");
      setCapabilityId("");
      await client.invalidateQueries({ queryKey: ["capability-center"] });
    } catch (error) {
      console.error("[TIMINIT capability application]", error);
      const message = error instanceof Error ? error.message : "تعذر إرسال الطلب";
      toast.error(
        message.includes("duplicate") || message.includes("unique")
          ? "لديك طلب مفتوح لهذا النشاط بالفعل"
          : message,
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="section-shell py-8 md:py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="grid size-12 place-items-center rounded-xl bg-secondary text-secondary-foreground">
            <BriefcaseBusiness />
          </span>
          <div>
            <p className="text-xs font-bold text-primary">TIMINIT · CAPABILITIES</p>
            <h1 className="text-2xl font-extrabold">أنشطتي وتفعيل القدرات</h1>
          </div>
        </div>
        <Button
          variant="outline"
          onClick={() => void refetch()}
          disabled={isFetching}
        >
          <RefreshCw
            className={isFetching ? "size-4 animate-spin" : "size-4"}
          />
          تحديث
        </Button>
      </div>
      <p className="mt-3 max-w-3xl text-sm leading-7 text-muted-foreground">
        اختر النشاط الذي تريد ممارسته عبر المنصة، وأرسل طلب التفعيل. لا تُمنح
        صلاحية النشاط إلا بعد استكمال المتطلبات ومراجعة الإدارة.
      </p>
      {isLoading ? (
        <div className="mt-8 flex items-center gap-2 text-muted-foreground">
          <LoaderCircle className="animate-spin" />
          جارٍ تحميل الأنشطة والطلبات…
        </div>
      ) : null}
      {isError ? (
        <div
          role="alert"
          className="mt-6 rounded-xl border border-destructive/30 p-4 text-sm"
        >
          تعذر تحميل بيانات الأنشطة. تأكد من تطبيق ترحيلات قاعدة البيانات ثم
          أعد المحاولة.
        </div>
      ) : null}
      {data ? (
        <>
          <section className="surface-card mt-7 rounded-2xl p-5">
            <div className="mb-4 flex items-center gap-2">
              <FileCheck2 className="text-primary" />
              <h2 className="font-bold">طلب تفعيل نشاط</h2>
            </div>
            <form onSubmit={submitApplication} className="grid gap-4">
              <div className="grid gap-2">
                <Label htmlFor="capability">النشاط</Label>
                <select
                  id="capability"
                  required
                  value={capabilityId}
                  onChange={(event) => setCapabilityId(event.target.value)}
                  className="h-11 rounded-md border bg-background px-3 text-sm"
                >
                  <option value="">اختر النشاط</option>
                  {data.capabilities.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name_ar}
                      {item.level === 2 ? "" : " · رئيسي"}
                    </option>
                  ))}
                </select>
                {data.capabilities.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    لا توجد أنشطة مفعلة في قاعدة البيانات حالياً. ستظهر بعد
                    تطبيق ترحيل كتالوج القدرات.
                  </p>
                ) : null}
              </div>
              <div className="grid gap-2">
                <Label htmlFor="reason">مبرر النشاط (اختياري ما لم يُطلب)</Label>
                <Textarea
                  id="reason"
                  maxLength={500}
                  rows={4}
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  placeholder="اشرح طبيعة عملك والخدمة التي ستقدمها إذا كان النشاط يتطلب مبرراً…"
                />
                <span className="text-end text-xs text-muted-foreground">
                  {reason.trim().length}/500
                </span>
              </div>
              <div className="rounded-xl bg-muted/60 p-3 text-xs leading-6 text-muted-foreground">
                تُفحص المتطلبات المسجلة لكل نشاط قبل الإرسال. لن يسمح النظام
                بتجاوز وثيقة أو رسم إلزامي؛ رفع الوثائق والدفع الإلكتروني لم
                يُفعّلا بعد.
              </div>
              <Button type="submit" disabled={saving || !capabilityId}>
                {saving ? (
                  <LoaderCircle className="size-4 animate-spin" />
                ) : (
                  <BadgeCheck className="size-4" />
                )}
                إرسال الطلب
              </Button>
            </form>
          </section>
          <section className="mt-8">
            <h2 className="mb-4 text-lg font-extrabold">طلباتي السابقة</h2>
            {data.applications.length ? (
              <div className="grid gap-3">
                {data.applications.map((application) => {
                  const capability = data.capabilities.find(
                    (item) => item.id === application.capability_id,
                  );
                  return (
                    <article
                      key={application.id}
                      className="surface-card rounded-xl p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="font-bold">
                          {capability?.name_ar ?? application.capability_id}
                        </h3>
                        <span className="rounded-full bg-secondary px-3 py-1 text-xs font-semibold">
                          {labels[application.status] ?? application.status}
                        </span>
                      </div>
                      {application.reason_text ? (
                        <p className="mt-2 text-sm text-muted-foreground">
                          {application.reason_text}
                        </p>
                      ) : null}
                      <p className="mt-2 text-xs text-muted-foreground">
                        تاريخ الطلب:{" "}
                        {new Date(application.created_at).toLocaleDateString(
                          "ar-MR",
                        )}
                      </p>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
                لم ترسل أي طلب تفعيل بعد.
              </div>
            )}
          </section>
        </>
      ) : null}
    </main>
  );
}

export type CustomerOperationGuidance = {
  message: string;
  actionLabel: string | null;
  destination: "/market" | "/services" | "/rental" | "/transport" | "/support" | null;
};

const discoveryRoutes: Record<string, CustomerOperationGuidance["destination"]> = {
  order: "/market",
  appointment: "/services",
  rental: "/rental",
  trip: "/transport",
};

export function getCustomerOperationGuidance(
  status: string,
  operationType: string,
): CustomerOperationGuidance {
  const discoveryRoute = discoveryRoutes[operationType] ?? "/market";

  switch (status) {
    case "completed":
      return {
        message: "اكتملت العملية. يمكنك العودة إلى القسم نفسه لاستكشاف عروض أو خدمات أخرى.",
        actionLabel: "استكشف المزيد",
        destination: discoveryRoute,
      };
    case "cancelled":
      return {
        message: "أُلغيت العملية. إذا كنت لا تزال تحتاج إلى الخدمة، يمكنك البحث عن خيار آخر.",
        actionLabel: "ابحث عن بديل",
        destination: discoveryRoute,
      };
    case "refunded":
      return {
        message: "تظهر العملية كمستردة في سجلك. احتفظ بمرجع العملية عند طلب المساعدة.",
        actionLabel: "مركز الدعم",
        destination: "/support",
      };
    case "disputed":
      return {
        message: "هذه العملية قيد المراجعة. استخدم مركز الدعم لمتابعة الاستفسار مع مرجع العملية.",
        actionLabel: "مركز الدعم",
        destination: "/support",
      };
    case "pending":
      return {
        message: "طلبك بانتظار مراجعة النشاط. تابع الحالة هنا قبل اتخاذ خطوة أخرى.",
        actionLabel: null,
        destination: null,
      };
    case "confirmed":
      return {
        message: "تم تأكيد العملية من النشاط. تابع التحديثات هنا حتى بدء التنفيذ.",
        actionLabel: null,
        destination: null,
      };
    case "paid":
      return {
        message: "تم تسجيل العملية كمدفوعة. تابع حالتها وتحديثات التنفيذ من هذا السجل.",
        actionLabel: null,
        destination: null,
      };
    case "in_progress":
      return {
        message: "العملية قيد التنفيذ. احتفظ بمرجعها للرجوع إليه عند الحاجة.",
        actionLabel: null,
        destination: null,
      };
    case "created":
      return {
        message: "تم إنشاء العملية. تابع السجل لمعرفة التحديث التالي.",
        actionLabel: null,
        destination: null,
      };
    default:
      return {
        message: "يمكنك متابعة حالة العملية من هذا السجل أو التواصل مع الدعم عند الحاجة.",
        actionLabel: "مركز الدعم",
        destination: "/support",
      };
  }
}

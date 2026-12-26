export type AuditStatus = "not-audited" | "partial" | "verified" | "blocked";

export type AuditArea = {
  id: string;
  title: string;
  scope: string;
  status: AuditStatus;
  evidence: string;
  nextStep: string;
};

export const auditAreas: AuditArea[] = [
  {
    id: "identity",
    title: "الحسابات والمصادقة",
    scope: "التسجيل، الدخول، الخروج، MFA، استعادة كلمة المرور",
    status: "partial",
    evidence: "مراجعات كود واختبارات وحدات موجودة؛ لا يوجد إثبات دورة تكامل كاملة في هذه اللوحة.",
    nextStep: "تنفيذ اختبارات تكامل مع مزود مصادقة معزول.",
  },
  {
    id: "authorization",
    title: "الصلاحيات وعزل البيانات",
    scope: "RLS وGRANT وREVOKE وأدوار الإدارة وتعدد الأنشطة",
    status: "not-audited",
    evidence: "وجود migrations واختبارات SQL لا يثبت سلامة الإعداد الحي.",
    nextStep: "تشغيل مصفوفة اختبارات الصلاحيات على قاعدة اختبار معزولة.",
  },
  {
    id: "database",
    title: "قاعدة البيانات",
    scope: "الجداول والقيود والفهارس وRPC وTriggers وmigrations",
    status: "partial",
    evidence: "جرد SQL ثابت من ملفات المستودع؛ لا يطابق الحالة الحية.",
    nextStep: "مقارنة schema في بيئة اختبار مع migrations.",
  },
  {
    id: "api",
    title: "واجهات API والخادم",
    scope: "التحقق من المدخلات، الصلاحيات، حدود الطلبات، الأخطاء",
    status: "not-audited",
    evidence: "لم يكتمل فحص سلوك جميع الوظائف الخادمية.",
    nextStep: "جرد كل server function واختبار صلاحياتها ومدخلاتها.",
  },
  {
    id: "web",
    title: "أمن الواجهة والمتصفح",
    scope: "XSS وCSRF وCORS وCSP وHTTPS والرؤوس الأمنية",
    status: "partial",
    evidence: "توجد اختبارات لرؤوس الأمان؛ لا تمثل اختبار اختراق شاملاً.",
    nextStep: "اختبار الإعدادات الفعلية في Preview.",
  },
  {
    id: "uploads",
    title: "الملفات والتخزين",
    scope: "الرفع، أنواع الملفات، الأحجام، سياسات التخزين والروابط",
    status: "not-audited",
    evidence: "لا يوجد تقرير اختبار شامل مرفق.",
    nextStep: "اختبارات رفض الملفات الضارة وغير المصرح بها في بيئة معزولة.",
  },
  {
    id: "payments",
    title: "الأسعار والمال والعمولات",
    scope: "سلامة الحسابات، التلاعب، idempotency، التسويات والاسترداد",
    status: "not-audited",
    evidence: "لا يوجد اعتماد على نجاح الواجهة كدليل مالي.",
    nextStep: "مراجعة قواعد الدفتر واختبارات التزامن والاسترداد.",
  },
  {
    id: "dependencies",
    title: "التبعيات وسلسلة الإمداد",
    scope: "تدقيق المكتبات، lockfile، GitHub Actions وصلاحيات CI",
    status: "partial",
    evidence: "توجد فحوص dependency audit في CI؛ يلزم ربط التنبيهات بكل commit.",
    nextStep: "توحيد نتائج Dependabot وCode Scanning وCI في سجل قابل للتتبع.",
  },
  {
    id: "operations",
    title: "التشغيل والاستضافة",
    scope: "Cloudflare وVercel وNetlify وDNS وTLS والنشر والتراجع",
    status: "partial",
    evidence: "Cloudflare وVercel معتمدان؛ Netlify محفوظ كإعداد دون نشر حالياً.",
    nextStep: "ربط حالات النشر وسجلات التشغيل دون تنفيذ نشر تلقائي.",
  },
  {
    id: "monitoring",
    title: "السجلات والتنبيهات",
    scope: "الأخطاء، الأحداث الحساسة، التنبيهات، الاستجابة للحوادث",
    status: "not-audited",
    evidence: "لا يوجد مصدر تنبيهات حي موصول بمركز الأمان بعد.",
    nextStep: "إضافة موصلات قراءة فقط وتنبيهات موثقة المصدر.",
  },
];

export const auditStatusLabels: Record<AuditStatus, string> = {
  "not-audited": "غير مفحوص",
  partial: "متحقق جزئياً",
  verified: "متحقق بالدليل",
  blocked: "متعذر / محظور",
};

import { createFileRoute } from "@tanstack/react-router";
import { FileCheck2, Scale, ShieldCheck } from "lucide-react";

export const Route = createFileRoute("/legal")({
  head: () => ({
    links: [{ rel: "canonical", href: "https://timinitt.ink/legal" }],
    meta: [
      { property: "og:url", content: "https://timinitt.ink/legal" },
      { property: "og:site_name", content: "TIMINIT" },
      { property: "og:locale", content: "ar_MR" },
      { title: "الشروط والسياسات | TIMINIT" },
      {
        name: "description",
        content:
          "شروط استخدام TIMINIT والخصوصية والاسترداد والإلغاء وقواعد السوق والولاء والإحالات.",
      },
      { property: "og:title", content: "سياسات TIMINIT" },
      { property: "og:description", content: "قواعد واضحة لاستخدام المنصة والحجوزات والمكافآت." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LegalPage,
});
const policies = [
  {
    id: "terms",
    title: "شروط الاستخدام",
    points: [
      "TIMINIT وسيط تقني يربط المستخدمين بالأنشطة ومقدمي الخدمات، ولا تصبح طرفاً في كل خدمة أو منتج يقدمه نشاط مستقل.",
      "يلتزم المستخدم بتقديم بيانات صحيحة وحماية حسابه وعدم إساءة استخدام المنصة أو انتحال صفة الغير.",
      "يتحمل كل نشاط مسؤولية صحة عروضه وأسعاره وتوفر منتجاته وتنفيذ التزاماته وفق القانون.",
    ],
  },
  {
    id: "privacy",
    title: "سياسة الخصوصية",
    points: [
      "نجمع بيانات الحساب والعمليات اللازمة لتشغيل الخدمة ولا نعرض الهاتف أو وثائق الهوية للعامة.",
      "لا نشترط مشاركة الموقع الجغرافي لاستخدام المنصة، ولا نطلبه إلا بموافقة المستخدم عند الحاجة.",
      "يمكن طلب تصحيح البيانات أو حذف الحساب، مع الاحتفاظ بالسجلات التي يفرضها القانون أو منع النزاعات والاحتيال.",
    ],
  },
  {
    id: "refunds",
    title: "الاسترداد والإلغاء",
    points: [
      "تعتمد إمكانية الإلغاء على حالة العملية وشروط النشاط المعلنة قبل الحجز أو الشراء.",
      "يجب عرض أجل الإلغاء والاسترداد الخاص بكل منتج أو خدمة قبل تأكيد العملية؛ لا تفترض المنصة وجود مهلة موحدة غير معلنة.",
      "أي استرداد مالي يحتاج تحققاً من العملية الأصلية وإثبات التحصيل؛ العودة من صفحة دفع لا تثبت نجاح الدفع.",
      "عند إلغاء عملية مكتسبة للنقاط أو استردادها، تعكس النقاط المرتبطة بها وفق السجل المحاسبي.",
    ],
  },
  {
    id: "marketplace",
    title: "قواعد السوق ومقدمي الخدمات",
    points: [
      "يمنع نشر منتجات أو خدمات مخالفة للقانون أو مضللة أو لا يملك الناشر حق تقديمها.",
      "شارات التوثيق لا تُمنح تلقائياً وتحتاج مراجعة حقيقية لوثائق صالحة.",
      "يمكن مراجعة أو تقييد المحتوى والحسابات المخالفة مع آلية للاعتراض والنزاعات.",
    ],
  },
  {
    id: "loyalty",
    title: "سياسة الولاء والإحالات",
    points: [
      "النقاط الترويجية ونقاط الولاء ليست نقوداً مودعة، ولا تصبح قابلة للسحب تلقائياً.",
      "لا تُمنح مكافأة إحالة لمجرد التسجيل؛ يلزم نشاط حقيقي مؤهل واجتياز فحوص منع الإحالة الذاتية والتلاعب.",
      "تخضع قيمة النقاط وحدودها وأهلية استبدالها لقواعد معلنة وسارية وقت العملية، وقد يتطلب التحويل مراجعة إدارية.",
    ],
  },
  {
    id: "operator",
    title: "بيانات الجهة المشغلة",
    points: [
      "يجب إدراج الاسم القانوني ورقم السجل والعنوان الرسمي للجهة المشغلة بعد مطابقتها مع الوثائق المعتمدة.",
      "لا تُعد العلامة التجارية أو اسم الحساب بديلاً عن بيانات التسجيل أو أي ترخيص قانوني مطلوب.",
      "لا تُعرض بيانات تسجيل أو عنوان غير متحقق منها على أنها معلومات رسمية.",
    ],
  },
  {
    id: "retention",
    title: "الاحتفاظ بالبيانات",
    points: [
      "نحتفظ بالبيانات للمدة اللازمة لتشغيل الحساب وتنفيذ العمليات وحل النزاعات والوفاء بالالتزامات القانونية.",
      "القيود المالية وسجلات التدقيق لا تُحذف لتغيير التاريخ؛ التصحيح يتم بقيود عكسية موثقة.",
      "تراجع مدد الاحتفاظ ومتطلبات حماية البيانات الموريتانية قبل الإطلاق التجاري الواسع.",
    ],
  },
];
function LegalPage() {
  return (
    <div className="section-shell py-10 md:py-14">
      <div className="max-w-3xl">
        <div className="flex items-center gap-2 text-sm font-bold text-primary">
          <Scale className="size-5" />
          المركز القانوني
        </div>
        <h1 className="mt-3 text-3xl font-extrabold md:text-4xl">قواعد واضحة، وثقة قابلة للتحقق</h1>
        <p className="mt-4 text-sm leading-7 text-muted-foreground">
          آخر تحديث: 29 ديسمبر 2026. هذه السياسات أساس تشغيلي ولا تدّعي الحصول على ترخيص مالي أو
          مراجعة قانونية حكومية. يجب عرضها على مختص قانوني موريتاني قبل إطلاق خدمات حفظ الأموال أو
          صرفها.
        </p>
      </div>
      <div className="mt-10 grid gap-5">
        {policies.map((policy) => (
          <section
            id={policy.id}
            className="surface-card scroll-mt-28 rounded-2xl p-6 md:p-8"
            key={policy.id}
          >
            <div className="flex items-center gap-3">
              <FileCheck2 className="text-primary" />
              <h2 className="text-xl font-extrabold">{policy.title}</h2>
            </div>
            <ul className="mt-5 space-y-3">
              {policy.points.map((point) => (
                <li key={point} className="flex gap-3 text-sm leading-7 text-muted-foreground">
                  <ShieldCheck className="mt-1.5 size-4 shrink-0 text-primary" />
                  {point}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}

import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  MonitorSmartphone,
  PackageCheck,
  ShieldCheck,
  Smartphone,
} from "lucide-react";

export const Route = createFileRoute("/download")({
  head: () => ({
    links: [{ rel: "canonical", href: "https://timinitt.ink/download" }],
    meta: [
      { property: "og:url", content: "https://timinitt.ink/download" },
      { property: "og:site_name", content: "TIMINIT" },
      { property: "og:locale", content: "ar_MR" },
      { title: "تحميل تطبيق TIMINIT مجانًا | TIMINIT" },
      {
        name: "description",
        content:
          "حمّل تطبيق TIMINIT لأندرويد مجانًا أو ثبّت الموقع على هاتفك، دون الحاجة إلى متجر التطبيقات.",
      },
      { property: "og:title", content: "تحميل TIMINIT مجانًا" },
      {
        property: "og:description",
        content: "ملف APK مباشر للتحميل، أو تثبيت فوري من المتصفح على هاتفك.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DownloadPage,
});

const APK_URL =
  "https://github.com/medlemin663/Ejda3/releases/download/v1.0.0-free/timinit-1.0.0.apk";

const installSteps = [
  "اضغط زر تحميل تطبيق أندرويد وحفظ ملف timinit-1.0.0.apk على هاتفك.",
  "افتح الملف، وإذا طلب أندرويد الإذن فعّل السماح بالتثبيت من هذا المصدر لهذه المرة فقط.",
  "اضغط تثبيت، ثم افتح التطبيق باسم TIMINIT لتصل إلى منصة timinitt.ink نفسها.",
];

const appFacts = [
  { label: "الحزمة", value: "ink.timinitt.app" },
  { label: "الإصدار", value: "1.0.0" },
  { label: "إصدار أندرويد", value: "7.0 فأعلى" },
  { label: "الموقع المرتبط", value: "https://timinitt.ink" },
];

function DownloadPage() {
  return (
    <div className="section-shell py-10 md:py-14">
      <div className="max-w-3xl">
        <div className="flex items-center gap-2 text-sm font-bold text-primary">
          <MonitorSmartphone className="size-5" />
          تحميل مجاني
        </div>
        <h1 className="mt-3 text-3xl font-extrabold md:text-4xl">
          ثبّت TIMINIT على هاتفك دون متجر التطبيقات
        </h1>
        <p className="mt-4 text-sm leading-7 text-muted-foreground">
          التطبيق المجاني هو واجهة الموقع الحالي نفسه على https://timinitt.ink، فلا حاجة إلى إنشاء
          حساب جديد أو دفع أي رسوم. يمكنك تحميل ملف APK مباشرة، أو تثبيت الموقع من المتصفح كتطبيق
          ويب خفيف يتحدث تلقائيًا مع كل نشر جديد للموقع.
        </p>
      </div>

      <div className="mt-10 grid gap-5 lg:grid-cols-2">
        <section className="surface-card rounded-2xl p-6 md:p-8">
          <div className="flex items-center gap-3">
            <Smartphone className="text-primary" />
            <h2 className="text-xl font-extrabold">تطبيق أندرويد (APK)</h2>
          </div>
          <p className="mt-4 text-sm leading-7 text-muted-foreground">
            ملف موقّع وجاهز للتثبيت المباشر. الحزمة ink.timinitt.app والإصدار 1.0.0، ويفتح النطاق
            الحالي https://timinitt.ink دون الحاجة إلى تغيير إعدادات هاتفك.
          </p>
          <a
            href={APK_URL}
            download="timinit-1.0.0.apk"
            className="mt-6 inline-flex min-h-12 items-center gap-2 rounded-xl bg-primary px-6 py-3 font-bold text-primary-foreground"
          >
            <Download className="size-5" />
            تحميل تطبيق أندرويد مجانًا
          </a>
          <dl className="mt-6 grid gap-3 text-sm">
            {appFacts.map((fact) => (
              <div
                key={fact.label}
                className="flex items-center justify-between gap-4 border-b border-border/70 pb-3 last:border-0 last:pb-0"
              >
                <dt className="font-bold text-muted-foreground">{fact.label}</dt>
                <dd dir="ltr" className="font-semibold">
                  {fact.value}
                </dd>
              </div>
            ))}
          </dl>
          <div className="mt-5 rounded-xl bg-muted p-4">
            <p className="text-xs font-bold text-muted-foreground">بصمة التحقق SHA-256</p>
            <code
              dir="ltr"
              className="mt-2 block break-all text-xs leading-6 text-foreground"
            >
              2c644d4cba2c2fc8f741f667dd822c942438dd6074e3a95103d72541fb61da1a
            </code>
            <p className="mt-2 text-xs leading-5 text-muted-foreground">
              استخدم هذه البصمة للتحقق من سلامة الملف بعد تنزيله.
            </p>
          </div>
          <ol className="mt-6 space-y-3">
            {installSteps.map((step, index) => (
              <li key={step} className="flex gap-3 text-sm leading-7 text-muted-foreground">
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-secondary text-xs font-extrabold text-secondary-foreground">
                  {index + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </section>

        <section className="surface-card rounded-2xl p-6 md:p-8">
          <div className="flex items-center gap-3">
            <PackageCheck className="text-primary" />
            <h2 className="text-xl font-extrabold">التثبيت من المتصفح (PWA)</h2>
          </div>
          <p className="mt-4 text-sm leading-7 text-muted-foreground">
            افتح الموقع في Chrome أو Edge ثم اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».
            هذا الخيار لا يحتاج أي ملف تحميل، ويعمل على الهاتف والحاسوب، ويبقى محدثًا تلقائيًا مع
            الموقع نفسه.
          </p>
          <ul className="mt-6 space-y-3 text-sm leading-7 text-muted-foreground">
            <li className="flex gap-3">
              <CheckCircle2 className="mt-1.5 size-4 shrink-0 text-primary" />
              <span>أيقونات واضحة ومناسبة لشاشات الهواتف والأجهزة اللوحية.</span>
            </li>
            <li className="flex gap-3">
              <CheckCircle2 className="mt-1.5 size-4 shrink-0 text-primary" />
              <span>يفتح كتطبيق مستقل من الشاشة الرئيسية دون الحاجة إلى متجر التطبيقات.</span>
            </li>
            <li className="flex gap-3">
              <CheckCircle2 className="mt-1.5 size-4 shrink-0 text-primary" />
              <span>
                لا رسوم اشتراك ولا رسوم نشر؛ الاستضافة والموقع يبقيان على النطاقات الحالية.
              </span>
            </li>
          </ul>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              to="/"
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border px-5 py-2.5 font-bold"
            >
              فتح الموقع الحالي
              <ArrowLeft className="size-4" />
            </Link>
            <Link
              to="/legal"
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border px-5 py-2.5 font-bold"
            >
              <ShieldCheck className="size-4 text-primary" />
              الشروط والخصوصية
            </Link>
          </div>
        </section>
      </div>

      <p className="mt-6 max-w-3xl text-xs leading-6 text-muted-foreground">
        ملاحظة: التوزيع المباشر عبر APK لا يظهر في نتائج بحث متجر التطبيقات ولا يتحدث تلقائيًا من
        المتجر. لتحديث التطبيق، حمّل ملف APK الجديد الأعلى إصدارًا وثبّته فوق التثبيت الحالي بنفس
        الحزمة، أو استخدم تثبيت المتصفح لتبقى النسخة محدثة مع الموقع دائمًا.
      </p>
    </div>
  );
}

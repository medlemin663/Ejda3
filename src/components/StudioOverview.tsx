import { Activity, Building2, BriefcaseBusiness, Wallet } from "lucide-react";
import { formatMRU } from "@/lib/format";

type Business = {
  id: string;
  stores: { id: string }[];
  services: { id: string }[];
  rental_items: { id: string }[];
  transport_companies: { id: string } | null;
};
type Operation = { id: string; status: string; amount_mru: number };

export function StudioOverview({
  businesses,
  operations,
}: {
  businesses: Business[];
  operations: Operation[];
}) {
  const stores = businesses.reduce((sum, item) => sum + item.stores.length, 0);
  const services = businesses.reduce((sum, item) => sum + item.services.length, 0);
  const rentals = businesses.reduce((sum, item) => sum + item.rental_items.length, 0);
  const transport = businesses.reduce((sum, item) => sum + (item.transport_companies ? 1 : 0), 0);
  const active = operations.filter(
    (item) => !["completed", "cancelled", "refunded"].includes(item.status),
  ).length;
  const amount = operations.reduce((sum, item) => sum + Number(item.amount_mru || 0), 0);
  const metrics = [
    {
      label: "الأنشطة التجارية",
      value: businesses.length.toLocaleString("ar-MR"),
      detail: "ملفات الأنشطة التي تديرها",
      icon: Building2,
    },
    {
      label: "قنوات العرض",
      value: (stores + services + rentals + transport).toLocaleString("ar-MR"),
      detail: `${stores} متاجر · ${services} خدمات · ${rentals} معدات · ${transport} نقل`,
      icon: BriefcaseBusiness,
    },
    {
      label: "العمليات النشطة",
      value: active.toLocaleString("ar-MR"),
      detail: `${operations.length.toLocaleString("ar-MR")} عملية في السجل`,
      icon: Activity,
    },
    {
      label: "القيمة الإجمالية للعمليات",
      value: formatMRU(amount),
      detail: "قيمة العمليات المسجلة وليست الأرباح أو المبالغ المحصلة",
      icon: Wallet,
    },
  ];
  return (
    <section
      aria-label="ملخص أداء الأنشطة"
      className="mb-7 grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
    >
      {metrics.map(({ label, value, detail, icon: Icon }) => (
        <article key={label} className="surface-card min-w-0 rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-bold text-muted-foreground">{label}</span>
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-secondary text-secondary-foreground">
              <Icon className="size-4" />
            </span>
          </div>
          <p className="mt-4 break-words text-2xl font-extrabold tracking-tight text-foreground">
            {value}
          </p>
          <p className="mt-1 text-[11px] leading-5 text-muted-foreground">{detail}</p>
        </article>
      ))}
    </section>
  );
}

import type { LucideIcon } from "lucide-react";

export function PageHeader({
  eyebrow,
  title,
  description,
  icon: Icon,
}: {
  eyebrow: string;
  title: string;
  description: string;
  icon: LucideIcon;
}) {
  return (
    <section className="relative isolate overflow-hidden border-b bg-card">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-16 -top-24 size-64 rounded-full bg-secondary/80 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 right-1/3 size-56 rounded-full bg-accent/70 blur-3xl"
      />
      <div className="section-shell relative flex items-center gap-4 py-8 sm:gap-5 md:py-11">
        <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-secondary text-secondary-foreground shadow-sm sm:size-16">
          <Icon className="size-7 sm:size-8" />
        </span>
        <div className="min-w-0">
          <p className="text-[11px] font-extrabold tracking-wide text-primary sm:text-xs">
            {eyebrow}
          </p>
          <h1 className="mt-1 text-2xl font-extrabold leading-tight tracking-tight sm:text-3xl md:text-4xl">
            {title}
          </h1>
          <p className="mt-2 max-w-2xl text-xs leading-6 text-muted-foreground sm:text-sm sm:leading-7">
            {description}
          </p>
        </div>
      </div>
    </section>
  );
}

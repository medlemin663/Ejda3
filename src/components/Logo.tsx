import { Link } from "@tanstack/react-router";
import { cn } from "@/lib/utils";

export function Logo({ inverse = false, className }: { inverse?: boolean; className?: string }) {
  return (
    <Link
      to="/"
      aria-label="TIMINIT — الرئيسية"
      className={cn("inline-flex items-center gap-2.5 focus-ring rounded-lg", className)}
    >
      <span
        className={cn(
          "grid size-10 place-items-center rounded-xl",
          inverse ? "bg-primary-foreground text-primary" : "bg-primary text-primary-foreground",
        )}
      >
        <svg viewBox="0 0 32 32" className="size-7" fill="none" aria-hidden="true">
          <path
            d="M7 9.5h18M16 9.5v15"
            stroke="currentColor"
            strokeWidth="3.4"
            strokeLinecap="round"
          />
          <path
            d="M8 6.5h16"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            opacity=".55"
          />
          <circle cx="24.5" cy="23.5" r="3.5" fill="var(--color-sun)" />
        </svg>
      </span>
      <span className="leading-none">
        <span
          className={cn(
            "block font-latin text-xl font-extrabold tracking-tight",
            inverse ? "text-primary-foreground" : "text-primary",
          )}
        >
          TIMINIT
        </span>
        <span
          className={cn(
            "mt-1 block text-[10px] font-semibold",
            inverse ? "text-primary-foreground/70" : "text-muted-foreground",
          )}
        >
          منصة الخدمات الذكية
        </span>
      </span>
    </Link>
  );
}

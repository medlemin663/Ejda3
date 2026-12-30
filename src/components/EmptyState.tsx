import { Link } from "@tanstack/react-router";
import { ArrowLeft, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

export function EmptyState({
  icon: Icon,
  title,
  description,
  action = true,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: boolean;
}) {
  return (
    <div className="surface-card flex flex-col items-center rounded-3xl px-6 py-12 text-center sm:py-14">
      <span className="grid size-16 place-items-center rounded-2xl bg-secondary text-secondary-foreground ring-8 ring-secondary/40">
        <Icon className="size-7" />
      </span>
      <h3 className="mt-6 text-lg font-extrabold sm:text-xl">{title}</h3>
      <p className="mt-2 max-w-md text-sm leading-7 text-muted-foreground">{description}</p>
      {action && (
        <Button asChild className="mt-6 rounded-xl">
          <Link to="/studio">
            أضف نشاطك الآن
            <ArrowLeft className="mr-1 size-4" />
          </Link>
        </Button>
      )}
    </div>
  );
}

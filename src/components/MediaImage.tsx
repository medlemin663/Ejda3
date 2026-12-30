import { ImageOff } from "lucide-react";
import { cn } from "@/lib/utils";

export function MediaImage({
  urls,
  alt,
  className,
}: {
  urls: string[];
  alt: string;
  className?: string;
}) {
  if (!urls.length)
    return (
      <div
        className={cn(
          "grid place-items-center rounded-xl bg-secondary text-secondary-foreground",
          className,
        )}
      >
        <ImageOff className="size-6" />
        <span className="sr-only">لا توجد صورة</span>
      </div>
    );
  return (
    <img
      src={urls[0]}
      alt={alt}
      loading="lazy"
      className={cn("rounded-xl bg-muted object-cover", className)}
    />
  );
}

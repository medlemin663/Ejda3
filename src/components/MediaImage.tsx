import { useEffect, useState } from "react";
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
  const source = urls[0] ?? "";
  const [failedSource, setFailedSource] = useState<string | null>(null);

  useEffect(() => {
    setFailedSource(null);
  }, [source]);

  if (!source || failedSource === source) {
    return (
      <div
        role="img"
        aria-label={alt || "لا توجد صورة"}
        className={cn(
          "grid place-items-center rounded-xl bg-secondary text-secondary-foreground",
          className,
        )}
      >
        <ImageOff className="size-6" aria-hidden="true" />
        <span className="sr-only">تعذر عرض الصورة</span>
      </div>
    );
  }

  return (
    <img
      src={source}
      alt={alt}
      loading="lazy"
      decoding="async"
      onError={() => setFailedSource(source)}
      className={cn("rounded-xl bg-muted object-cover", className)}
    />
  );
}

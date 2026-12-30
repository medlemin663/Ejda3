import { Share2 } from "lucide-react";
import { toast } from "sonner";

export function ShareButton({ productName }: { productName: string }) {
  async function share() {
    const url = new URL("/market", window.location.origin);
    url.searchParams.set("q", productName.slice(0, 100));
    try {
      if (navigator.share) {
        await navigator.share({ title: productName, url: url.href });
      } else {
        await navigator.clipboard.writeText(url.href);
        toast.success("نُسخ رابط المنتج");
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      toast.error("تعذرت مشاركة الرابط");
    }
  }

  return (
    <button
      type="button"
      onClick={share}
      aria-label={`مشاركة ${productName}`}
      className="inline-flex h-9 items-center gap-1 rounded-md border px-3 text-xs font-semibold hover:bg-accent"
    >
      <Share2 className="size-4" />
      مشاركة
    </button>
  );
}

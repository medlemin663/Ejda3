import { useEffect, useState } from "react";
import { ArrowUp, ShoppingCart } from "lucide-react";

export function MarketExtras({ count, total }: { count: number; total: string }) {
  const [offline, setOffline] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const network = () => setOffline(!navigator.onLine);
    const scroll = () => setScrolled(window.scrollY > 600);
    network();
    scroll();
    window.addEventListener("online", network);
    window.addEventListener("offline", network);
    window.addEventListener("scroll", scroll, { passive: true });
    return () => {
      window.removeEventListener("online", network);
      window.removeEventListener("offline", network);
      window.removeEventListener("scroll", scroll);
    };
  }, []);

  return (
    <div className="pointer-events-none fixed inset-x-4 bottom-24 z-40 flex flex-col items-start gap-2 lg:bottom-6">
      {offline && (
        <p role="status" className="rounded-full bg-destructive px-4 py-2 text-xs text-white">
          لا يوجد اتصال بالإنترنت
        </p>
      )}
      {scrolled && (
        <button
          type="button"
          aria-label="العودة إلى الأعلى"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          className="pointer-events-auto rounded-full border bg-card p-3 shadow"
        >
          <ArrowUp className="size-4" />
        </button>
      )}
      {count > 0 && (
        <button
          type="button"
          onClick={() => document.getElementById("cart")?.scrollIntoView({ behavior: "smooth" })}
          className="pointer-events-auto flex items-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-bold text-primary-foreground shadow-lg lg:hidden"
        >
          <ShoppingCart className="size-4" /> السلة ({count}) · {total}
        </button>
      )}
    </div>
  );
}

import { useEffect, useState } from "react";
import { Heart } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Product favorite toggle backed by the RLS-protected `favorites` table
 * (own rows only). Signed-out visitors get an explanatory toast instead of a
 * broken write; the button itself never navigates anywhere.
 */
export function FavoriteButton({
  productId,
  productName,
  initialFavorite = false,
  className,
}: {
  productId: string;
  productName: string;
  initialFavorite?: boolean;
  className?: string;
}) {
  const [favorite, setFavorite] = useState(initialFavorite);
  const [busy, setBusy] = useState(false);

  useEffect(() => setFavorite(initialFavorite), [initialFavorite]);

  async function toggle() {
    if (busy) return;
    setBusy(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        toast.info("سجل الدخول أولاً لحفظ المنتجات في المفضلة.");
        return;
      }
      if (favorite) {
        const { error } = await supabase
          .from("favorites")
          .delete()
          .eq("user_id", user.id)
          .eq("product_id", productId);
        if (error) throw error;
        setFavorite(false);
        toast.success("أُزيل المنتج من المفضلة");
      } else {
        const { error } = await supabase
          .from("favorites")
          .insert({ user_id: user.id, product_id: productId });
        if (error) throw error;
        setFavorite(true);
        toast.success("أُضيف المنتج إلى المفضلة");
      }
    } catch (error) {
      console.error("[TIMINIT favorite toggle]", error);
      toast.error("تعذر تحديث المفضلة. حاول مرة أخرى.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={busy}
      onClick={() => void toggle()}
      aria-pressed={favorite}
      aria-label={favorite ? `إزالة ${productName} من المفضلة` : `حفظ ${productName} في المفضلة`}
      className={cn("gap-1.5", className)}
    >
      <Heart className={cn("size-4", favorite && "fill-primary text-primary")} />
      {favorite ? "في المفضلة" : "المفضلة"}
    </Button>
  );
}

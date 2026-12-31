export type CartQuantityLine = { id: string; quantity: number; stock: number };

/** Applies one-step cart quantity changes; decrementing the last unit removes the line. */
export function updateCartQuantity<T extends CartQuantityLine>(
  items: T[],
  id: string,
  delta: -1 | 1,
): T[] {
  return items.flatMap((item) => {
    if (item.id !== id) return [item];
    if (delta === -1 && item.quantity <= 1) return [];
    const quantity = Math.min(item.stock, Math.max(1, item.quantity + delta));
    return [{ ...item, quantity }];
  });
}

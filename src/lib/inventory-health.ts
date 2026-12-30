export type InventoryHealthItem = {
  stock: number | null;
  price_mru: number | string | null;
  is_active: boolean;
};

export type InventoryHealth = {
  total: number;
  active: number;
  inactive: number;
  outOfStock: number;
  lowStock: number;
  healthy: number;
  inventoryValueMru: number;
};

export function getInventoryHealth(
  items: readonly InventoryHealthItem[],
  lowStockThreshold = 5,
): InventoryHealth {
  const threshold =
    Number.isSafeInteger(lowStockThreshold) && lowStockThreshold >= 1
      ? lowStockThreshold
      : 5;

  return items.reduce<InventoryHealth>(
    (summary, item) => {
      summary.total += 1;
      if (!item.is_active) {
        summary.inactive += 1;
        return summary;
      }

      summary.active += 1;
      const stock = Number(item.stock);
      const price = Number(item.price_mru);
      const safeStock = Number.isSafeInteger(stock) && stock >= 0 ? stock : 0;
      const safePrice = Number.isFinite(price) && price >= 0 ? price : 0;

      if (safeStock === 0) summary.outOfStock += 1;
      else if (safeStock <= threshold) summary.lowStock += 1;
      else summary.healthy += 1;

      summary.inventoryValueMru += safeStock * safePrice;
      return summary;
    },
    {
      total: 0,
      active: 0,
      inactive: 0,
      outOfStock: 0,
      lowStock: 0,
      healthy: 0,
      inventoryValueMru: 0,
    },
  );
}

export type InventoryStockLevel = "out_of_stock" | "low" | "healthy" | "invalid";

export const DEFAULT_LOW_STOCK_THRESHOLD = 5;

export function getInventoryStockLevel(
  stock: number | null | undefined,
  threshold = DEFAULT_LOW_STOCK_THRESHOLD,
): InventoryStockLevel {
  if (
    typeof stock !== "number" ||
    !Number.isFinite(stock) ||
    stock < 0 ||
    !Number.isFinite(threshold) ||
    threshold < 0
  ) {
    return "invalid";
  }
  if (stock === 0) return "out_of_stock";
  if (stock <= threshold) return "low";
  return "healthy";
}

export function isLowStock(stock: number | null | undefined): boolean {
  const level = getInventoryStockLevel(stock);
  return level === "out_of_stock" || level === "low";
}

export function getInventoryHealthSummary(
  products: ReadonlyArray<{ stock: number | null | undefined }>,
) {
  return products.reduce(
    (summary, product) => {
      const level = getInventoryStockLevel(product.stock);
      if (level === "out_of_stock") summary.outOfStock += 1;
      else if (level === "low") summary.lowStock += 1;
      else if (level === "healthy") summary.healthy += 1;
      else summary.invalid += 1;
      return summary;
    },
    { total: products.length, outOfStock: 0, lowStock: 0, healthy: 0, invalid: 0 },
  );
}

export type MarketAvailability = "all" | "in-stock" | "out-of-stock";

export type MarketFilterOptions = {
  minPrice?: string;
  maxPrice?: string;
  availability?: MarketAvailability;
};

function parsePriceBound(value: string | undefined): number | null {
  if (!value || !/^\\d{1,10}$/.test(value)) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : null;
}

export function filterMarketProducts<T extends { price_mru: number; stock: number }>(
  products: T[],
  filters: MarketFilterOptions,
): T[] {
  const minPrice = parsePriceBound(filters.minPrice);
  const maxPrice = parsePriceBound(filters.maxPrice);
  const availability = filters.availability ?? "all";
  return products.filter((product) => {
    const price = Number(product.price_mru);
    const stock = Number(product.stock);
    if (!Number.isFinite(price) || price < 0) return false;
    if (minPrice !== null && price < minPrice) return false;
    if (maxPrice !== null && price > maxPrice) return false;
    if (availability === "in-stock" && !(stock > 0)) return false;
    if (availability === "out-of-stock" && stock > 0) return false;
    return true;
  });
}

export type ServiceListingFilters = {
  city: string;
  minPrice: string;
  maxPrice: string;
  maxDuration: string;
  sort: "newest" | "price-asc" | "price-desc" | "duration";
};

export type ServiceListingRow = {
  city: string;
  price_mru: number | string;
  duration_minutes: number;
  created_at?: string;
};

function optionalBound(value: string): number | null {
  if (!value.trim()) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

export function filterServiceListings<T extends ServiceListingRow>(
  services: T[],
  filters: ServiceListingFilters,
): T[] {
  const minPrice = optionalBound(filters.minPrice);
  const maxPrice = optionalBound(filters.maxPrice);
  const maxDuration = optionalBound(filters.maxDuration);

  if (minPrice !== null && maxPrice !== null && minPrice > maxPrice) return [];

  return services
    .filter((service) => {
      const price = Number(service.price_mru);
      if (filters.city && service.city !== filters.city) return false;
      if (!Number.isFinite(price)) return false;
      if (minPrice !== null && price < minPrice) return false;
      if (maxPrice !== null && price > maxPrice) return false;
      if (maxDuration !== null && service.duration_minutes > maxDuration) return false;
      return true;
    })
    .sort((a, b) => {
      if (filters.sort === "price-asc") return Number(a.price_mru) - Number(b.price_mru);
      if (filters.sort === "price-desc") return Number(b.price_mru) - Number(a.price_mru);
      if (filters.sort === "duration") return a.duration_minutes - b.duration_minutes;
      if (filters.sort === "newest" && a.created_at && b.created_at)
        return b.created_at.localeCompare(a.created_at);
      return 0;
    });
}

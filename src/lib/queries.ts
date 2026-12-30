import { queryOptions } from "@tanstack/react-query";
import { getCatalog } from "@/lib/catalog.functions";
import { getAccountData } from "@/lib/account.functions";
import { getPointsData } from "@/lib/points.functions";
import { getNotificationCenter } from "@/lib/notifications.functions";
import { getSupportTickets } from "@/lib/support.functions";

export type CatalogFilters = {
  categoryId?: string | undefined;
  city?: string | undefined;
  neighborhood?: string | undefined;
  latitude?: number | undefined;
  longitude?: number | undefined;
  radiusKm?: number | undefined;
  deliveryOnly?: boolean | undefined;
  condition?: "new" | "used" | "refurbished" | undefined;
  saleType?: "sale" | "rent" | "exchange" | "service" | undefined;
  minPrice?: number | undefined;
  maxPrice?: number | undefined;
  from?: string | undefined;
  to?: string | undefined;
  departureDate?: string | undefined;
  marketSort?: "newest" | "price-asc" | "price-desc" | "name" | "rating" | "popular" | "nearest" | undefined;
  page?: number | undefined;
};

export const catalogQuery = (
  search = "",
  sector: "all" | "market" | "services" | "rental" | "transport" = "all",
  filters: CatalogFilters = {},
) =>
  queryOptions({
    queryKey: ["catalog", sector, search, filters],
    queryFn: () => getCatalog({ data: { search, sector, ...filters } }),
    staleTime: 30_000,
  });

export const accountQuery = () =>
  queryOptions({ queryKey: ["account"], queryFn: () => getAccountData(), staleTime: 15_000 });
export const pointsQuery = () =>
  queryOptions({ queryKey: ["points"], queryFn: () => getPointsData(), staleTime: 10_000 });
export const notificationCenterQuery = () =>
  queryOptions({
    queryKey: ["notification-center"],
    queryFn: () => getNotificationCenter(),
    staleTime: 15_000,
  });
export const supportTicketsQuery = () =>
  queryOptions({
    queryKey: ["support-tickets"],
    queryFn: () => getSupportTickets(),
    staleTime: 15_000,
  });

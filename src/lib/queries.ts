import { queryOptions } from "@tanstack/react-query";
import { getCatalog } from "@/lib/catalog.functions";
import { getAccountData } from "@/lib/account.functions";
import { getPointsData } from "@/lib/points.functions";
import { getNotificationCenter } from "@/lib/notifications.functions";
import { getSupportTickets } from "@/lib/support.functions";

export type CatalogQueryOptions = {
  categoryId?: string;
  page?: number;
  pageSize?: number;
};

export const catalogQuery = (
  search = "",
  sector: "all" | "market" | "services" | "rental" | "transport" = "all",
  options: CatalogQueryOptions = {},
) =>
  queryOptions({
    queryKey: [
      "catalog",
      sector,
      search,
      options.categoryId ?? null,
      options.page ?? 1,
      options.pageSize ?? 30,
    ],
    queryFn: () => getCatalog({ data: { search, sector, ...options } }),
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

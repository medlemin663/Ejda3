import { queryOptions } from "@tanstack/react-query";
import { getCatalog } from "@/lib/catalog.functions";
import { getAccountData } from "@/lib/account.functions";
import { getPointsData } from "@/lib/points.functions";
import { getNotificationCenter } from "@/lib/notifications.functions";
import { getSupportTickets } from "@/lib/support.functions";
import { queryKeys } from "@/lib/query-keys";

export const catalogQuery = (
  search = "",
  sector: "all" | "market" | "services" | "rental" | "transport" = "all",
) =>
  queryOptions({
    queryKey: queryKeys.catalog(sector, search),
    queryFn: () => getCatalog({ data: { search, sector } }),
    staleTime: 30_000,
  });

export const accountQuery = () =>
  queryOptions({ queryKey: queryKeys.account, queryFn: () => getAccountData(), staleTime: 15_000 });
export const pointsQuery = () =>
  queryOptions({ queryKey: queryKeys.points, queryFn: () => getPointsData(), staleTime: 10_000 });
export const notificationCenterQuery = () =>
  queryOptions({
    queryKey: queryKeys.notificationCenter,
    queryFn: () => getNotificationCenter(),
    staleTime: 15_000,
  });
export const supportTicketsQuery = () =>
  queryOptions({
    queryKey: queryKeys.supportTickets,
    queryFn: () => getSupportTickets(),
    staleTime: 15_000,
  });

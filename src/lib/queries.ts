import { queryOptions } from "@tanstack/react-query";
import { getCatalog } from "@/lib/catalog.functions";
import { getAccountData } from "@/lib/account.functions";
import { getPointsData } from "@/lib/points.functions";
import { getNotificationCenter } from "@/lib/notifications.functions";
import { getSupportTickets } from "@/lib/support.functions";
import { queryKeys } from "@/lib/query-keys";
import {
  normalizeSearchText,
  sharedRetryDelay,
  shouldRetrySharedQuery,
} from "@/lib/shared-runtime";

export const catalogQuery = (
  search = "",
  sector: "all" | "market" | "services" | "rental" | "transport" = "all",
) => {
  const normalizedSearch = normalizeSearchText(search);
  return queryOptions({
    queryKey: queryKeys.catalog(sector, normalizedSearch),
    queryFn: () => getCatalog({ data: { search: normalizedSearch, sector } }),
    staleTime: 30_000,
    retry: shouldRetrySharedQuery,
    retryDelay: sharedRetryDelay,
  });
};

export const accountQuery = () =>
  queryOptions({
    queryKey: queryKeys.account,
    queryFn: () => getAccountData(),
    staleTime: 15_000,
    retry: shouldRetrySharedQuery,
    retryDelay: sharedRetryDelay,
  });
export const pointsQuery = () =>
  queryOptions({
    queryKey: queryKeys.points,
    queryFn: () => getPointsData(),
    staleTime: 10_000,
    retry: shouldRetrySharedQuery,
    retryDelay: sharedRetryDelay,
  });
export const notificationCenterQuery = () =>
  queryOptions({
    queryKey: queryKeys.notificationCenter,
    queryFn: () => getNotificationCenter(),
    staleTime: 15_000,
    retry: shouldRetrySharedQuery,
    retryDelay: sharedRetryDelay,
  });
export const supportTicketsQuery = () =>
  queryOptions({
    queryKey: queryKeys.supportTickets,
    queryFn: () => getSupportTickets(),
    staleTime: 15_000,
    retry: shouldRetrySharedQuery,
    retryDelay: sharedRetryDelay,
  });

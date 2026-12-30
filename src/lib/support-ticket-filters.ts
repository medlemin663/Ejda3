export type SupportTicketFilterStatus = "all" | "active" | "resolved";

export interface SupportTicketFilterItem {
  reference: string;
  category: string;
  subject: string;
  message: string;
  status: string;
}

export interface SupportTicketFilters {
  query?: string;
  status?: SupportTicketFilterStatus;
  category?: string;
}

const activeStatuses = new Set(["open", "in_review", "waiting_user"]);
const resolvedStatuses = new Set(["resolved", "closed"]);

export function filterSupportTickets<T extends SupportTicketFilterItem>(
  tickets: readonly T[],
  filters: SupportTicketFilters = {},
): T[] {
  const query = filters.query?.trim().toLocaleLowerCase() ?? "";
  const status = filters.status ?? "all";
  const category = filters.category ?? "all";

  return tickets.filter((ticket) => {
    if (category !== "all" && ticket.category !== category) return false;
    if (status === "active" && !activeStatuses.has(ticket.status)) return false;
    if (status === "resolved" && !resolvedStatuses.has(ticket.status)) return false;
    if (!query) return true;

    const searchable = [ticket.reference, ticket.subject, ticket.message]
      .join(" ")
      .toLocaleLowerCase();
    return searchable.includes(query);
  });
}

export function getSupportTicketCounts(tickets: readonly SupportTicketFilterItem[]) {
  return {
    total: tickets.length,
    active: tickets.filter((ticket) => activeStatuses.has(ticket.status)).length,
    resolved: tickets.filter((ticket) => resolvedStatuses.has(ticket.status)).length,
  };
}

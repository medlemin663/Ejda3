export type ModerationStatusFilter =
  | "active"
  | "all"
  | "open"
  | "in_review"
  | "waiting_user"
  | "resolved"
  | "closed";
export type ModerationCategoryFilter = "all" | "support" | "complaint" | "report" | "dispute";

export interface ModerationTicketRow {
  reference: string;
  subject: string;
  message: string;
  status: string;
  category: string;
}

export function filterModerationTickets<T extends ModerationTicketRow>(
  tickets: readonly T[],
  filters: {
    status: ModerationStatusFilter;
    category: ModerationCategoryFilter;
    search: string;
  },
): T[] {
  const query = filters.search.trim().toLocaleLowerCase();
  return tickets.filter((ticket) => {
    const statusMatches =
      filters.status === "all" ||
      (filters.status === "active"
        ? ["open", "in_review", "waiting_user"].includes(ticket.status)
        : ticket.status === filters.status);
    const categoryMatches = filters.category === "all" || ticket.category === filters.category;
    const searchable = [ticket.reference, ticket.subject, ticket.message, ticket.category]
      .join(" ")
      .toLocaleLowerCase();
    return statusMatches && categoryMatches && (!query || searchable.includes(query));
  });
}

export function countModerationTickets(tickets: readonly Pick<ModerationTicketRow, "status">[]) {
  return {
    all: tickets.length,
    active: tickets.filter((ticket) =>
      ["open", "in_review", "waiting_user"].includes(ticket.status),
    ).length,
    open: tickets.filter((ticket) => ticket.status === "open").length,
    in_review: tickets.filter((ticket) => ticket.status === "in_review").length,
    waiting_user: tickets.filter((ticket) => ticket.status === "waiting_user").length,
    resolved: tickets.filter((ticket) => ticket.status === "resolved").length,
    closed: tickets.filter((ticket) => ticket.status === "closed").length,
  };
}

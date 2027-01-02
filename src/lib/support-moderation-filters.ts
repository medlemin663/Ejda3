export type ModerationCategoryFilter = "all" | "support" | "complaint" | "report" | "dispute";
export type ModerationStatusFilter =
  | "all"
  | "open"
  | "in_review"
  | "waiting_user"
  | "resolved"
  | "closed";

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
    query: string;
    category: ModerationCategoryFilter;
    status: ModerationStatusFilter;
  },
): T[] {
  const query = filters.query.trim().toLocaleLowerCase();
  return tickets.filter((ticket) => {
    if (filters.category !== "all" && ticket.category !== filters.category) return false;
    if (filters.status !== "all" && ticket.status !== filters.status) return false;
    if (!query) return true;
    return [ticket.reference, ticket.subject, ticket.message]
      .join(" ")
      .toLocaleLowerCase()
      .includes(query);
  });
}

export function countModerationTickets(tickets: readonly Pick<ModerationTicketRow, "status">[]) {
  return {
    all: tickets.length,
    open: tickets.filter((ticket) => ticket.status === "open").length,
    in_review: tickets.filter((ticket) => ticket.status === "in_review").length,
    waiting_user: tickets.filter((ticket) => ticket.status === "waiting_user").length,
    resolved: tickets.filter((ticket) => ticket.status === "resolved").length,
    closed: tickets.filter((ticket) => ticket.status === "closed").length,
  };
}

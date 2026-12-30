export type SupportTicketStatusFilter =
  | "all"
  | "in_review"
  | "waiting_user"
  | "resolved"
  | "closed";

export interface SupportTicketFilterRow {
  reference: string;
  subject: string;
  message: string;
  status: string;
}

export function filterSupportTickets<T extends SupportTicketFilterRow>(
  tickets: readonly T[],
  query: string,
  status: SupportTicketStatusFilter,
): T[] {
  const normalizedQuery = query.trim().toLocaleLowerCase();
  return tickets.filter((ticket) => {
    if (status !== "all" && ticket.status !== status) return false;
    if (!normalizedQuery) return true;
    return [ticket.reference, ticket.subject, ticket.message]
      .join(" ")
      .toLocaleLowerCase()
      .includes(normalizedQuery);
  });
}

export function countSupportTicketsByStatus(
  tickets: readonly Pick<SupportTicketFilterRow, "status">[],
) {
  return {
    all: tickets.length,
    in_review: tickets.filter((ticket) => ticket.status === "in_review").length,
    waiting_user: tickets.filter((ticket) => ticket.status === "waiting_user").length,
    resolved: tickets.filter((ticket) => ticket.status === "resolved").length,
    closed: tickets.filter((ticket) => ticket.status === "closed").length,
  };
}

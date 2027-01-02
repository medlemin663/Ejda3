export const queryKeys = {
  catalog: (sector: string, search: string) => ["catalog", sector, search] as const,
  account: ["account"] as const,
  points: ["points"] as const,
  notificationCenter: ["notification-center"] as const,
  supportTickets: ["support-tickets"] as const,
};

export type CatalogPageWindow = {
  page: number;
  pageSize: number;
  from: number;
  to: number;
};

/** Bound catalogue pagination so public requests cannot trigger unbounded scans. */
export function getCatalogPageWindow(page: number, pageSize: number): CatalogPageWindow {
  const safePage = Number.isInteger(page) ? Math.min(Math.max(page, 1), 500) : 1;
  const safePageSize = Number.isInteger(pageSize) ? Math.min(Math.max(pageSize, 1), 50) : 30;
  const from = (safePage - 1) * safePageSize;
  return { page: safePage, pageSize: safePageSize, from, to: from + safePageSize };
}

/** Treat SQL LIKE metacharacters as literal user input, not extra wildcards. */
export function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, "\\$&");
}

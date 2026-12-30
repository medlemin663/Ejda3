export function normalizeCatalogSearch(value: string): string {
  // Remove PostgREST filter grammar and wildcard characters before building .or().
  return value
    .replace(/[%,_*().:"\\\\]/g, " ")
    .replace(/\\s+/g, " ")
    .trim();
}

export function normalizeCatalogSearch(value: string): string {
  // Allow only Unicode letters/numbers, spaces and hyphens before composing PostgREST .or().
  // This removes the full filter grammar rather than blacklisting known delimiters.
  return value
    .replace(/[^\p{L}\p{N}\s-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Safe, shared search primitives for public catalogue domains.
 * Keep this deliberately conservative: user text is treated as a term, never
 * as PostgREST filter syntax.
 */
export type CatalogSearchField = "name" | "description" | "city";

const ALLOWED_FIELDS: readonly CatalogSearchField[] = ["name", "description", "city"];

export function normalizeCatalogSearch(value: string): string {
  return value
    .normalize("NFKC")
    .replace(/[^\p{L}\p{N}\s-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
}

export function buildCatalogSearchFilter(
  fields: readonly CatalogSearchField[],
  value: string,
): string {
  const term = normalizeCatalogSearch(value);
  const safeFields = [...new Set(fields)].filter((field) => ALLOWED_FIELDS.includes(field));
  const searchableFields = safeFields.length > 0 ? safeFields : ["name"];
  const pattern = "%" + term + "%";
  return searchableFields.map((field) => field + ".ilike." + pattern).join(",");
}

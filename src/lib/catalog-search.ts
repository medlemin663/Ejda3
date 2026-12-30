export function normalizeCatalogSearch(value: string): string {
  // The value is embedded in PostgREST's .or() filter grammar; remove syntax
  // characters and wildcard tokens before constructing that filter.
  return value.replace(/[%,_*()."\\]/g, " ").replace(/\s+/g, " ").trim();
}

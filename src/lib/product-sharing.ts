export function buildProductShareUrl(productName: string, origin: string): string {
  const normalizedName = productName.trim().slice(0, 100);
  const url = new URL("/market", origin);
  if (normalizedName) url.searchParams.set("q", normalizedName);
  return url.toString();
}

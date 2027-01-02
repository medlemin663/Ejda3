export const MAX_COMPARE_PRODUCTS = 3;

export function toggleComparedProduct(
  currentIds: string[],
  productId: string,
  maxItems = MAX_COMPARE_PRODUCTS,
): string[] {
  if (!productId.trim() || !Number.isSafeInteger(maxItems) || maxItems < 1) return currentIds;
  if (currentIds.includes(productId)) return currentIds.filter((id) => id !== productId);
  if (currentIds.length >= maxItems) return currentIds;
  return [...currentIds, productId];
}

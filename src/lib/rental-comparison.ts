export function toggleRentalComparison<T extends { id: string }>(
  current: readonly T[],
  item: T,
  maxItems = 3,
): T[] {
  if (!Number.isInteger(maxItems) || maxItems < 1) return [...current];
  const existingIndex = current.findIndex((entry) => entry.id === item.id);
  if (existingIndex >= 0) {
    return current.filter((entry) => entry.id !== item.id);
  }
  if (current.length >= maxItems) return [...current];
  return [...current, item];
}

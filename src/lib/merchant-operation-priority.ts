export const PENDING_FOLLOW_UP_HOURS = 24;
export const ACTIVE_FOLLOW_UP_HOURS = 48;

export type MerchantOperationRow = {
  id: string;
  status: string;
  created_at: string;
};

export type MerchantOperationWithAge<T extends MerchantOperationRow> = T & {
  ageHours: number | null;
  needsFollowUp: boolean;
};

export function prioritizeMerchantOperations<T extends MerchantOperationRow>(
  operations: T[],
  now = Date.now(),
): {
  operations: MerchantOperationWithAge<T>[];
  needsFollowUpCount: number;
  pendingCount: number;
} {
  const enriched = operations.map((operation) => {
    const createdAt = Date.parse(operation.created_at);
    const ageHours = Number.isFinite(createdAt)
      ? Math.max(0, (now - createdAt) / (60 * 60 * 1000))
      : null;
    const threshold =
      operation.status === "pending"
        ? PENDING_FOLLOW_UP_HOURS
        : ["confirmed", "paid", "in_progress"].includes(operation.status)
          ? ACTIVE_FOLLOW_UP_HOURS
          : null;
    return {
      ...operation,
      ageHours,
      needsFollowUp: threshold !== null && ageHours !== null && ageHours >= threshold,
    };
  });

  enriched.sort((a, b) => {
    if (a.needsFollowUp !== b.needsFollowUp) return a.needsFollowUp ? -1 : 1;
    return (b.ageHours ?? -1) - (a.ageHours ?? -1);
  });

  return {
    operations: enriched,
    needsFollowUpCount: enriched.filter((item) => item.needsFollowUp).length,
    pendingCount: enriched.filter((item) => item.status === "pending").length,
  };
}

export type MerchantOperation = {
  status: string;
  amount_mru: number | string | null;
};

export type MerchantOperationSummary = {
  operationCount: number;
  completedCount: number;
  pendingCount: number;
  cancelledCount: number;
  totalValueMru: number;
  completedValueMru: number;
  pendingValueMru: number;
  averageOperationMru: number;
  completionRate: number;
  cancellationRate: number;
};

const PENDING_STATUSES = new Set(["pending", "confirmed", "in_progress"]);

export function summarizeMerchantOperations(
  operations: readonly MerchantOperation[],
): MerchantOperationSummary {
  let completedCount = 0;
  let pendingCount = 0;
  let cancelledCount = 0;
  let totalValueMru = 0;
  let completedValueMru = 0;
  let pendingValueMru = 0;

  for (const operation of operations) {
    const amount = Number(operation.amount_mru ?? 0);
    const safeAmount = Number.isFinite(amount) && amount > 0 ? amount : 0;
    totalValueMru += safeAmount;

    if (operation.status === "completed") {
      completedCount += 1;
      completedValueMru += safeAmount;
    } else if (PENDING_STATUSES.has(operation.status)) {
      pendingCount += 1;
      pendingValueMru += safeAmount;
    } else if (operation.status === "cancelled") {
      cancelledCount += 1;
    }
  }

  const decidedCount = completedCount + cancelledCount;
  return {
    operationCount: operations.length,
    completedCount,
    pendingCount,
    cancelledCount,
    totalValueMru,
    completedValueMru,
    pendingValueMru,
    averageOperationMru: operations.length ? totalValueMru / operations.length : 0,
    completionRate: decidedCount ? (completedCount / decidedCount) * 100 : 0,
    cancellationRate: decidedCount ? (cancelledCount / decidedCount) * 100 : 0,
  };
}

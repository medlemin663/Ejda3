export type MerchantAnalyticsOperation = {
  status: string;
  amount_mru: number | string | null;
};

const PENDING_STATUSES = new Set(["pending", "confirmed", "in_progress"]);

function safeAmount(value: number | string | null): number {
  const amount = Number(value ?? 0);
  return Number.isFinite(amount) && amount >= 0 ? amount : 0;
}

export function summarizeMerchantOperations(rows: readonly MerchantAnalyticsOperation[]) {
  let completedCount = 0;
  let pendingCount = 0;
  let cancelledCount = 0;
  let totalValueMru = 0;
  let completedValueMru = 0;
  let pendingValueMru = 0;

  for (const row of rows) {
    const amount = safeAmount(row.amount_mru);
    totalValueMru += amount;
    if (row.status === "completed") {
      completedCount += 1;
      completedValueMru += amount;
    } else if (PENDING_STATUSES.has(row.status)) {
      pendingCount += 1;
      pendingValueMru += amount;
    } else if (row.status === "cancelled") {
      cancelledCount += 1;
    }
  }

  return {
    operationCount: rows.length,
    completedCount,
    pendingCount,
    cancelledCount,
    totalValueMru,
    completedValueMru,
    pendingValueMru,
    averageOperationMru: rows.length ? totalValueMru / rows.length : 0,
    completionRatePercent: rows.length ? (completedCount / rows.length) * 100 : 0,
  };
}

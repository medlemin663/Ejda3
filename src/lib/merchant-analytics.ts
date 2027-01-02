export type MerchantOperation = {
  status: string;
  amount_mru: number | string | null;
  created_at?: string | null;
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

export type MerchantAnalyticsDetail = MerchantOperationSummary & {
  medianOperationMru: number;
  largestOperationMru: number;
  smallestOperationMru: number;
  averageDailyOperations: number;
  dailyTrend: Array<{
    day: string;
    count: number;
    completed: number;
    cancelled: number;
    valueMru: number;
  }>;
  weekdayStats: Array<{ day: string; count: number; valueMru: number }>;
  hourlyStats: number[];
  aging: { underTwoDays: number; twoToSevenDays: number; overSevenDays: number };
  latestOperationAt: string | null;
  recentOperations: Array<{ status: string; amountMru: number; createdAt: string | null }>;
  recommendations: string[];
};

const PENDING_STATUSES = new Set(["pending", "confirmed", "in_progress"]);
const WEEKDAYS = ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];

function safeAmount(value: MerchantOperation["amount_mru"]): number {
  const amount = Number(value ?? 0);
  return Number.isFinite(amount) && amount > 0 ? amount : 0;
}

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
    const amount = safeAmount(operation.amount_mru);
    totalValueMru += amount;
    if (operation.status === "completed") {
      completedCount += 1;
      completedValueMru += amount;
    } else if (PENDING_STATUSES.has(operation.status)) {
      pendingCount += 1;
      pendingValueMru += amount;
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

export function buildMerchantAnalyticsDetail(
  operations: readonly MerchantOperation[],
  periodDays: number,
  now = new Date(),
): MerchantAnalyticsDetail {
  const summary = summarizeMerchantOperations(operations);
  const values = operations
    .map((item) => safeAmount(item.amount_mru))
    .filter((value) => value > 0)
    .sort((a, b) => a - b);
  const middle = Math.floor(values.length / 2);
  const medianOperationMru = values.length
    ? values.length % 2
      ? (values[middle] ?? 0)
      : ((values[middle - 1] ?? 0) + (values[middle] ?? 0)) / 2
    : 0;
  const dailyMap = new Map<
    string,
    { day: string; count: number; completed: number; cancelled: number; valueMru: number }
  >();
  const weekdayStats = WEEKDAYS.map((day) => ({ day, count: 0, valueMru: 0 }));
  const hourlyStats = Array.from({ length: 24 }, () => 0);
  let underTwoDays = 0;
  let twoToSevenDays = 0;
  let overSevenDays = 0;

  for (const operation of operations) {
    if (!operation.created_at) continue;
    const date = new Date(operation.created_at);
    if (!Number.isFinite(date.getTime())) continue;
    const dayKey = date.toISOString().slice(0, 10);
    const day = dailyMap.get(dayKey) ?? {
      day: dayKey,
      count: 0,
      completed: 0,
      cancelled: 0,
      valueMru: 0,
    };
    const amount = safeAmount(operation.amount_mru);
    day.count += 1;
    day.valueMru += amount;
    if (operation.status === "completed") day.completed += 1;
    if (operation.status === "cancelled") day.cancelled += 1;
    dailyMap.set(dayKey, day);
    const weekday = weekdayStats[date.getUTCDay()];
    if (weekday) {
      weekday.count += 1;
      weekday.valueMru += amount;
    }
    const hour = date.getUTCHours();
    hourlyStats[hour] = (hourlyStats[hour] ?? 0) + 1;

    if (PENDING_STATUSES.has(operation.status)) {
      const ageDays = Math.max(0, (now.getTime() - date.getTime()) / 86_400_000);
      if (ageDays < 2) underTwoDays += 1;
      else if (ageDays <= 7) twoToSevenDays += 1;
      else overSevenDays += 1;
    }
  }

  const dailyTrend = [...dailyMap.values()].sort((a, b) => a.day.localeCompare(b.day));
  const amounts = operations
    .map((item) => safeAmount(item.amount_mru))
    .filter((value) => value > 0);
  const latestOperationAt = operations.find((item) => item.created_at)?.created_at ?? null;
  const recentOperations = operations.slice(0, 5).map((item) => ({
    status: item.status,
    amountMru: safeAmount(item.amount_mru),
    createdAt: item.created_at ?? null,
  }));
  const recommendations: string[] = [];
  if (summary.pendingCount > 0) {
    recommendations.push(`تابع ${summary.pendingCount} عملية معلقة لتسريع إتمامها.`);
  }
  if (overSevenDays > 0) {
    recommendations.push(`راجع ${overSevenDays} عملية معلقة تجاوزت 7 أيام.`);
  }
  if (summary.cancellationRate >= 15 && summary.operationCount >= 5) {
    recommendations.push("راجع أسباب الإلغاء وشروط التأكيد قبل قبول الطلب.");
  }
  if (summary.completionRate >= 80 && summary.completedCount >= 5) {
    recommendations.push("معدل الإتمام جيد؛ اختبر زيادة الظهور أو الطاقة التشغيلية تدريجياً.");
  }
  if (!recommendations.length) {
    recommendations.push("واصل تسجيل العمليات وتحديث حالاتها للحصول على توصيات أدق.");
  }

  return {
    ...summary,
    medianOperationMru,
    largestOperationMru: amounts.length ? Math.max(...amounts) : 0,
    smallestOperationMru: amounts.length ? Math.min(...amounts) : 0,
    averageDailyOperations: summary.operationCount / Math.max(periodDays, 1),
    dailyTrend,
    weekdayStats,
    hourlyStats,
    aging: { underTwoDays, twoToSevenDays, overSevenDays },
    latestOperationAt,
    recentOperations,
    recommendations,
  };
}

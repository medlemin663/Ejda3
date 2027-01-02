export type StockReplenishmentInput = {
  averageDailySales: number;
  currentStock: number;
  incomingStock?: number;
  leadTimeDays: number;
  safetyStockDays: number;
  packSize?: number;
  unitCostMru: number;
  budgetMru?: number | null;
};

export type StockReplenishmentPlan = {
  targetStock: number;
  unroundedNeed: number;
  recommendedQuantity: number;
  estimatedCostMru: number;
  budgetLimited: boolean;
  unfundedQuantity: number;
  daysOfCover: number | null;
};

function isFiniteNonNegative(value: number): boolean {
  return Number.isFinite(value) && value >= 0;
}

/**
 * Creates a conservative purchase suggestion. It never places an order or
 * changes inventory; the merchant remains responsible for reviewing it.
 */
export function planStockReplenishment(input: StockReplenishmentInput): StockReplenishmentPlan {
  const {
    averageDailySales,
    currentStock,
    incomingStock = 0,
    leadTimeDays,
    safetyStockDays,
    packSize = 1,
    unitCostMru,
    budgetMru = null,
  } = input;

  const quantities = [
    averageDailySales,
    currentStock,
    incomingStock,
    leadTimeDays,
    safetyStockDays,
  ];
  if (!quantities.every(isFiniteNonNegative)) {
    throw new Error("أدخل قيماً رقمية غير سالبة وصحيحة");
  }
  if (!Number.isInteger(currentStock) || !Number.isInteger(incomingStock)) {
    throw new Error("يجب أن تكون كميات المخزون أعداداً صحيحة");
  }
  if (!Number.isInteger(packSize) || packSize <= 0) {
    throw new Error("حجم العبوة يجب أن يكون عدداً صحيحاً موجباً");
  }
  if (!Number.isFinite(unitCostMru) || unitCostMru <= 0) {
    throw new Error("تكلفة الوحدة يجب أن تكون أكبر من صفر");
  }
  if (budgetMru !== null && !isFiniteNonNegative(budgetMru)) {
    throw new Error("الميزانية يجب أن تكون قيمة غير سالبة");
  }

  const targetStock = Math.ceil(averageDailySales * (leadTimeDays + safetyStockDays));
  const unroundedNeed = Math.max(0, targetStock - currentStock - incomingStock);
  const packRoundedNeed = Math.ceil(unroundedNeed / packSize) * packSize;
  let recommendedQuantity = packRoundedNeed;
  let budgetLimited = false;

  if (budgetMru !== null) {
    const affordableUnits = Math.floor(budgetMru / unitCostMru);
    const affordablePackQuantity = Math.floor(affordableUnits / packSize) * packSize;
    if (affordablePackQuantity < recommendedQuantity) {
      recommendedQuantity = affordablePackQuantity;
      budgetLimited = true;
    }
  }

  const estimatedCostMru = recommendedQuantity * unitCostMru;
  const unfundedQuantity = Math.max(0, packRoundedNeed - recommendedQuantity);
  const daysOfCover =
    averageDailySales > 0 ? (currentStock + incomingStock) / averageDailySales : null;

  return {
    targetStock,
    unroundedNeed,
    recommendedQuantity,
    estimatedCostMru,
    budgetLimited,
    unfundedQuantity,
    daysOfCover,
  };
}

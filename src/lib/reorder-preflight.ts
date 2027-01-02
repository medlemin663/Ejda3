export type PreviousOrderLine = {
  productId: string;
  productName: string;
  quantity: number;
  unitPriceMru: number;
};

export type LiveReorderProduct = {
  id: string;
  name: string;
  priceMru: number;
  stock: number;
  active: boolean;
};

export type ReorderLineAssessment = {
  productId: string;
  productName: string;
  requestedQuantity: number;
  availableQuantity: number;
  previousUnitPriceMru: number;
  currentUnitPriceMru: number | null;
  priceChanged: boolean;
  status: "ready" | "price_changed" | "partially_available" | "unavailable" | "invalid";
  reason: string | null;
};

/**
 * Compares a previous order with a freshly fetched catalog snapshot.
 * It never silently treats a changed price or reduced stock as an approved reorder.
 */
export function assessReorder(
  previousLines: readonly PreviousOrderLine[],
  liveProducts: readonly LiveReorderProduct[],
): ReorderLineAssessment[] {
  const liveById = new Map(liveProducts.map((product) => [product.id, product]));

  return previousLines.map((line) => {
    const base = {
      productId: line.productId,
      productName: line.productName,
      requestedQuantity: line.quantity,
      previousUnitPriceMru: line.unitPriceMru,
    };
    if (
      !line.productId ||
      !Number.isSafeInteger(line.quantity) ||
      line.quantity < 1 ||
      !Number.isFinite(line.unitPriceMru) ||
      line.unitPriceMru < 0
    ) {
      return {
        ...base,
        availableQuantity: 0,
        currentUnitPriceMru: null,
        priceChanged: false,
        status: "invalid",
        reason: "بيانات عنصر الطلب السابق غير صالحة",
      };
    }

    const current = liveById.get(line.productId);
    if (
      !current ||
      !current.active ||
      !Number.isFinite(current.priceMru) ||
      current.priceMru < 0 ||
      !Number.isSafeInteger(current.stock) ||
      current.stock < 0
    ) {
      return {
        ...base,
        availableQuantity: 0,
        currentUnitPriceMru: current && Number.isFinite(current.priceMru) ? current.priceMru : null,
        priceChanged: false,
        status: "unavailable",
        reason: "المنتج لم يعد متاحاً أو أن بياناته الحالية غير صالحة",
      };
    }

    const availableQuantity = Math.min(line.quantity, current.stock);
    const priceChanged = current.priceMru !== line.unitPriceMru;
    const status =
      availableQuantity === 0
        ? "unavailable"
        : availableQuantity < line.quantity
          ? "partially_available"
          : priceChanged
            ? "price_changed"
            : "ready";

    return {
      ...base,
      availableQuantity,
      currentUnitPriceMru: current.priceMru,
      priceChanged,
      status,
      reason:
        status === "unavailable"
          ? "الكمية غير متوفرة حالياً"
          : status === "partially_available"
            ? "المخزون الحالي أقل من الكمية في الطلب السابق"
            : priceChanged
              ? "تغير سعر المنتج؛ راجع السعر الجديد قبل المتابعة"
              : null,
    };
  });
}

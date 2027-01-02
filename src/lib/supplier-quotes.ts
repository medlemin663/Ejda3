export type SupplierQuote = {
  supplierId: string;
  supplierName: string;
  unitPriceMru: number;
  transportCostMru?: number;
  otherCostsMru?: number;
  minimumOrderQuantity?: number;
  availableQuantity: number;
  leadTimeDays: number;
  reliabilityPercent: number;
};

export type SupplierQuoteAssessment = {
  supplierId: string;
  supplierName: string;
  feasible: boolean;
  orderedQuantity: number;
  excessQuantity: number;
  totalCostMru: number;
  landedUnitCostMru: number | null;
  leadTimeDays: number;
  reliabilityPercent: number;
  reasons: string[];
};

export type SupplierComparison = {
  requestedQuantity: number;
  rankedQuotes: SupplierQuoteAssessment[];
  bestValueSupplierId: string | null;
};

const validNonNegative = (value: number) => Number.isFinite(value) && value >= 0;

/**
 * Compares supplier offers by total landed cost for the requested quantity.
 * It is advisory only: it does not contact suppliers or place purchase orders.
 */
export function compareSupplierQuotes(
  requestedQuantity: number,
  quotes: readonly SupplierQuote[],
): SupplierComparison {
  if (!Number.isInteger(requestedQuantity) || requestedQuantity <= 0) {
    throw new Error("الكمية المطلوبة يجب أن تكون عدداً صحيحاً موجباً");
  }
  if (quotes.length === 0) {
    return { requestedQuantity, rankedQuotes: [], bestValueSupplierId: null };
  }

  const seen = new Set<string>();
  const rankedQuotes = quotes.map((quote): SupplierQuoteAssessment => {
    const {
      supplierId,
      supplierName,
      unitPriceMru,
      transportCostMru = 0,
      otherCostsMru = 0,
      minimumOrderQuantity = 1,
      availableQuantity,
      leadTimeDays,
      reliabilityPercent,
    } = quote;
    if (!supplierId.trim() || !supplierName.trim() || seen.has(supplierId)) {
      throw new Error("بيانات المورد ناقصة أو معرف المورد مكرر");
    }
    seen.add(supplierId);
    if (![unitPriceMru, transportCostMru, otherCostsMru, leadTimeDays].every(validNonNegative)) {
      throw new Error("التكاليف ومدة التوريد يجب أن تكون قيماً غير سالبة وصحيحة");
    }
    if (unitPriceMru <= 0 || !Number.isInteger(availableQuantity) || availableQuantity < 0) {
      throw new Error("سعر الوحدة يجب أن يكون موجباً والمخزون المتاح عدداً صحيحاً غير سالب");
    }
    if (!Number.isInteger(minimumOrderQuantity) || minimumOrderQuantity <= 0) {
      throw new Error("الحد الأدنى للطلب يجب أن يكون عدداً صحيحاً موجباً");
    }
    if (
      !Number.isFinite(reliabilityPercent) ||
      reliabilityPercent < 0 ||
      reliabilityPercent > 100
    ) {
      throw new Error("موثوقية المورد يجب أن تكون بين 0 و100");
    }

    const orderedQuantity = Math.max(requestedQuantity, minimumOrderQuantity);
    const reasons: string[] = [];
    if (availableQuantity < orderedQuantity) {
      reasons.push("الكمية المتاحة أقل من الكمية المطلوبة للشراء");
    }
    if (reliabilityPercent < 70) {
      reasons.push("موثوقية المورد منخفضة");
    }
    const feasible = availableQuantity >= orderedQuantity;
    const totalCostMru = feasible
      ? orderedQuantity * unitPriceMru + transportCostMru + otherCostsMru
      : 0;
    return {
      supplierId,
      supplierName,
      feasible,
      orderedQuantity,
      excessQuantity: Math.max(0, orderedQuantity - requestedQuantity),
      totalCostMru,
      landedUnitCostMru: feasible ? totalCostMru / requestedQuantity : null,
      leadTimeDays,
      reliabilityPercent,
      reasons,
    };
  });

  rankedQuotes.sort((a, b) => {
    if (a.feasible !== b.feasible) return a.feasible ? -1 : 1;
    if (!a.feasible) return a.supplierName.localeCompare(b.supplierName);
    return (
      (a.landedUnitCostMru ?? Infinity) - (b.landedUnitCostMru ?? Infinity) ||
      a.leadTimeDays - b.leadTimeDays ||
      b.reliabilityPercent - a.reliabilityPercent ||
      a.supplierName.localeCompare(b.supplierName)
    );
  });

  return {
    requestedQuantity,
    rankedQuotes,
    bestValueSupplierId: rankedQuotes.find((quote) => quote.feasible)?.supplierId ?? null,
  };
}

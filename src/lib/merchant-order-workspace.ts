/**
 * Batch 2 — Merchant order workspace helpers (studio inbox).
 *
 * Pure filters and transition rules for merchant-facing order/operations lists.
 * Actual mutations must continue to go through server RPCs (e.g. transition_operation)
 * with RLS and business ownership checks. No payment simulation.
 */

export const operationStatusLabels = {
  created: "أُنشئ",
  pending: "قيد الانتظار",
  confirmed: "مؤكد",
  paid: "مدفوع",
  in_progress: "قيد التنفيذ",
  completed: "مكتمل",
  cancelled: "ملغى",
  refunded: "مسترد",
  disputed: "نزاع",
} as const;

export type OperationStatus = keyof typeof operationStatusLabels;

export type MerchantOrderRow = {
  id: string;
  reference: string;
  operationType: "order" | "appointment" | "rental" | "trip";
  status: OperationStatus;
  amountMru: number;
  createdAt: string;
  businessId: string;
  businessName?: string | null;
};

export type ProductStockRow = {
  id: string;
  name: string;
  stock: number;
  isActive: boolean;
  storeId: string;
  storeName?: string | null;
};

export type OrderInboxFilter = {
  status?: OperationStatus | "all" | "open";
  operationType?: MerchantOrderRow["operationType"] | "all";
  search?: string;
  businessId?: string | null;
};

const openStatuses: readonly OperationStatus[] = [
  "created",
  "pending",
  "confirmed",
  "paid",
  "in_progress",
];

/** Merchant-facing transitions for marketplace orders (subset of full state machine). */
const merchantOrderTransitions: Record<OperationStatus, readonly OperationStatus[]> = {
  created: ["pending", "confirmed", "cancelled"],
  pending: ["confirmed", "cancelled"],
  confirmed: ["in_progress", "completed", "cancelled"],
  paid: ["in_progress", "completed", "cancelled"],
  in_progress: ["completed", "cancelled"],
  completed: [],
  cancelled: [],
  refunded: [],
  disputed: ["completed", "cancelled"],
};

export function canMerchantTransitionOrder(
  current: OperationStatus,
  next: OperationStatus,
): boolean {
  return merchantOrderTransitions[current].includes(next);
}

export function getMerchantAllowedOrderTransitions(
  current: OperationStatus,
): readonly OperationStatus[] {
  return merchantOrderTransitions[current];
}

export function filterMerchantOrders(
  rows: readonly MerchantOrderRow[],
  filter: OrderInboxFilter = {},
): MerchantOrderRow[] {
  const search = filter.search?.trim().toLocaleLowerCase() ?? "";
  return rows.filter((row) => {
    if (filter.businessId && row.businessId !== filter.businessId) return false;
    if (filter.operationType && filter.operationType !== "all") {
      if (row.operationType !== filter.operationType) return false;
    }
    if (filter.status && filter.status !== "all") {
      if (filter.status === "open") {
        if (!openStatuses.includes(row.status)) return false;
      } else if (row.status !== filter.status) {
        return false;
      }
    }
    if (search) {
      const haystack = `${row.reference} ${row.businessName ?? ""} ${row.operationType} ${row.status}`
        .toLocaleLowerCase();
      if (!haystack.includes(search)) return false;
    }
    return true;
  });
}

export function countOrdersByStatus(
  rows: readonly MerchantOrderRow[],
): Record<OperationStatus | "open" | "all", number> {
  const counts = {
    all: rows.length,
    open: 0,
    created: 0,
    pending: 0,
    confirmed: 0,
    paid: 0,
    in_progress: 0,
    completed: 0,
    cancelled: 0,
    refunded: 0,
    disputed: 0,
  } satisfies Record<OperationStatus | "open" | "all", number>;

  for (const row of rows) {
    counts[row.status] += 1;
    if (openStatuses.includes(row.status)) counts.open += 1;
  }
  return counts;
}

export type LowStockAlert = {
  productId: string;
  name: string;
  stock: number;
  storeName: string | null;
  severity: "out" | "critical" | "low";
};

/** Default thresholds: 0 = out, 1–2 = critical, 3–5 = low (active products only). */
export function buildLowStockAlerts(
  products: readonly ProductStockRow[],
  options?: { criticalAt?: number; lowAt?: number },
): LowStockAlert[] {
  const criticalAt = options?.criticalAt ?? 2;
  const lowAt = options?.lowAt ?? 5;
  const alerts: LowStockAlert[] = [];

  for (const product of products) {
    if (!product.isActive) continue;
    if (product.stock < 0) continue; // schema should forbid; ignore corrupt client data
    let severity: LowStockAlert["severity"] | null = null;
    if (product.stock === 0) severity = "out";
    else if (product.stock <= criticalAt) severity = "critical";
    else if (product.stock <= lowAt) severity = "low";
    if (!severity) continue;
    alerts.push({
      productId: product.id,
      name: product.name,
      stock: product.stock,
      storeName: product.storeName ?? null,
      severity,
    });
  }

  return alerts.sort((a, b) => a.stock - b.stock || a.name.localeCompare(b.name, "ar"));
}

export function summarizeMerchantWorkspace(
  orders: readonly MerchantOrderRow[],
  products: readonly ProductStockRow[],
) {
  return {
    statusCounts: countOrdersByStatus(orders),
    openOrders: filterMerchantOrders(orders, { status: "open" }),
    lowStock: buildLowStockAlerts(products),
  };
}

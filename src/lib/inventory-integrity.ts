/**
 * Batch 1 — Inventory integrity contracts (client/server shared rules).
 *
 * Existing DB already enforces products.stock >= 0 and GiST exclusion on
 * appointments/rentals, plus unique active seat per trip. These helpers define
 * the *intended* atomic order + stock semantics before a production RPC exists.
 *
 * This module does NOT write to the database and does NOT simulate payment.
 */

export type OrderLineInput = {
  productId: string;
  quantity: number;
  unitPriceMru: number;
};

export type StockSnapshot = {
  productId: string;
  stock: number;
  isActive: boolean;
};

export type InventoryIntegrityIssue =
  | "empty_cart"
  | "invalid_product_id"
  | "invalid_quantity"
  | "invalid_unit_price"
  | "duplicate_product_line"
  | "product_inactive"
  | "insufficient_stock"
  | "missing_stock_row"
  | "invalid_idempotency_key";

export type ReserveStockPlan = {
  productId: string;
  quantity: number;
  remainingAfter: number;
};

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidIdempotencyKey(key: string | null | undefined): boolean {
  if (!key) return false;
  const trimmed = key.trim();
  return trimmed.length >= 8 && trimmed.length <= 64 && /^[\w.-]+$/.test(trimmed);
}

export function validateOrderLines(lines: readonly OrderLineInput[]): InventoryIntegrityIssue[] {
  const issues: InventoryIntegrityIssue[] = [];
  if (!lines.length) {
    issues.push("empty_cart");
    return issues;
  }
  const seen = new Set<string>();
  for (const line of lines) {
    if (!line.productId || !UUID_RE.test(line.productId)) issues.push("invalid_product_id");
    if (!Number.isInteger(line.quantity) || line.quantity < 1 || line.quantity > 999) {
      issues.push("invalid_quantity");
    }
    if (!Number.isFinite(line.unitPriceMru) || line.unitPriceMru < 0) {
      issues.push("invalid_unit_price");
    }
    if (line.productId && seen.has(line.productId)) issues.push("duplicate_product_line");
    if (line.productId) seen.add(line.productId);
  }
  return [...new Set(issues)];
}

/**
 * Pure planning step: given current stock rows, compute deductions or return issues.
 * A real create_order RPC must perform the same checks inside one DB transaction
 * and write inventory_movements (not yet present in production schema).
 */
export function planStockReservation(
  lines: readonly OrderLineInput[],
  stockRows: readonly StockSnapshot[],
  idempotencyKey?: string | null,
): { ok: true; plan: ReserveStockPlan[] } | { ok: false; issues: InventoryIntegrityIssue[] } {
  const lineIssues = validateOrderLines(lines);
  if (idempotencyKey !== undefined && idempotencyKey !== null && !isValidIdempotencyKey(idempotencyKey)) {
    lineIssues.push("invalid_idempotency_key");
  }
  if (lineIssues.length) return { ok: false, issues: lineIssues };

  const byId = new Map(stockRows.map((row) => [row.productId, row]));
  const plan: ReserveStockPlan[] = [];
  const issues: InventoryIntegrityIssue[] = [];

  for (const line of lines) {
    const row = byId.get(line.productId);
    if (!row) {
      issues.push("missing_stock_row");
      continue;
    }
    if (!row.isActive) {
      issues.push("product_inactive");
      continue;
    }
    if (row.stock < line.quantity) {
      issues.push("insufficient_stock");
      continue;
    }
    plan.push({
      productId: line.productId,
      quantity: line.quantity,
      remainingAfter: row.stock - line.quantity,
    });
  }

  if (issues.length) return { ok: false, issues: [...new Set(issues)] };
  return { ok: true, plan };
}

export function computeOrderTotalMru(lines: readonly OrderLineInput[]): number {
  return lines.reduce((sum, line) => sum + line.unitPriceMru * line.quantity, 0);
}

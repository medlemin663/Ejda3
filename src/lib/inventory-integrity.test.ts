import { describe, expect, it } from "vitest";
import {
  computeOrderTotalMru,
  isValidIdempotencyKey,
  planStockReservation,
  validateOrderLines,
} from "./inventory-integrity";

const productA = "11111111-1111-4111-8111-111111111111";
const productB = "22222222-2222-4222-8222-222222222222";

const lines = [
  { productId: productA, quantity: 2, unitPriceMru: 100 },
  { productId: productB, quantity: 1, unitPriceMru: 50 },
];

describe("inventory integrity", () => {
  it("validates well-formed order lines", () => {
    expect(validateOrderLines(lines)).toEqual([]);
  });

  it("rejects empty cart, bad ids, quantities, prices and duplicates", () => {
    expect(validateOrderLines([])).toEqual(["empty_cart"]);
    expect(
      validateOrderLines([
        { productId: "not-a-uuid", quantity: 0, unitPriceMru: -1 },
        { productId: "not-a-uuid", quantity: 1, unitPriceMru: 1 },
      ]),
    ).toEqual(
      expect.arrayContaining([
        "invalid_product_id",
        "invalid_quantity",
        "invalid_unit_price",
        "duplicate_product_line",
      ]),
    );
  });

  it("plans reservation when stock is sufficient", () => {
    const result = planStockReservation(lines, [
      { productId: productA, stock: 5, isActive: true },
      { productId: productB, stock: 1, isActive: true },
    ]);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.plan).toEqual([
        { productId: productA, quantity: 2, remainingAfter: 3 },
        { productId: productB, quantity: 1, remainingAfter: 0 },
      ]);
    }
  });

  it("fails on inactive product, missing row or insufficient stock", () => {
    expect(
      planStockReservation(lines, [
        { productId: productA, stock: 1, isActive: true },
        { productId: productB, stock: 10, isActive: false },
      ]).ok,
    ).toBe(false);

    const missing = planStockReservation(lines, [
      { productId: productA, stock: 10, isActive: true },
    ]);
    expect(missing.ok).toBe(false);
    if (!missing.ok) expect(missing.issues).toContain("missing_stock_row");
  });

  it("validates idempotency keys and totals", () => {
    expect(isValidIdempotencyKey("order-abc-123")).toBe(true);
    expect(isValidIdempotencyKey("")).toBe(false);
    expect(isValidIdempotencyKey("bad key")).toBe(false);
    expect(computeOrderTotalMru(lines)).toBe(250);
  });
});

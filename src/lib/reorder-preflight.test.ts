import { describe, expect, it } from "vitest";
import { assessReorder } from "./reorder-preflight";

const firstOldLine = { productId: "a", productName: "تمر", quantity: 3, unitPriceMru: 100 };

const oldLines = [
  firstOldLine,
  { productId: "b", productName: "أرز", quantity: 2, unitPriceMru: 200 },
  { productId: "c", productName: "زيت", quantity: 1, unitPriceMru: 300 },
];

describe("customer reorder preflight", () => {
  it("marks unchanged products ready", () => {
    const result = assessReorder(
      [firstOldLine],
      [{ id: "a", name: "تمر", priceMru: 100, stock: 5, active: true }],
    );
    expect(result[0]).toMatchObject({
      availableQuantity: 3,
      priceChanged: false,
      status: "ready",
      reason: null,
    });
  });

  it("requires review when the live price changed", () => {
    const result = assessReorder(
      [firstOldLine],
      [{ id: "a", name: "تمر", priceMru: 120, stock: 5, active: true }],
    );
    expect(result[0]).toMatchObject({
      currentUnitPriceMru: 120,
      priceChanged: true,
      status: "price_changed",
    });
  });

  it("caps suggested quantity to current stock without silently restoring the old quantity", () => {
    const result = assessReorder(
      [firstOldLine],
      [{ id: "a", name: "تمر", priceMru: 100, stock: 2, active: true }],
    );
    expect(result[0]).toMatchObject({
      requestedQuantity: 3,
      availableQuantity: 2,
      status: "partially_available",
    });
  });

  it("marks missing, inactive, and zero-stock products unavailable", () => {
    const result = assessReorder(oldLines, [
      { id: "b", name: "أرز", priceMru: 200, stock: 2, active: false },
      { id: "c", name: "زيت", priceMru: 300, stock: 0, active: true },
    ]);
    expect(result.map((line) => line.status)).toEqual([
      "unavailable",
      "unavailable",
      "unavailable",
    ]);
  });

  it("rejects malformed historical quantities and prices", () => {
    const result = assessReorder(
      [
        { productId: "a", productName: "تمر", quantity: 0, unitPriceMru: 100 },
        { productId: "b", productName: "أرز", quantity: 2, unitPriceMru: Number.NaN },
      ],
      [],
    );
    expect(result.map((line) => line.status)).toEqual(["invalid", "invalid"]);
  });

  it("preserves previous lines order and evaluates each item independently", () => {
    const result = assessReorder(oldLines, [
      { id: "a", name: "تمر", priceMru: 100, stock: 3, active: true },
      { id: "b", name: "أرز", priceMru: 250, stock: 2, active: true },
      { id: "c", name: "زيت", priceMru: 300, stock: 1, active: true },
    ]);
    expect(result.map((line) => line.productId)).toEqual(["a", "b", "c"]);
    expect(result.map((line) => line.status)).toEqual(["ready", "price_changed", "ready"]);
  });
});

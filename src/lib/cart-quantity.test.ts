import { describe, expect, it } from "vitest";
import { updateCartQuantity } from "./cart-quantity";

const items = [
  { id: "p1", name: "منتج", price: 100, quantity: 1, stock: 4 },
  { id: "p2", name: "منتج آخر", price: 50, quantity: 2, stock: 2 },
];

describe("updateCartQuantity", () => {
  it("removes a line when decrementing its final unit", () => {
    expect(updateCartQuantity(items, "p1", -1).map((item) => item.id)).toEqual(["p2"]);
  });

  it("decrements quantities above one", () => {
    expect(updateCartQuantity(items, "p2", -1)[1]?.quantity).toBe(1);
  });

  it("does not exceed available stock", () => {
    expect(updateCartQuantity(items, "p2", 1)[1]?.quantity).toBe(2);
  });

  it("leaves unrelated lines unchanged for an unknown product", () => {
    expect(updateCartQuantity(items, "missing", -1)).toEqual(items);
  });
});

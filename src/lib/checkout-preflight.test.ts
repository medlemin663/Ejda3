import { describe, expect, it } from "vitest";
import { reconcileCheckoutCart } from "./checkout-preflight";

const cart = [{ id: "p1", price: 100, quantity: 2, stock: 5 }];
const live = [{ id: "p1", price_mru: "100", stock: 4, store_id: "s1" }];

describe("checkout live catalog preflight", () => {
  it("accepts unchanged prices and sufficient live stock", () => {
    expect(reconcileCheckoutCart(cart, live, "s1")).toEqual({ ok: true, lines: cart });
  });

  it("blocks checkout and refreshes the line when the price changed", () => {
    const result = reconcileCheckoutCart(cart, [{ ...live[0], price_mru: 125 }], "s1");
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toBe("price_changed");
      expect(result.lines[0]?.price).toBe(125);
    }
  });

  it("blocks checkout when current stock is below requested quantity", () => {
    const result = reconcileCheckoutCart(cart, [{ ...live[0], stock: 1 }], "s1");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe("insufficient_stock");
  });

  it("rejects missing products and products belonging to another store", () => {
    expect(reconcileCheckoutCart(cart, [], "s1")).toMatchObject({
      ok: false,
      reason: "missing_product",
    });
    expect(
      reconcileCheckoutCart(cart, [{ ...live[0], store_id: "s2" }], "s1"),
    ).toMatchObject({ ok: false, reason: "missing_product" });
  });

  it("rejects malformed live stock and duplicate product snapshots", () => {
    expect(
      reconcileCheckoutCart(cart, [{ ...live[0], stock: -1 }], "s1"),
    ).toMatchObject({ ok: false, reason: "invalid_snapshot" });
    expect(
      reconcileCheckoutCart(cart, [...live, live[0]], "s1"),
    ).toMatchObject({ ok: false, reason: "invalid_snapshot" });
  });

  it("rejects duplicate cart lines before checkout", () => {
    expect(
      reconcileCheckoutCart([...cart, ...cart], live, "s1"),
    ).toMatchObject({ ok: false, reason: "invalid_snapshot" });
  });
});

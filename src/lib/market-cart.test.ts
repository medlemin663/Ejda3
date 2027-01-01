import { describe, expect, it } from "vitest";
import {
  restoreMarketCart,
  serializeMarketCart,
  type PersistedMarketCart,
} from "./market-cart";

const cart: PersistedMarketCart = {
  version: 1,
  storeId: "store-1",
  storeName: "متجر الاختبار",
  items: [{ id: "product-1", name: "منتج", price: 120, quantity: 2, stock: 5 }],
};

describe("market cart persistence", () => {
  it("round-trips a valid single-store cart", () => {
    expect(restoreMarketCart(serializeMarketCart(cart))).toEqual(cart);
  });

  it("rejects malformed JSON and unsupported versions", () => {
    expect(restoreMarketCart("{")).toBeNull();
    expect(restoreMarketCart(JSON.stringify({ ...cart, version: 2 }))).toBeNull();
  });

  it("rejects carts with no store or duplicate product identifiers", () => {
    expect(restoreMarketCart(JSON.stringify({ ...cart, storeId: null }))).toBeNull();
    expect(
      restoreMarketCart(
        JSON.stringify({ ...cart, items: [...cart.items, ...cart.items] }),
      ),
    ).toBeNull();
  });

  it("drops invalid lines and refuses an empty result", () => {
    expect(
      restoreMarketCart(JSON.stringify({ ...cart, items: [{ ...cart.items[0], quantity: 0 }] })),
    ).toBeNull();
  });

  it("does not restore quantities above the recorded stock", () => {
    expect(
      restoreMarketCart(
        JSON.stringify({
          ...cart,
          items: [{ ...cart.items[0], quantity: 6, stock: 5 }],
        }),
      ),
    ).toBeNull();
  });

  it("clears store metadata when serializing an empty cart", () => {
    expect(
      JSON.parse(serializeMarketCart({ ...cart, items: [] })),
    ).toEqual({ version: 1, storeId: null, storeName: null, items: [] });
  });
});

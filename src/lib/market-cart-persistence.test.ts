import { beforeEach, describe, expect, it } from "vitest";
import {
  clearMarketCart,
  marketCartStorageKey,
  mergeMarketCarts,
  readMarketCart,
  writeMarketCart,
} from "./market-cart-persistence";

const storeId = "11111111-1111-4111-8111-111111111111";
const productId = "22222222-2222-4222-8222-222222222222";
const item = { id: productId, name: "منتج", price: 120, stock: 5, quantity: 2 };
const cart = {
  storeId,
  storeName: "متجر التجربة",
  items: [item],
};
const KEY = marketCartStorageKey(null);
const NOW = 1_800_000_000_000;

describe("market cart persistence", () => {
  beforeEach(() => localStorage.clear());

  it("stores and restores a valid guest cart", () => {
    expect(writeMarketCart(localStorage, KEY, cart, NOW)).toBe(true);
    expect(readMarketCart(localStorage, KEY, NOW)).toEqual(cart);
  });

  it("uses separate storage keys for guests and signed-in users", () => {
    expect(marketCartStorageKey(null)).not.toBe(marketCartStorageKey("user-123"));
  });

  it("removes expired or future-dated carts", () => {
    expect(writeMarketCart(localStorage, KEY, cart, NOW - 8 * 24 * 60 * 60 * 1000)).toBe(true);
    expect(readMarketCart(localStorage, KEY, NOW)).toBeNull();
    expect(localStorage.getItem(KEY)).toBeNull();
    expect(writeMarketCart(localStorage, KEY, cart, NOW + 1000)).toBe(true);
    expect(readMarketCart(localStorage, KEY, NOW)).toBeNull();
  });

  it("rejects tampered quantities, duplicate products, and malformed IDs", () => {
    expect(
      writeMarketCart(
        localStorage,
        KEY,
        {
          ...cart,
          items: [{ ...item, quantity: 6 }],
        },
        NOW,
      ),
    ).toBe(false);
    expect(
      writeMarketCart(
        localStorage,
        KEY,
        {
          ...cart,
          items: [item, item],
        },
        NOW,
      ),
    ).toBe(false);
    localStorage.setItem(KEY, JSON.stringify({ version: 1, ...cart, savedAt: NOW, items: [{}] }));
    expect(readMarketCart(localStorage, KEY, NOW)).toBeNull();
    expect(localStorage.getItem(KEY)).toBeNull();
  });

  it("merges a guest cart into the same signed-in store without losing quantities", () => {
    const secondProduct = {
      id: "33333333-3333-4333-8333-333333333333",
      name: "منتج ثان",
      price: 80,
      stock: 4,
      quantity: 1,
    };
    const merged = mergeMarketCarts(cart, {
      ...cart,
      items: [{ ...item, quantity: 1 }, secondProduct],
    });
    expect(merged).toEqual({
      ...cart,
      items: [{ ...item, quantity: 3 }, secondProduct],
    });
  });

  it("keeps separate carts when stores differ or a merge exceeds stock", () => {
    expect(
      mergeMarketCarts(cart, { ...cart, storeId: "33333333-3333-4333-8333-333333333333" }),
    ).toBeNull();
    expect(
      mergeMarketCarts(cart, {
        ...cart,
        items: [{ ...item, quantity: 4 }],
      }),
    ).toBeNull();
  });

  it("clears a cart explicitly", () => {
    expect(writeMarketCart(localStorage, KEY, cart, NOW)).toBe(true);
    clearMarketCart(localStorage, KEY);
    expect(localStorage.getItem(KEY)).toBeNull();
  });
});

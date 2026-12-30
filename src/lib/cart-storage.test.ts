// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { loadCart, saveCart } from "./cart-storage";

const cart = {
  storeId: "s1",
  storeName: "متجر",
  items: [{ id: "p1", name: "منتج", price: 100, quantity: 2, stock: 5 }],
};

describe("cart storage", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it("restores a guest cart in the current session", () => {
    saveCart(cart);
    expect(loadCart()).toEqual(cart);
  });

  it("keeps authenticated carts isolated by user", () => {
    saveCart(cart, "user-a");
    expect(loadCart("user-a")).toEqual(cart);
    expect(loadCart("user-b")).toBeNull();
  });

  it("moves a guest cart into the signed-in user's storage", () => {
    saveCart(cart);
    expect(loadCart("user-a")).toEqual(cart);
    expect(sessionStorage.getItem("timinit:cart:v1:guest")).toBeNull();
    expect(localStorage.getItem("timinit:cart:v1:user:user-a")).not.toBeNull();
  });

  it("clears an emptied cart", () => {
    saveCart(cart, "user-a");
    saveCart({ ...cart, items: [] }, "user-a");
    expect(loadCart("user-a")).toBeNull();
  });

  it("ignores corrupt data", () => {
    sessionStorage.setItem("timinit:cart:v1:guest", "{bad");
    expect(loadCart()).toBeNull();
  });
});

import { describe, expect, it } from "vitest";
import { MAX_COMPARE_PRODUCTS, toggleComparedProduct } from "./product-comparison";

describe("toggleComparedProduct", () => {
  it("adds a product while below the comparison limit", () => {
    expect(toggleComparedProduct(["a"], "b")).toEqual(["a", "b"]);
  });

  it("removes a product already selected", () => {
    expect(toggleComparedProduct(["a", "b"], "a")).toEqual(["b"]);
  });

  it("does not exceed the maximum comparison count", () => {
    expect(MAX_COMPARE_PRODUCTS).toBe(3);
    expect(toggleComparedProduct(["a", "b", "c"], "d")).toEqual(["a", "b", "c"]);
  });

  it("ignores blank ids and invalid limits", () => {
    const current = ["a"];
    expect(toggleComparedProduct(current, " ")).toBe(current);
    expect(toggleComparedProduct(current, "b", 0)).toBe(current);
  });
});

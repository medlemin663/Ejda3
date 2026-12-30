import { describe, expect, it } from "vitest";
import { toggleRentalComparison } from "./rental-comparison";

const item = (id: string) => ({ id, name: `معدة ${id}` });

describe("rental comparison selection", () => {
  it("adds unique items while preserving the selection order", () => {
    expect(toggleRentalComparison([item("a")], item("b"))).toEqual([item("a"), item("b")]);
  });

  it("removes an already selected item", () => {
    expect(toggleRentalComparison([item("a"), item("b")], item("a"))).toEqual([item("b")]);
  });

  it("does not exceed the configured maximum", () => {
    const current = [item("a"), item("b"), item("c")];
    expect(toggleRentalComparison(current, item("d"))).toEqual(current);
  });

  it("supports a smaller valid limit and rejects invalid limits safely", () => {
    expect(toggleRentalComparison([item("a")], item("b"), 1)).toEqual([item("a")]);
    expect(toggleRentalComparison([item("a")], item("b"), 0)).toEqual([item("a")]);
  });
});

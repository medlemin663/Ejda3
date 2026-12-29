import { describe, expect, it } from "vitest";
import { formatArabicCount } from "./ejda3-ar-utils";

describe("formatArabicCount", () => {
  it("formats zero, one and two", () => {
    expect(formatArabicCount(0, "trip")).toBe("لا توجد رحلات متاحة");
    expect(formatArabicCount(1, "trip")).toBe("رحلة واحدة متاحة");
    expect(formatArabicCount(2, "trip")).toBe("رحلتان متاحتان");
  });

  it("formats few and many counts", () => {
    expect(formatArabicCount(6, "seat")).toBe("6 مقاعد متاحة");
    expect(formatArabicCount(20, "seat")).toBe("20 مقعداً متاحاً");
    expect(formatArabicCount(12, "result")).toBe("12 نتيجة ظاهرة");
  });

  it("formats cart product counts", () => {
    expect(formatArabicCount(1, "product")).toBe("منتج واحد");
    expect(formatArabicCount(2, "product")).toBe("منتجان");
    expect(formatArabicCount(4, "product")).toBe("4 منتجات");
    expect(formatArabicCount(12, "product")).toBe("12 منتجاً");
  });

  it("normalizes invalid and negative counts to zero", () => {
    expect(formatArabicCount(-3, "result")).toBe("لا توجد نتائج ظاهرة");
    expect(formatArabicCount(Number.NaN, "result")).toBe("لا توجد نتائج ظاهرة");
  });
});

import { describe, expect, it } from "vitest";
import {
  formatDate,
  formatMRU,
  formatNumber,
  getOperationLabel,
  getStatusLabel,
  toIso,
} from "@/lib/format";

describe("shared formatting helpers", () => {
  it("formats valid MRU amounts and safely handles invalid values", () => {
    expect(formatMRU(1250)).toContain("أوقية");
    expect(formatMRU(1250)).toMatch(/[0-9]/);
    expect(formatNumber(12345.6)).toContain("12");
    expect(formatMRU("not-a-number")).toBe("—");
    expect(formatMRU(Number.POSITIVE_INFINITY)).toBe("—");
  });

  it("formats valid dates and safely handles invalid dates", () => {
    expect(formatDate("2026-12-23T12:00:00.000Z")).not.toBe("—");
    expect(formatDate("2026-12-23T12:00:00.000Z")).toMatch(/[0-9]/);
    expect(formatDate("not-a-date")).toBe("—");
  });

  it("converts valid local date-time values and rejects invalid values", () => {
    expect(toIso("2026-12-23T12:00:00.000Z")).toBe("2026-12-23T12:00:00.000Z");
    expect(() => toIso("not-a-date")).toThrow("أدخل تاريخاً ووقتاً صحيحين");
    expect(() => toIso("   ")).toThrow("أدخل تاريخاً ووقتاً صحيحين");
  });

  it("provides safe labels for unknown shared operation values", () => {
    expect(getOperationLabel("order")).toBe("طلب شراء");
    expect(getOperationLabel("unknown")).toBe("عملية");
    expect(getStatusLabel("unknown")).toBe("حالة غير معروفة");
  });
});

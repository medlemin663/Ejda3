import { describe, expect, it } from "vitest";
import {
  summarizeRentalConditionReport,
  validateRentalConditionReport,
  type RentalConditionReportInput,
} from "./rental-condition-report";

const report: RentalConditionReportInput = {
  rentalId: "rental-123",
  stage: "checkout",
  inspectedAt: "2026-12-30T12:00:00.000Z",
  odometerOrUsage: "عداد 120 ساعة",
  items: [
    {
      itemKey: "engine",
      label: "المحرك",
      rating: "good",
      photoObjectPaths: ["rental/123/engine.jpg"],
    },
    { itemKey: "body", label: "الهيكل", rating: "fair", note: "خدوش بسيطة" },
  ],
  acknowledged: true,
};

describe("rental condition report contract", () => {
  it("accepts a valid checkout or return report", () => {
    expect(validateRentalConditionReport(report)).toEqual([]);
    expect(validateRentalConditionReport({ ...report, stage: "return" })).toEqual([]);
  });

  it("requires at least one item and acknowledgement", () => {
    expect(validateRentalConditionReport({ ...report, items: [], acknowledged: false })).toEqual([
      "items_required",
      "acknowledgement_required",
    ]);
  });

  it("rejects duplicate keys, invalid ratings and unsafe photo paths", () => {
    expect(
      validateRentalConditionReport({
        ...report,
        items: [
          report.items[0] ?? { itemKey: "fallback", label: "عنصر احتياطي", rating: "good" },
          {
            itemKey: "engine",
            label: "عنصر آخر",
            rating: "broken" as "good",
            photoObjectPaths: ["../x.svg"],
          },
        ],
      }),
    ).toEqual(["duplicate_item_key", "invalid_item", "photo_path_invalid"]);
  });

  it("summarizes damage and missing items without calculating financial penalties", () => {
    expect(
      summarizeRentalConditionReport([
        ...report.items,
        { itemKey: "tool", label: "أداة", rating: "damaged" },
        { itemKey: "case", label: "حافظة", rating: "missing" },
      ]),
    ).toEqual({ total: 4, good: 1, fair: 1, damaged: 1, missing: 1 });
  });
});

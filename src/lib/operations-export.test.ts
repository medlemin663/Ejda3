import { describe, expect, it } from "vitest";

import { buildOperationsCsv } from "./operations-export";

describe("buildOperationsCsv", () => {
  it("exports the provided rows with an Excel-friendly UTF-8 BOM", () => {
    const csv = buildOperationsCsv([
      {
        reference: "TIM-2026-001",
        operationType: "شراء",
        businessName: "متجر النور",
        status: "مكتمل",
        createdAt: "2026-12-30T12:00:00.000Z",
        amountMru: 1250,
      },
    ]);
    expect(csv.startsWith('"رقم المرجع"')).toBe(true);
    expect(csv).toContain('"TIM-2026-001","شراء","متجر النور","مكتمل"');
    expect(csv).toContain(',"1250"'.replace(/"/g, ""));
  });

  it("escapes quotes, commas, and line breaks in text fields", () => {
    const csv = buildOperationsCsv([
      {
        reference: 'REF,"1"',
        operationType: "خدمة",
        businessName: "متجر، فرع",
        status: "قيد التنفيذ",
        createdAt: "2026-12-30",
        amountMru: 10,
      },
    ]);
    expect(csv).toContain('"REF,""1"""');
    expect(csv).toContain('"متجر، فرع"');
  });

  it("neutralizes spreadsheet formulas in untrusted text fields", () => {
    const csv = buildOperationsCsv([
      {
        reference: "=HYPERLINK(\"https://example.invalid\")",
        operationType: "+SUM(1,1)",
        businessName: "@malicious",
        status: "-1+1",
        createdAt: "2026-12-30",
        amountMru: 0,
      },
    ]);
    expect(csv).toContain('"\'=HYPERLINK');
    expect(csv).toContain('"\'+SUM');
    expect(csv).toContain('"\'@malicious"');
    expect(csv).toContain('"\'-1+1"');
  });

  it("handles an empty history and non-finite amounts", () => {
    expect(buildOperationsCsv([]).split("\\r\\n")).toHaveLength(1);
    const csv = buildOperationsCsv([
      {
        reference: "REF-2",
        operationType: "حجز",
        businessName: "",
        status: "جديد",
        createdAt: "2026-12-30",
        amountMru: Number.POSITIVE_INFINITY,
      },
    ]);
    expect(csv.endsWith(',,""')).toBe(false);
    expect(csv.endsWith(',"2026-12-30",')).toBe(true);
  });
});

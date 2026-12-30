export type OperationsCsvRow = {
  reference: string;
  operationType: string;
  businessName: string;
  status: string;
  createdAt: string;
  amountMru: number | string | null;
};

function escapeCsvText(value: string): string {
  const firstMeaningfulCharacter = value.trimStart()[0];
  const safeValue = firstMeaningfulCharacter && "=+@-".includes(firstMeaningfulCharacter) ? `'${value}` : value;
  return `"${safeValue.replace(/"/g, '""')}"`;
}

/**
 * Builds an Excel-friendly UTF-8 CSV for the already-authorized account rows.
 * This function does not fetch data; callers must pass only the current user's
 * operations returned by the authenticated account query.
 */
export function buildOperationsCsv(rows: readonly OperationsCsvRow[]): string {
  const header = ["رقم المرجع", "نوع العملية", "النشاط", "الحالة", "التاريخ", "المبلغ (MRU)"];
  const records = rows.map((row) => {
      row.amountMru === null || row.amountMru === "" ? Number.NaN : Number(row.amountMru);
    return [
      escapeCsvText(row.reference),
      escapeCsvText(row.operationType),
      escapeCsvText(row.businessName),
      escapeCsvText(row.status),
      escapeCsvText(row.createdAt),
      Number.isFinite(amount) ? String(amount) : "",
    ].join(",");
  });
  return [header.map(escapeCsvText).join(","), ...records].join("\r\n");
}

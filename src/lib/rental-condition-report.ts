export const rentalInspectionStages = ["checkout", "return"] as const;
export type RentalInspectionStage = (typeof rentalInspectionStages)[number];
export const rentalConditionRatings = ["good", "fair", "damaged", "missing"] as const;
export type RentalConditionRating = (typeof rentalConditionRatings)[number];

export type RentalInspectionItem = {
  itemKey: string;
  label: string;
  rating: RentalConditionRating;
  note?: string | null;
  photoObjectPaths?: readonly string[];
};

export type RentalConditionReportInput = {
  rentalId: string;
  stage: RentalInspectionStage;
  inspectedAt: string;
  odometerOrUsage?: string | null;
  items: readonly RentalInspectionItem[];
  acknowledged: boolean;
};

export type RentalConditionReportIssue =
  | "rental_id_required"
  | "invalid_stage"
  | "invalid_timestamp"
  | "usage_too_long"
  | "items_required"
  | "duplicate_item_key"
  | "invalid_item"
  | "item_note_too_long"
  | "photo_path_invalid"
  | "acknowledgement_required";

function isSafePhotoPath(path: string): boolean {
  return (
    path.length <= 500 &&
    !path.startsWith("/") &&
    !path.includes("..") &&
    !path.includes("\\\\") &&
    /^[a-zA-Z0-9/_-]+\\.(jpg|jpeg|png|webp)$/i.test(path)
  );
}

/** Client-side input contract only; server must enforce rental ownership and persist the report. */
export function validateRentalConditionReport(
  input: RentalConditionReportInput,
): RentalConditionReportIssue[] {
  const issues: RentalConditionReportIssue[] = [];
  if (!input.rentalId.trim()) issues.push("rental_id_required");
  if (!rentalInspectionStages.includes(input.stage)) issues.push("invalid_stage");
  if (!input.inspectedAt || !Number.isFinite(Date.parse(input.inspectedAt))) {
    issues.push("invalid_timestamp");
  }
  if ((input.odometerOrUsage?.length ?? 0) > 120) issues.push("usage_too_long");
  if (input.items.length === 0) issues.push("items_required");
  const keys = input.items.map((item) => item.itemKey.trim());
  if (new Set(keys).size !== keys.length) issues.push("duplicate_item_key");
  for (const item of input.items) {
    if (
      !item.itemKey.trim() ||
      !item.label.trim() ||
      !rentalConditionRatings.includes(item.rating)
    ) {
      issues.push("invalid_item");
    }
    if ((item.note?.length ?? 0) > 1000) issues.push("item_note_too_long");
    if ((item.photoObjectPaths ?? []).some((path) => !isSafePhotoPath(path))) {
      issues.push("photo_path_invalid");
    }
  }
  if (!input.acknowledged) issues.push("acknowledgement_required");
  return [...new Set(issues)];
}

export function summarizeRentalConditionReport(items: readonly RentalInspectionItem[]) {
  return {
    total: items.length,
    good: items.filter((item) => item.rating === "good").length,
    fair: items.filter((item) => item.rating === "fair").length,
    damaged: items.filter((item) => item.rating === "damaged").length,
    missing: items.filter((item) => item.rating === "missing").length,
  };
}

export type ShipmentHandoffKind = "pickup" | "delivery";

export type ShipmentHandoffProofInput = {
  kind: ShipmentHandoffKind;
  occurredAt: string;
  recipientName: string;
  confirmationCode: string;
  photoObjectPath?: string | null;
  note?: string | null;
};

export type ShipmentHandoffProofIssue =
  | "invalid_kind"
  | "invalid_timestamp"
  | "recipient_name_required"
  | "confirmation_code_invalid"
  | "photo_path_invalid"
  | "note_too_long";

/**
 * Validates the client-side shape of a handoff proof. This is not an
 * authorization or OTP-verification boundary; the server must verify the
 * one-time code, shipment state, actor permission and Storage ownership.
 */
export function validateShipmentHandoffProof(
  input: ShipmentHandoffProofInput,
): ShipmentHandoffProofIssue[] {
  const issues: ShipmentHandoffProofIssue[] = [];
  if (input.kind !== "pickup" && input.kind !== "delivery") issues.push("invalid_kind");
  const timestamp = Date.parse(input.occurredAt);
  if (!input.occurredAt || !Number.isFinite(timestamp)) issues.push("invalid_timestamp");
  if (!input.recipientName.trim() || input.recipientName.trim().length > 120) {
    issues.push("recipient_name_required");
  }
  if (!/^\\d{6}$/.test(input.confirmationCode)) issues.push("confirmation_code_invalid");
  if (input.photoObjectPath) {
    const path = input.photoObjectPath.trim();
    if (
      path.length > 500 ||
      path.startsWith("/") ||
      path.includes("..") ||
      path.includes("\\\\") ||
      !/^[a-zA-Z0-9/_-]+\\.(jpg|jpeg|png|webp)$/i.test(path)
    ) {
      issues.push("photo_path_invalid");
    }
  }
  if ((input.note?.length ?? 0) > 1000) issues.push("note_too_long");
  return issues;
}

export function canRecordShipmentHandoff(
  kind: ShipmentHandoffKind,
  status: string,
): boolean {
  return kind === "pickup" ? status === "accepted" : status === "out_for_delivery";
}

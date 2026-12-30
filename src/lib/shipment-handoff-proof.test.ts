import { describe, expect, it } from "vitest";
import {
  canRecordShipmentHandoff,
  validateShipmentHandoffProof,
  type ShipmentHandoffProofInput,
} from "./shipment-handoff-proof";

const valid: ShipmentHandoffProofInput = {
  kind: "pickup",
  occurredAt: "2026-12-30T12:00:00.000Z",
  recipientName: "مندوب الناقل",
  confirmationCode: "483920",
  photoObjectPath: "shipments/abc/pickup-1.jpg",
  note: "تم استلام الطرد بحالة سليمة",
};

describe("shipment handoff proof contract", () => {
  it("accepts a well-formed proof payload", () => {
    expect(validateShipmentHandoffProof(valid)).toEqual([]);
  });

  it("requires a six-digit confirmation code and a valid timestamp", () => {
    expect(
      validateShipmentHandoffProof({ ...valid, confirmationCode: "1234", occurredAt: "invalid" }),
    ).toEqual(["invalid_timestamp", "confirmation_code_invalid"]);
  });

  it("rejects unsafe or unsupported photo object paths", () => {
    expect(
      validateShipmentHandoffProof({ ...valid, photoObjectPath: "../private/file.svg" }),
    ).toContain("photo_path_invalid");
    expect(
      validateShipmentHandoffProof({ ...valid, photoObjectPath: "/absolute/file.jpg" }),
    ).toContain("photo_path_invalid");
  });

  it("limits notes and recipient names", () => {
    expect(
      validateShipmentHandoffProof({ ...valid, recipientName: " ", note: "x".repeat(1001) }),
    ).toEqual(["recipient_name_required", "note_too_long"]);
  });

  it("only permits pickup after acceptance and delivery after out-for-delivery", () => {
    expect(canRecordShipmentHandoff("pickup", "accepted")).toBe(true);
    expect(canRecordShipmentHandoff("pickup", "in_transit")).toBe(false);
    expect(canRecordShipmentHandoff("delivery", "out_for_delivery")).toBe(true);
    expect(canRecordShipmentHandoff("delivery", "delivered")).toBe(false);
  });
});

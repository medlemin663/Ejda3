import { describe, expect, it } from "vitest";
import { validateShipmentCustodyChain, type ShipmentCustodyEvent } from "./shipment-custody";

const event = (
  id: string,
  fromPartyId: string,
  toPartyId: string,
  type: ShipmentCustodyEvent["type"] = "handoff",
  occurredAt = "2026-12-31T08:00:00.000Z",
): ShipmentCustodyEvent => ({
  id,
  shipmentId: "shipment-1",
  type,
  fromPartyId,
  toPartyId,
  occurredAt,
});

describe("shipment custody chain", () => {
  it("replays a valid multi-party chain and records the final custodian", () => {
    const result = validateShipmentCustodyChain("shipment-1", "merchant-1", [
      event("e1", "merchant-1", "driver-1"),
      event("e2", "driver-1", "hub-1", "handoff", "2026-12-31T09:00:00.000Z"),
      event("e3", "hub-1", "customer-1", "delivered", "2026-12-31T10:00:00.000Z"),
    ]);

    expect(result.valid).toBe(true);
    expect(result.currentCustodianId).toBe("customer-1");
    expect(result.delivered).toBe(true);
    expect(result.issues).toEqual([]);
  });

  it("rejects a handoff from a party that is not the current custodian", () => {
    const result = validateShipmentCustodyChain("shipment-1", "merchant-1", [
      event("e1", "driver-1", "hub-1"),
    ]);

    expect(result.valid).toBe(false);
    expect(result.issues[0]?.code).toBe("custodian_mismatch");
  });

  it("rejects duplicate IDs and events after final delivery", () => {
    const result = validateShipmentCustodyChain("shipment-1", "merchant-1", [
      event("same", "merchant-1", "customer-1", "delivered"),
      event("same", "customer-1", "driver-2"),
      event("after", "customer-1", "driver-2", "handoff", "2026-12-31T09:00:00.000Z"),
    ]);

    expect(result.issues.map((issue) => issue.code)).toEqual([
      "duplicate_event",
      "already_delivered",
    ]);
  });

  it("rejects wrong shipment, invalid timestamps, and time reversal", () => {
    const wrongShipment = {
      ...event("wrong", "merchant-1", "driver-1"),
      shipmentId: "shipment-2",
    };
    const result = validateShipmentCustodyChain("shipment-1", "merchant-1", [
      wrongShipment,
      event("bad-time", "merchant-1", "driver-1", "handoff", "not-a-date"),
      event("late", "merchant-1", "driver-1", "handoff", "2026-12-31T10:00:00.000Z"),
      event("early", "driver-1", "hub-1", "handoff", "2026-12-31T09:00:00.000Z"),
    ]);

    expect(result.issues.map((issue) => issue.code)).toEqual([
      "shipment_mismatch",
      "invalid_timestamp",
      "non_monotonic_timestamp",
    ]);
  });

  it("requires an initial custodian and rejects self-handoffs", () => {
    const missing = validateShipmentCustodyChain("shipment-1", " ", []);
    const self = validateShipmentCustodyChain("shipment-1", "merchant-1", [
      event("self", "merchant-1", "merchant-1"),
    ]);

    expect(missing.issues[0]?.code).toBe("missing_initial_custodian");
    expect(self.issues[0]?.code).toBe("same_custodian");
  });
});

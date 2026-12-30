import { describe, expect, it } from "vitest";
import { normalizeShipmentTrackingEvents } from "./transport-shipping";

describe("normalizeShipmentTrackingEvents", () => {
  it("keeps valid public status events and sorts them chronologically", () => {
    expect(
      normalizeShipmentTrackingEvents([
        { status: "in_transit", created_at: "2026-12-30T12:00:00Z" },
        { status: "awaiting_quote", created_at: "2026-12-30T10:00:00Z" },
      ]),
    ).toEqual([
      { status: "awaiting_quote", created_at: "2026-12-30T10:00:00Z" },
      { status: "in_transit", created_at: "2026-12-30T12:00:00Z" },
    ]);
  });

  it("drops unknown statuses, malformed dates, and malformed records", () => {
    expect(
      normalizeShipmentTrackingEvents([
        { status: "unknown", created_at: "2026-12-30T12:00:00Z" },
        { status: "in_transit", created_at: "not-a-date" },
        null,
        "private",
      ]),
    ).toEqual([]);
  });

  it("returns an empty list for missing or non-array payloads", () => {
    expect(normalizeShipmentTrackingEvents(null)).toEqual([]);
    expect(normalizeShipmentTrackingEvents({ events: [] })).toEqual([]);
  });
});

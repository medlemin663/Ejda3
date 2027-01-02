import { describe, expect, it } from "vitest";
import {
  summarizeShipmentStops,
  validateMultiDestinationShipment,
} from "./shipment-multi-destination";

const secondStop = { city: "أطار", address: "وسط المدينة", recipientName: "محمد" };
const validInput = {
  originCity: "نواكشوط",
  originAddress: "الميناء",
  stops: [
    { city: "أكجوجت", address: "السوق" },
    secondStop,
  ],
  pickupDate: "2027-01-05",
  note: "تسليم بالترتيب المحدد",
};

describe("multi-destination shipment contract", () => {
  it("accepts two or more complete ordered stops", () => {
    expect(validateMultiDestinationShipment(validInput, "2027-01-01")).toEqual([]);
  });

  it("rejects missing origin, too many stops, duplicate stops and past dates", () => {
    expect(
      validateMultiDestinationShipment(
        {
          ...validInput,
          originAddress: " ",
          stops: [
            { city: "أطار", address: "السوق" },
            { city: "أطار", address: "السوق" },
            ...Array.from({ length: 9 }, (_, index) => ({
              city: `مدينة ${index}`,
              address: "مركز",
            })),
          ],
          pickupDate: "2026-12-01",
        },
        "2027-01-01",
      ),
    ).toEqual([
      "missing_origin",
      "invalid_stop_count",
      "duplicate_stop",
      "invalid_pickup_date",
    ]);
  });

  it("rejects incomplete stops and oversized notes", () => {
    expect(
      validateMultiDestinationShipment(
        { ...validInput, stops: [{ city: "", address: "" }, secondStop], note: "x".repeat(501) },
        "2027-01-01",
      ),
    ).toEqual(["incomplete_stop", "note_too_long"]);
  });

  it("summarizes destinations in their requested order", () => {
    expect(summarizeShipmentStops(validInput.stops)).toBe(
      "1. أكجوجت — السوق\n2. أطار — وسط المدينة",
    );
  });
});

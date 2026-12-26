import { describe, expect, it } from "vitest";
import {
  canTransitionTripStatus,
  getAllowedTripStatusTransitions,
  tripStatusLabels,
} from "./transport-operations";

describe("transport trip status transitions", () => {
  it("allows only the next operational step", () => {
    expect(canTransitionTripStatus("scheduled", "boarding")).toBe(true);
    expect(canTransitionTripStatus("boarding", "departed")).toBe(true);
    expect(canTransitionTripStatus("departed", "completed")).toBe(true);
  });

  it("allows cancellation only before departure", () => {
    expect(canTransitionTripStatus("scheduled", "cancelled")).toBe(true);
    expect(canTransitionTripStatus("boarding", "cancelled")).toBe(true);
    expect(canTransitionTripStatus("departed", "cancelled")).toBe(false);
  });

  it("prevents skipping, reversing, and reopening terminal states", () => {
    expect(canTransitionTripStatus("scheduled", "departed")).toBe(false);
    expect(canTransitionTripStatus("departed", "boarding")).toBe(false);
    expect(canTransitionTripStatus("completed", "scheduled")).toBe(false);
    expect(canTransitionTripStatus("cancelled", "boarding")).toBe(false);
  });

  it("exposes no transitions from terminal states and labels every state", () => {
    expect(getAllowedTripStatusTransitions("completed")).toEqual([]);
    expect(getAllowedTripStatusTransitions("cancelled")).toEqual([]);
    expect(Object.keys(tripStatusLabels)).toEqual([
      "scheduled",
      "boarding",
      "departed",
      "completed",
      "cancelled",
    ]);
  });
});

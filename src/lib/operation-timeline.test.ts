import { describe, expect, it } from "vitest";
import { getOperationProgress } from "./operation-timeline";

describe("getOperationProgress", () => {
  it.each([
    ["created", 0],
    ["pending", 0],
    ["confirmed", 1],
    ["paid", 1],
    ["in_progress", 2],
    ["completed", 3],
  ])("maps %s to progress step %i", (status, currentStep) => {
    expect(getOperationProgress(status)).toEqual({ currentStep, terminalState: null });
  });

  it.each(["cancelled", "refunded", "disputed"] as const)(
    "treats %s as a terminal state",
    (status) => {
      expect(getOperationProgress(status)).toEqual({ currentStep: -1, terminalState: status });
    },
  );

  it("does not invent progress for an unknown status", () => {
    expect(getOperationProgress("future_status")).toEqual({
      currentStep: -1,
      terminalState: null,
    });
  });
});

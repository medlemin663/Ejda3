import { describe, expect, it } from "vitest";
import { getOperationProgress } from "./operation-timeline";

describe("getOperationProgress", () => {
  it.each([
    { status: "created", currentStep: 0 },
    { status: "pending", currentStep: 0 },
    { status: "confirmed", currentStep: 1 },
    { status: "paid", currentStep: 1 },
    { status: "in_progress", currentStep: 2 },
    { status: "completed", currentStep: 3 },
  ])("maps $status to its progress step", ({ status, currentStep }) => {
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

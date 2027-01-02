export const operationProgressSteps = [
  { key: "received", label: "تم استلام الطلب" },
  { key: "confirmed", label: "تم تأكيد الطلب" },
  { key: "in_progress", label: "قيد التجهيز أو التنفيذ" },
  { key: "completed", label: "اكتملت العملية" },
] as const;

export type OperationTerminalState = "cancelled" | "refunded" | "disputed";

const stepByStatus: Record<string, number> = {
  created: 0,
  pending: 0,
  confirmed: 1,
  paid: 1,
  in_progress: 2,
  completed: 3,
};

export function getOperationProgress(status: string): {
  currentStep: number;
  terminalState: OperationTerminalState | null;
} {
  if (status === "cancelled" || status === "refunded" || status === "disputed") {
    return { currentStep: -1, terminalState: status };
  }
  if (Object.prototype.hasOwnProperty.call(stepByStatus, status)) {
    return { currentStep: stepByStatus[status] ?? 0, terminalState: null };
  }
  return { currentStep: -1, terminalState: null };
}

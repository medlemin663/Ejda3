export type ServiceBookingStatus = "pending" | "confirmed" | "cancelled" | "completed";

export interface ServiceCancellationPolicy {
  /** Minutes before the appointment at which free cancellation closes. */
  freeCancellationMinutes: number;
  /** Cancellation fee in basis points, from 0 to 10,000. */
  lateCancellationFeeBps: number;
}

export interface CancellationAssessment {
  allowed: boolean;
  reason: "allowed" | "invalid_input" | "terminal_booking" | "appointment_started";
  feeAmount: number;
  refundAmount: number;
  freeCancellationUntil: string;
}

export function assessServiceBookingCancellation(input: {
  status: ServiceBookingStatus;
  appointmentStartsAt: string;
  now: string;
  paidAmount: number;
  policy: ServiceCancellationPolicy;
}): CancellationAssessment {
  const invalid = (): CancellationAssessment => ({
    allowed: false,
    reason: "invalid_input",
    feeAmount: 0,
    refundAmount: 0,
    freeCancellationUntil: "",
  });

  const start = Date.parse(input.appointmentStartsAt);
  const now = Date.parse(input.now);
  const { freeCancellationMinutes, lateCancellationFeeBps } = input.policy;

  if (
    !Number.isFinite(start) ||
    !Number.isFinite(now) ||
    !Number.isSafeInteger(input.paidAmount) ||
    input.paidAmount < 0 ||
    !Number.isSafeInteger(freeCancellationMinutes) ||
    freeCancellationMinutes < 0 ||
    !Number.isSafeInteger(lateCancellationFeeBps) ||
    lateCancellationFeeBps < 0 ||
    lateCancellationFeeBps > 10_000
  ) {
    return invalid();
  }

  const freeUntil = start - freeCancellationMinutes * 60_000;
  const freeCancellationUntil = new Date(freeUntil).toISOString();

  if (input.status === "cancelled" || input.status === "completed") {
    return {
      allowed: false,
      reason: "terminal_booking",
      feeAmount: 0,
      refundAmount: 0,
      freeCancellationUntil,
    };
  }

  if (now >= start) {
    return {
      allowed: false,
      reason: "appointment_started",
      feeAmount: 0,
      refundAmount: 0,
      freeCancellationUntil,
    };
  }

  const feeAmount =
    now <= freeUntil ? 0 : Math.ceil((input.paidAmount * lateCancellationFeeBps) / 10_000);

  return {
    allowed: true,
    reason: "allowed",
    feeAmount,
    refundAmount: input.paidAmount - feeAmount,
    freeCancellationUntil,
  };
}

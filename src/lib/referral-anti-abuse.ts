/**
 * Batch 5 — Referral reward qualification and anti-abuse (#32).
 * Rewards only on completed, non-reversed activity. Attribution is immutable.
 */

export type ReferralRecord = {
  referrerId: string;
  refereeId: string;
  status: "registered" | "qualified" | "rejected" | "suspended";
  qualifiedOperationId?: string | null;
};

export type ReferralQualificationInput = {
  referral: ReferralRecord;
  operationStatus: string;
  operationCustomerId: string;
  alreadyRewardedForOperation: boolean;
};

export type ReferralIssue =
  | "self_referral"
  | "same_identity"
  | "not_registered"
  | "suspended"
  | "operation_not_completed"
  | "operation_not_referee"
  | "already_rewarded"
  | "duplicate_qualification";

export function validateReferralPair(referrerId: string, refereeId: string): ReferralIssue[] {
  const issues: ReferralIssue[] = [];
  if (referrerId === refereeId) issues.push("self_referral");
  return issues;
}

export function canQualifyReferral(input: ReferralQualificationInput): ReferralIssue[] {
  const issues: ReferralIssue[] = [];
  issues.push(...validateReferralPair(input.referral.referrerId, input.referral.refereeId));
  if (input.referral.status === "suspended") issues.push("suspended");
  if (input.referral.status === "rejected") issues.push("not_registered");
  if (input.referral.status === "qualified" && input.referral.qualifiedOperationId) {
    issues.push("duplicate_qualification");
  }
  if (input.referral.status !== "registered" && input.referral.status !== "qualified") {
    // registered is the only state that can newly qualify
    if (input.referral.status !== "qualified") issues.push("not_registered");
  }
  if (input.referral.status === "registered" && input.operationStatus !== "completed") {
    issues.push("operation_not_completed");
  }
  if (input.operationCustomerId !== input.referral.refereeId) issues.push("operation_not_referee");
  if (input.alreadyRewardedForOperation) issues.push("already_rewarded");
  return [...new Set(issues)];
}

export function shouldReverseReferralReward(operationStatus: string): boolean {
  return operationStatus === "cancelled" || operationStatus === "refunded";
}

/** Suspicious patterns for review queues — advisory only. */
export function detectSuspiciousReferralPatterns(
  rows: readonly { referrerId: string; refereeId: string; createdAt: string }[],
  options?: { maxRefereesPerDay?: number },
): { referrerId: string; reason: "burst_signups" }[] {
  const max = options?.maxRefereesPerDay ?? 10;
  const byDay = new Map<string, number>();
  for (const row of rows) {
    const key = `${row.referrerId}|${row.createdAt.slice(0, 10)}`;
    byDay.set(key, (byDay.get(key) ?? 0) + 1);
  }
  const flags: { referrerId: string; reason: "burst_signups" }[] = [];
  for (const [key, count] of byDay) {
    if (count > max) flags.push({ referrerId: key.split("|")[0]!, reason: "burst_signups" });
  }
  return flags;
}

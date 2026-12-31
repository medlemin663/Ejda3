import { describe, expect, it } from "vitest";
import {
  canQualifyReferral,
  detectSuspiciousReferralPatterns,
  shouldReverseReferralReward,
  validateReferralPair,
} from "./referral-anti-abuse";

const referrer = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const referee = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

describe("referral anti-abuse", () => {
  it("blocks self referral", () => {
    expect(validateReferralPair(referrer, referrer)).toContain("self_referral");
  });

  it("qualifies only completed referee operations once", () => {
    const referral = { referrerId: referrer, refereeId: referee, status: "registered" as const };
    expect(
      canQualifyReferral({
        referral,
        operationStatus: "completed",
        operationCustomerId: referee,
        alreadyRewardedForOperation: false,
      }),
    ).toEqual([]);
    expect(
      canQualifyReferral({
        referral,
        operationStatus: "pending",
        operationCustomerId: referee,
        alreadyRewardedForOperation: false,
      }),
    ).toContain("operation_not_completed");
    expect(
      canQualifyReferral({
        referral: { ...referral, status: "qualified", qualifiedOperationId: "op1" },
        operationStatus: "completed",
        operationCustomerId: referee,
        alreadyRewardedForOperation: false,
      }),
    ).toContain("duplicate_qualification");
  });

  it("reverses on cancel/refund and flags burst signups", () => {
    expect(shouldReverseReferralReward("refunded")).toBe(true);
    expect(shouldReverseReferralReward("completed")).toBe(false);
    const flags = detectSuspiciousReferralPatterns(
      Array.from({ length: 12 }, (_, i) => ({
        referrerId: referrer,
        refereeId: `c${i}`,
        createdAt: "2026-12-30T10:00:00Z",
      })),
      { maxRefereesPerDay: 10 },
    );
    expect(flags[0]?.reason).toBe("burst_signups");
  });
});

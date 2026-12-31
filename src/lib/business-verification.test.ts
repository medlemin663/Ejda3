import { describe, expect, it } from "vitest";
import {
  canTransitionVerification,
  decisionToStatus,
  userFacingVerificationLabel,
  validateReviewerDecision,
  validateVerificationSubmission,
  verificationBadge,
} from "./business-verification";

const businessId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

describe("business verification workflow", () => {
  it("validates a minimal document package", () => {
    expect(
      validateVerificationSubmission({
        businessId,
        documentTypes: ["national_id", "business_license"],
      }),
    ).toEqual([]);
  });

  it("rejects empty or unknown document types", () => {
    expect(validateVerificationSubmission({ businessId, documentTypes: [] })).toContain(
      "no_documents",
    );
    expect(
      validateVerificationSubmission({ businessId, documentTypes: ["passport_scan"] }),
    ).toContain("invalid_document_type");
  });

  it("maps reviewer decisions and blocks non-reviewers", () => {
    expect(decisionToStatus("approve")).toBe("approved");
    expect(canTransitionVerification("under_review", "approved")).toBe(true);
    expect(validateReviewerDecision("under_review", "approve", false)).toContain("not_reviewer");
    expect(validateReviewerDecision("submitted", "approve", true)).toContain("invalid_transition");
  });

  it("shows verified badge only when approved", () => {
    expect(verificationBadge("approved")).toBe("verified");
    expect(verificationBadge("under_review")).toBe("none");
    expect(userFacingVerificationLabel("needs_more_info")).toContain("مستندات");
  });
});

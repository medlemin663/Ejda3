/**
 * Batch 4 — Business / provider verification workflow (#31).
 *
 * Status machine and badge rules only. Document storage must stay private with
 * short-lived signed URLs for reviewers; no public identity documents.
 */

export type VerificationStatus =
  | "unverified"
  | "submitted"
  | "under_review"
  | "needs_more_info"
  | "approved"
  | "rejected"
  | "expired";

export type VerificationDecision = "approve" | "reject" | "request_more_info";

export type VerificationSubmissionInput = {
  businessId: string;
  documentTypes: string[];
  note?: string | null;
};

export type VerificationIssue =
  | "invalid_business_id"
  | "no_documents"
  | "too_many_documents"
  | "invalid_document_type"
  | "note_too_long"
  | "invalid_transition"
  | "not_reviewer";

const allowedDocumentTypes = new Set([
  "national_id",
  "business_license",
  "tax_certificate",
  "owner_photo",
  "other",
]);

const transitions: Record<VerificationStatus, readonly VerificationStatus[]> = {
  unverified: ["submitted"],
  submitted: ["under_review", "cancelled" as VerificationStatus].filter(Boolean) as VerificationStatus[],
  under_review: ["approved", "rejected", "needs_more_info"],
  needs_more_info: ["submitted", "under_review", "rejected"],
  approved: ["expired"],
  rejected: ["submitted"],
  expired: ["submitted"],
};

// Fix submitted transitions without fake cancelled
const verificationTransitions: Record<VerificationStatus, readonly VerificationStatus[]> = {
  unverified: ["submitted"],
  submitted: ["under_review"],
  under_review: ["approved", "rejected", "needs_more_info"],
  needs_more_info: ["submitted", "under_review", "rejected"],
  approved: ["expired"],
  rejected: ["submitted"],
  expired: ["submitted"],
};

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function canTransitionVerification(
  current: VerificationStatus,
  next: VerificationStatus,
): boolean {
  return verificationTransitions[current].includes(next);
}

export function decisionToStatus(decision: VerificationDecision): VerificationStatus {
  if (decision === "approve") return "approved";
  if (decision === "reject") return "rejected";
  return "needs_more_info";
}

export function validateVerificationSubmission(
  input: VerificationSubmissionInput,
): VerificationIssue[] {
  const issues: VerificationIssue[] = [];
  if (!input.businessId || !UUID_RE.test(input.businessId)) issues.push("invalid_business_id");
  if (!input.documentTypes.length) issues.push("no_documents");
  if (input.documentTypes.length > 8) issues.push("too_many_documents");
  for (const type of input.documentTypes) {
    if (!allowedDocumentTypes.has(type)) issues.push("invalid_document_type");
  }
  if ((input.note?.length ?? 0) > 1000) issues.push("note_too_long");
  return [...new Set(issues)];
}

export function validateReviewerDecision(
  current: VerificationStatus,
  decision: VerificationDecision,
  isReviewer: boolean,
): VerificationIssue[] {
  const issues: VerificationIssue[] = [];
  if (!isReviewer) issues.push("not_reviewer");
  const next = decisionToStatus(decision);
  if (!canTransitionVerification(current, next)) issues.push("invalid_transition");
  return [...new Set(issues)];
}

/** Public badge only when approved and not expired. */
export function verificationBadge(
  status: VerificationStatus,
): "none" | "verified" {
  return status === "approved" ? "verified" : "none";
}

export function userFacingVerificationLabel(status: VerificationStatus): string {
  switch (status) {
    case "unverified":
      return "غير موثّق";
    case "submitted":
      return "قيد الإرسال";
    case "under_review":
      return "قيد المراجعة";
    case "needs_more_info":
      return "يحتاج مستندات إضافية";
    case "approved":
      return "موثّق";
    case "rejected":
      return "مرفوض";
    case "expired":
      return "انتهت صلاحية التوثيق";
  }
}

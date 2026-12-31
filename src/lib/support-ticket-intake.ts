/**
 * Batch 6 — Support ticket intake validation (customer-facing).
 */

export type SupportTicketType = "inquiry" | "complaint" | "report" | "dispute";

export type SupportTicketInput = {
  type: SupportTicketType;
  subject: string;
  body: string;
  relatedReference?: string | null;
};

export type SupportTicketIssue =
  | "invalid_type"
  | "subject_required"
  | "subject_too_long"
  | "body_required"
  | "body_too_long"
  | "reference_too_long";

const types = new Set<SupportTicketType>(["inquiry", "complaint", "report", "dispute"]);

export function validateSupportTicketInput(input: SupportTicketInput): SupportTicketIssue[] {
  const issues: SupportTicketIssue[] = [];
  if (!types.has(input.type)) issues.push("invalid_type");
  const subject = input.subject.trim();
  if (!subject) issues.push("subject_required");
  else if (subject.length > 120) issues.push("subject_too_long");
  const body = input.body.trim();
  if (!body) issues.push("body_required");
  else if (body.length > 5000) issues.push("body_too_long");
  if ((input.relatedReference?.length ?? 0) > 64) issues.push("reference_too_long");
  return [...new Set(issues)];
}

/**
 * Batch 3 — Service-provider lead / quote request lifecycle (#29).
 *
 * For services without a fixed instant price or when the customer needs a custom quote.
 * Does not create payments; acceptance only marks a traceable lead state.
 * Appointment overlap remains a database concern (existing GiST exclusion).
 */

export type ServiceLeadStatus =
  | "submitted"
  | "quoted"
  | "accepted"
  | "rejected"
  | "cancelled"
  | "expired";

export type ServiceLeadInput = {
  serviceId: string;
  customerNote?: string | null;
  preferredStartsAt?: string | null;
  contactPhone?: string | null;
};

export type ServiceLeadIssue =
  | "invalid_service_id"
  | "note_too_long"
  | "invalid_preferred_time"
  | "preferred_time_in_past"
  | "invalid_contact_phone";

export type ProviderQuoteInput = {
  leadId: string;
  priceMru: number;
  message?: string | null;
  validUntil?: string | null;
};

export type ProviderQuoteIssue =
  | "invalid_lead_id"
  | "invalid_price"
  | "message_too_long"
  | "invalid_valid_until"
  | "valid_until_in_past";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const leadTransitions: Record<ServiceLeadStatus, readonly ServiceLeadStatus[]> = {
  submitted: ["quoted", "rejected", "cancelled", "expired"],
  quoted: ["accepted", "rejected", "cancelled", "expired"],
  accepted: [],
  rejected: [],
  cancelled: [],
  expired: [],
};

export function canTransitionServiceLead(
  current: ServiceLeadStatus,
  next: ServiceLeadStatus,
): boolean {
  return leadTransitions[current].includes(next);
}

export function validateServiceLeadInput(
  input: ServiceLeadInput,
  nowIso = new Date().toISOString(),
): ServiceLeadIssue[] {
  const issues: ServiceLeadIssue[] = [];
  if (!input.serviceId || !UUID_RE.test(input.serviceId)) issues.push("invalid_service_id");
  if ((input.customerNote?.length ?? 0) > 2000) issues.push("note_too_long");
  const preferred = input.preferredStartsAt?.trim();
  if (preferred) {
    const t = Date.parse(preferred);
    if (!Number.isFinite(t)) issues.push("invalid_preferred_time");
    else if (t < Date.parse(nowIso)) issues.push("preferred_time_in_past");
  }
  const phone = input.contactPhone?.replace(/\D/g, "") ?? "";
  if (input.contactPhone && !(phone.length === 8 || phone.length === 11)) {
    issues.push("invalid_contact_phone");
  }
  return [...new Set(issues)];
}

export function validateProviderQuote(
  input: ProviderQuoteInput,
  nowIso = new Date().toISOString(),
): ProviderQuoteIssue[] {
  const issues: ProviderQuoteIssue[] = [];
  if (!input.leadId || !UUID_RE.test(input.leadId)) issues.push("invalid_lead_id");
  if (!Number.isFinite(input.priceMru) || input.priceMru < 0 || input.priceMru > 10_000_000) {
    issues.push("invalid_price");
  }
  if ((input.message?.length ?? 0) > 2000) issues.push("message_too_long");
  const until = input.validUntil?.trim();
  if (until) {
    const t = Date.parse(until);
    if (!Number.isFinite(t)) issues.push("invalid_valid_until");
    else if (t < Date.parse(nowIso)) issues.push("valid_until_in_past");
  }
  return [...new Set(issues)];
}

/** Provider inbox filter: only leads for services owned by the business. */
export function filterProviderLeads<T extends { businessId: string; status: ServiceLeadStatus }>(
  rows: readonly T[],
  businessId: string,
  status?: ServiceLeadStatus | "open",
): T[] {
  return rows.filter((row) => {
    if (row.businessId !== businessId) return false;
    if (!status) return true;
    if (status === "open") return row.status === "submitted" || row.status === "quoted";
    return row.status === status;
  });
}

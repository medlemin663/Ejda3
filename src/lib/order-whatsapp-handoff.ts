/**
 * Batch 4 support — WhatsApp order handoff after a *confirmed* order (#27).
 * Builds a wa.me link only; does not claim delivery. No private customer data in URL.
 */

import { buildWhatsAppUrl } from "./whatsapp";

export type OrderWhatsAppHandoffInput = {
  merchantPhone: string | null | undefined;
  orderReference: string;
  orderStatus: string;
  itemSummary?: string | null;
  totalMru?: number | null;
};

export type OrderWhatsAppHandoffIssue =
  | "missing_merchant_phone"
  | "invalid_merchant_phone"
  | "missing_order_reference"
  | "order_not_confirmed";

export function buildOrderWhatsAppHandoff(input: OrderWhatsAppHandoffInput): {
  url: string | null;
  issues: OrderWhatsAppHandoffIssue[];
  message: string;
} {
  const issues: OrderWhatsAppHandoffIssue[] = [];
  const reference = input.orderReference.trim();
  if (!reference) issues.push("missing_order_reference");

  const confirmed =
    input.orderStatus === "confirmed" ||
    input.orderStatus === "paid" ||
    input.orderStatus === "in_progress" ||
    input.orderStatus === "completed";
  if (!confirmed) issues.push("order_not_confirmed");

  if (!input.merchantPhone?.trim()) issues.push("missing_merchant_phone");

  const parts = [`طلب TIMINIT ${reference}`];
  if (input.itemSummary?.trim()) parts.push(input.itemSummary.trim().slice(0, 200));
  if (typeof input.totalMru === "number" && Number.isFinite(input.totalMru)) {
    parts.push(`الإجمالي: ${input.totalMru} أوقية`);
  }
  parts.push("تم تأكيد الطلب في المنصة.");
  const message = parts.join(" — ");

  if (issues.length) return { url: null, issues: [...new Set(issues)], message };

  const url = buildWhatsAppUrl(input.merchantPhone, message);
  if (!url) issues.push("invalid_merchant_phone");
  return { url, issues: [...new Set(issues)], message };
}

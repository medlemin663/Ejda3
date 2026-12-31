/** Improvements 31–60: reviews, rentals, delivery. */

export function validateRating(stars: number): string[] {
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) return ["rating_out_of_bounds"];
  return [];
}

export function validateReviewBody(body: string): string[] {
  const t = body.trim();
  if (t.length < 3) return ["body_too_short"];
  if (t.length > 2000) return ["body_too_long"];
  return [];
}

export function canReviewOrder(status: string, alreadyReviewed: boolean): string[] {
  if (alreadyReviewed) return ["already_reviewed"];
  if (status !== "completed" && status !== "delivered") return ["order_not_complete"];
  return [];
}

export function validateReportReason(reason: string): string[] {
  const allowed = ["spam", "abuse", "off_topic", "fake", "other"];
  return allowed.includes(reason) ? [] : ["invalid_reason"];
}

export function validateMerchantReply(text: string): string[] {
  if (!text.trim()) return ["reply_required"];
  if (text.length > 1000) return ["reply_too_long"];
  return [];
}

export function averageRating(scores: number[]): number | null {
  if (!scores.length) return null;
  return scores.reduce((a, b) => a + b, 0) / scores.length;
}

export function shouldHideReview(reportCount: number, threshold = 5): boolean {
  return reportCount >= threshold;
}

export function validateRentalRange(startIso: string, endIso: string, minDays = 1): string[] {
  const s = Date.parse(startIso);
  const e = Date.parse(endIso);
  if (!Number.isFinite(s) || !Number.isFinite(e)) return ["invalid_dates"];
  if (e <= s) return ["range_inverted"];
  const days = (e - s) / (24 * 60 * 60 * 1000);
  if (days < minDays) return ["below_min_days"];
  return [];
}

export function validateDeposit(depositMru: number, dailyRate: number): string[] {
  if (depositMru < 0 || depositMru > dailyRate * 30) return ["invalid_deposit"];
  return [];
}

export function rangesOverlap(
  aStart: string,
  aEnd: string,
  bStart: string,
  bEnd: string,
): boolean {
  const as = Date.parse(aStart);
  const ae = Date.parse(aEnd);
  const bs = Date.parse(bStart);
  const be = Date.parse(bEnd);
  return as < be && bs < ae;
}

export function lateFeeMru(daysLate: number, dailyRate: number, capMultiplier = 5): number {
  if (daysLate <= 0) return 0;
  return Math.min(daysLate * dailyRate, dailyRate * capMultiplier);
}

export function validateAssetSerial(serial: string): boolean {
  return /^[A-Z0-9-]{4,40}$/i.test(serial.trim());
}

export function matchDeliveryZone(
  city: string,
  zones: { city: string; feeMru: number }[],
): number | null {
  const c = city.trim().toLowerCase();
  const z = zones.find((x) => x.city.toLowerCase() === c);
  return z ? z.feeMru : null;
}

export function deliveryFeeTier(distanceKm: number): number {
  if (distanceKm <= 3) return 50;
  if (distanceKm <= 8) return 100;
  if (distanceKm <= 20) return 200;
  return 350;
}

export function estimateEtaMinutes(distanceKm: number, base = 25): number {
  return Math.round(base + distanceKm * 3);
}

export const DELIVERY_FAIL_REASONS = [
  "customer_unavailable",
  "wrong_address",
  "refused",
  "unsafe",
  "other",
] as const;

export function validateCodLimit(amountMru: number, max = 50_000): string[] {
  return amountMru > max ? ["cod_limit_exceeded"] : [];
}

export function deliveryWindowLabel(startHm: string, endHm: string): string {
  return `${startHm}–${endHm}`;
}

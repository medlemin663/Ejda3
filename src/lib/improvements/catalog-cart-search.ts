/** Improvements 1–30: catalog, cart/checkout, search. */

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function normalizeProductSlug(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export function validateProductPrice(mru: number, compareAt?: number | null): string[] {
  const issues: string[] = [];
  if (!Number.isFinite(mru) || mru < 0 || mru > 50_000_000) issues.push("price_out_of_bounds");
  if (compareAt != null && (compareAt < mru || compareAt > 50_000_000)) issues.push("compare_at_invalid");
  return issues;
}

export function validateVariantMatrix(
  options: { name: string; values: string[] }[],
): string[] {
  const issues: string[] = [];
  if (options.length > 3) issues.push("too_many_option_axes");
  let combinations = 1;
  for (const opt of options) {
    if (!opt.name.trim() || opt.values.length < 1) issues.push("empty_option");
    if (opt.values.length > 20) issues.push("too_many_values");
    combinations *= Math.max(opt.values.length, 1);
  }
  if (combinations > 100) issues.push("too_many_variants");
  return [...new Set(issues)];
}

export function validateProductTags(tags: string[]): string[] {
  if (tags.length > 12) return ["too_many_tags"];
  if (tags.some((t) => t.length > 32)) return ["tag_too_long"];
  return [];
}

export function validateProductImages(count: number): string[] {
  if (count < 1) return ["image_required"];
  if (count > 12) return ["too_many_images"];
  return [];
}

export function validateSku(sku: string): boolean {
  return /^[A-Z0-9][A-Z0-9_-]{2,31}$/i.test(sku.trim());
}

export function validateWeightDims(weightKg: number, dimsCm?: { l: number; w: number; h: number }) {
  const issues: string[] = [];
  if (!(weightKg > 0 && weightKg <= 500)) issues.push("invalid_weight");
  if (dimsCm) {
    for (const v of [dimsCm.l, dimsCm.w, dimsCm.h]) {
      if (!(v > 0 && v <= 300)) issues.push("invalid_dims");
    }
  }
  return [...new Set(issues)];
}

export function productPublishChecklist(p: {
  title: string;
  priceMru: number;
  imageCount: number;
  categoryId?: string | null;
}): string[] {
  const missing: string[] = [];
  if (!p.title.trim()) missing.push("title");
  if (p.priceMru < 0) missing.push("price");
  if (p.imageCount < 1) missing.push("image");
  if (!p.categoryId || !UUID_RE.test(p.categoryId)) missing.push("category");
  return missing;
}

export function validateCartLineQty(qty: number, max = 99): string[] {
  if (!Number.isInteger(qty) || qty < 1) return ["qty_min"];
  if (qty > max) return ["qty_max"];
  return [];
}

export function assertSingleStoreCart(businessIds: string[]): string[] {
  const unique = new Set(businessIds);
  return unique.size > 1 ? ["multi_store_not_allowed"] : [];
}

export function validateMinOrder(totalMru: number, minMru: number): string[] {
  return totalMru < minMru ? ["below_min_order"] : [];
}

export function validateCouponCode(code: string): string[] {
  const c = code.trim().toUpperCase();
  if (!/^[A-Z0-9]{4,20}$/.test(c)) return ["invalid_coupon"];
  return [];
}

export function validateGiftNote(note: string): string[] {
  return note.length > 200 ? ["gift_note_too_long"] : [];
}

export function validateCheckoutAddress(a: {
  city: string;
  line1: string;
  landmark?: string;
}): string[] {
  const issues: string[] = [];
  if (!a.city.trim()) issues.push("city_required");
  if (a.line1.trim().length < 5) issues.push("line1_too_short");
  if ((a.landmark?.length ?? 0) > 120) issues.push("landmark_too_long");
  return issues;
}

export function validateRecipientPhone(phone: string): string[] {
  const d = phone.replace(/\D/g, "");
  const intl = d.length === 8 ? `222${d}` : d;
  return /^222[2-4]\d{7}$/.test(intl) ? [] : ["invalid_phone"];
}

export function validateDeliverySlot(iso: string, now = Date.now()): string[] {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return ["invalid_slot"];
  if (t < now + 30 * 60 * 1000) return ["slot_too_soon"];
  return [];
}

export function validateCheckoutIdempotency(key: string): boolean {
  return key.trim().length >= 8 && key.trim().length <= 64;
}

export function requireTermsAccepted(accepted: boolean): string[] {
  return accepted ? [] : ["terms_required"];
}

export function sanitizeSearchQuery(q: string): string {
  return q.replace(/[<>"'`]/g, "").trim().slice(0, 120);
}

export function validatePriceRange(min?: number, max?: number): string[] {
  if (min != null && min < 0) return ["min_negative"];
  if (max != null && min != null && max < min) return ["range_inverted"];
  return [];
}

export const SEARCH_SORTS = ["relevance", "price_asc", "price_desc", "newest", "rating"] as const;

export function validateSearchSort(sort: string): boolean {
  return (SEARCH_SORTS as readonly string[]).includes(sort);
}

export function validateRadiusKm(km: number): string[] {
  if (!(km > 0 && km <= 200)) return ["radius_out_of_bounds"];
  return [];
}

export function searchEmptyMessage(query: string): string {
  const q = sanitizeSearchQuery(query);
  return q ? `لا نتائج لـ «${q}»` : "ابدأ بالبحث عن منتج أو خدمة";
}

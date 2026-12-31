/** Improvements 61–80: staff, content, geo, moderation. */

export function validateStaffInviteEmail(email: string): string[] {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return ["invalid_email"];
  return [];
}

export const STAFF_ROLES = ["owner", "manager", "agent", "employee", "readonly"] as const;

export function canStaffPerform(
  role: (typeof STAFF_ROLES)[number],
  action: "view" | "edit" | "publish" | "finance" | "invite",
): boolean {
  const matrix: Record<(typeof STAFF_ROLES)[number], readonly string[]> = {
    owner: ["view", "edit", "publish", "finance", "invite"],
    manager: ["view", "edit", "publish", "invite"],
    agent: ["view", "edit"],
    employee: ["view", "edit"],
    readonly: ["view"],
  };
  return matrix[role].includes(action);
}

export function validateShiftHours(startHm: string, endHm: string): string[] {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(startHm) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(endHm))
    return ["invalid_shift"];
  if (startHm === endHm) return ["zero_length_shift"];
  return [];
}

export function auditStaffAction(actorId: string, action: string, targetId: string) {
  return {
    actorId,
    action: action.slice(0, 64),
    targetId,
    at: new Date().toISOString(),
  };
}

export function validateSeoTitle(title: string): string[] {
  const t = title.trim();
  if (t.length < 10) return ["seo_title_short"];
  if (t.length > 70) return ["seo_title_long"];
  return [];
}

export function validateSeoDescription(desc: string): string[] {
  const t = desc.trim();
  if (t.length < 40) return ["seo_desc_short"];
  if (t.length > 160) return ["seo_desc_long"];
  return [];
}

export function containsBannedWords(text: string, banned: string[]): boolean {
  const lower = text.toLowerCase();
  return banned.some((w) => w && lower.includes(w.toLowerCase()));
}

export function stripUnsafeMarkdown(md: string): string {
  return md
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
    .replace(/on\w+="[^"]*"/gi, "")
    .slice(0, 20_000);
}

export function validateFaqItem(q: string, a: string): string[] {
  if (q.trim().length < 5) return ["faq_q_short"];
  if (a.trim().length < 5) return ["faq_a_short"];
  return [];
}

export const MAURITANIA_CITIES = [
  "نواكشوط",
  "نواذيبو",
  "روصو",
  "كيهيدي",
  "الزويرات",
  "أطار",
  "كيفة",
  "سيليبابي",
  "ألاك",
  "بوتلميت",
] as const;

export function isKnownMauritaniaCity(city: string): boolean {
  return (MAURITANIA_CITIES as readonly string[]).includes(city.trim());
}

export function validateCoords(lat: number, lng: number): string[] {
  // Approximate Mauritania bounding box
  if (lat < 14.5 || lat > 27.5 || lng < -17.5 || lng > -4.5) return ["coords_outside_mr"];
  return [];
}

export function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export type ModerationAction = "approve" | "reject" | "hide" | "warn" | "ban_temp";

export function moderationPriority(score: number): "low" | "medium" | "high" {
  if (score >= 80) return "high";
  if (score >= 40) return "medium";
  return "low";
}

export function appealWindowOpen(decisionAtIso: string, days = 7, now = Date.now()): boolean {
  const t = Date.parse(decisionAtIso);
  if (!Number.isFinite(t)) return false;
  return now - t <= days * 24 * 60 * 60 * 1000;
}

export function autoFlagScore(text: string, banned: string[]): number {
  let score = 0;
  if (containsBannedWords(text, banned)) score += 50;
  if (text.length > 5000) score += 10;
  if (/(https?:\/\/){3,}/i.test(text)) score += 20;
  return Math.min(score, 100);
}

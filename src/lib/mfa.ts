// Pure helpers for the two-step verification (Supabase MFA / TOTP) surface.
// Keeping the assurance-level and factor logic here makes it unit-testable
// without a live backend and keeps SecurityCard focused on presentation.

export type AssuranceLevel = string | null;

export interface MfaFactorLike {
  id: string;
  factor_type?: string | null;
  status?: string | null;
  friendly_name?: string | null;
}

export interface MfaFactorsLike {
  totp?: MfaFactorLike[];
  phone?: MfaFactorLike[];
  webauthn?: MfaFactorLike[];
  all?: MfaFactorLike[];
}

/** True when the session already satisfied a second factor (AAL2). */
export function isAal2(level: AssuranceLevel | undefined | null): boolean {
  return level === "aal2";
}

/**
 * True when the user has at least one verified factor, meaning a fresh
 * login will be challenged for the second step (next_level === aal2).
 */
export function hasVerifiedFactor(factors: MfaFactorsLike | null | undefined): boolean {
  if (!factors) return false;
  const candidates: MfaFactorLike[] = [
    ...(factors.totp ?? []),
    ...(factors.phone ?? []),
    ...(factors.webauthn ?? []),
    ...(factors.all ?? []),
  ];
  return candidates.some((factor) => factor.status === "verified");
}

/** First verified TOTP factor, if any. TOTP is the only enrollment we offer. */
export function verifiedTotpFactor(
  factors: MfaFactorsLike | null | undefined,
): MfaFactorLike | null {
  const totp = factors?.totp ?? [];
  return totp.find((factor) => factor.status === "verified") ?? null;
}

/** A 6-digit authenticator code, ignoring surrounding spaces/dashes. */
export function normalizeTotpCode(raw: string): string {
  return raw.replace(/[\s-]/g, "");
}

export function isValidTotpCode(raw: string): boolean {
  return /^\d{6}$/.test(normalizeTotpCode(raw));
}

const MFA_ERROR_MESSAGES: ReadonlyArray<readonly [RegExp, string]> = [
  [
    /factor.*not found|factor_id.*invalid/i,
    "لم يعد عامل التحقق هذا موجوداً. حدّث الصفحة ثم حاول مجدداً.",
  ],
  [
    /challenge.*expired|expired.*challenge|token.*expired|invalid.*code|code.*invalid/i,
    "الرمز غير صحيح أو انتهت صلاحيته. أدخل الرمز الظاهر الآن في التطبيق ثم حاول مجدداً.",
  ],
  [/too many|rate limit/i, "محاولات كثيرة خلال وقت قصير. انتظر قليلاً ثم حاول مجدداً."],
  [
    /aal2|assurance/i,
    "تحتاج جلسة مؤكدة بخطوة ثانية لإتمام هذا الإجراء. أكمل التحقق ثم حاول مجدداً.",
  ],
  [
    /already.*enrolled|factor.*exists/i,
    "يوجد عامل تحقق مسجل مسبقاً بهذا الاسم. حدّث الصفحة ثم حاول مجدداً.",
  ],
  [
    /mfa.*disabled|not enabled|unsupported/i,
    "التحقق بخطوتين غير مفعّل بعد في إعدادات المصادقة (Supabase Auth).",
  ],
];

/** Maps a Supabase MFA error to a clear Arabic message. */
export function friendlyMfaError(error: unknown): string {
  if (error instanceof Error) {
    for (const [pattern, message] of MFA_ERROR_MESSAGES) {
      if (pattern.test(error.message)) return message;
    }
    return error.message || "تعذر إكمال التحقق بخطوتين. حاول مجدداً.";
  }
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = String((error as { message?: unknown }).message ?? "");
    for (const [pattern, text] of MFA_ERROR_MESSAGES) {
      if (pattern.test(message)) return text;
    }
    return message || "تعذر إكمال التحقق بخطوتين. حاول مجدداً.";
  }
  return "تعذر إكمال التحقق بخطوتين. حاول مجدداً.";
}

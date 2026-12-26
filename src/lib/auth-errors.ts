// Shared, pure helpers for the auth surface (login, signup, phone OTP,
// password recovery and password change). Keeping the mapping here makes the
// Arabic error surface consistent and unit-testable without a live backend.

export function normalizeMauritanianPhone(raw: string): string {
  const entered = raw.replace(/[\s()-]/g, "");
  if (entered.startsWith("+")) return entered;
  if (entered.startsWith("222")) return `+${entered}`;
  return `+222${entered}`;
}

export function isValidMauritanianPhone(phone: string): boolean {
  return /^\+222[2-4]\d{7}$/.test(phone);
}

/** Returns an Arabic validation message, or null when the password is acceptable. */
export function validatePasswordStrength(password: string): string | null {
  if (password.length < 8) return "استخدم 8 أحرف على الأقل في كلمة المرور";
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return "أضف حرفاً ورقماً على الأقل إلى كلمة المرور";
  }
  return null;
}

function errorCodeOf(error: unknown): string {
  if (typeof error === "object" && error !== null && "code" in error) {
    return String((error as { code?: unknown }).code ?? "");
  }
  return "";
}

function errorMessageOf(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "object" && error !== null && "message" in error) {
    return String((error as { message?: unknown }).message ?? "");
  }
  return "";
}

/**
 * Maps a Supabase Auth error to a clear Arabic message for the user.
 * Known authentication failures never leak raw English provider text.
 */
export function friendlyAuthError(error: unknown, channel: "sms" | "whatsapp" = "sms"): string {
  const code = errorCodeOf(error);
  const message = errorMessageOf(error);
  const lower = message.toLowerCase();

  if (
    code === "provider_disabled" ||
    code === "provider_not_enabled" ||
    lower.includes("provider is not enabled") ||
    lower.includes("provider not enabled") ||
    lower.includes("unsupported provider")
  ) {
    return "تسجيل الدخول عبر Google غير مفعّل في إعدادات Supabase. فعّل مزوّد Google وأضف بيانات OAuth الخاصة به.";
  }
  if (
    code === "phone_provider_disabled" ||
    lower.includes("unsupported phone provider") ||
    lower.includes("phone provider")
  ) {
    return `إرسال ${channel === "whatsapp" ? "WhatsApp" : "SMS"} غير مفعّل بعد في إعدادات المصادقة. تحقّق من إعداد مزوّد الهاتف والقناة في Supabase.`;
  }
  if (
    code === "same_as_current" ||
    code === "same_password" ||
    lower.includes("same as") ||
    lower.includes("same password")
  ) {
    return "كلمة المرور الجديدة مطابقة لكلمة المرور الحالية. اختر كلمة مرور مختلفة.";
  }
  if (
    code === "over_email_send_rate_limit" ||
    code === "over_sms_send_rate_limit" ||
    code === "over_request_rate_limit" ||
    lower.includes("rate limit") ||
    lower.includes("too many requests") ||
    lower.includes("too many attempts")
  ) {
    return "محاولات كثيرة خلال وقت قصير. انتظر قليلاً ثم حاول مجدداً.";
  }
  if (code === "invalid_credentials" || lower.includes("invalid login credentials")) {
    return "البريد الإلكتروني أو كلمة المرور غير صحيحة. تحقق منهما ثم حاول مجدداً.";
  }
  if (code === "email_not_confirmed" || lower.includes("email not confirmed")) {
    return "لم يتم تأكيد بريدك الإلكتروني بعد. افتح رابط التأكيد في بريدك ثم سجّل الدخول.";
  }
  if (code === "user_already_exists" || lower.includes("user already registered")) {
    return "يوجد حساب مسجل بهذا البريد أو رقم الهاتف. سجّل الدخول أو استعد كلمة المرور.";
  }
  if (
    code === "weak_password" ||
    (lower.includes("password") &&
      (lower.includes("weak") || lower.includes("should") || lower.includes("at least")))
  ) {
    return "كلمة المرور ضعيفة. استخدم 8 أحرف على الأقل مع حرف ورقم.";
  }
  if (
    code === "email_address_invalid" ||
    lower.includes("invalid email") ||
    lower.includes("unable to validate email")
  ) {
    return "أدخل بريداً إلكترونياً صحيحاً.";
  }
  if (
    code === "otp_expired" ||
    code === "otp_disabled" ||
    lower.includes("token has expired") ||
    (lower.includes("otp") && lower.includes("expired"))
  ) {
    return "انتهت صلاحية الرمز أو الرابط. اطلب رمزاً أو رابطاً جديداً ثم حاول مجدداً.";
  }
  if (
    code === "session_not_found" ||
    code === "session_expired" ||
    lower.includes("auth session missing") ||
    lower.includes("session not found")
  ) {
    return "انتهت جلستك. سجّل الدخول مجدداً ثم أعد المحاولة.";
  }
  if (
    lower.includes("failed to fetch") ||
    lower.includes("networkerror") ||
    lower.includes("load failed") ||
    lower.includes("network request failed")
  ) {
    return "تعذر الاتصال بالخادم. تحقق من اتصال الإنترنت ثم حاول مجدداً.";
  }
  return message || "تعذر إكمال العملية. حاول مجدداً.";
}

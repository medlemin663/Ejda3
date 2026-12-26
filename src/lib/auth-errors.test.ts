import { describe, expect, it } from "vitest";

import {
  friendlyAuthError,
  isValidMauritanianPhone,
  normalizeMauritanianPhone,
  validatePasswordStrength,
} from "./auth-errors";

describe("normalizeMauritanianPhone", () => {
  it("adds the country code to a bare national number", () => {
    expect(normalizeMauritanianPhone("20123456")).toBe("+22220123456");
  });

  it("keeps an already international number", () => {
    expect(normalizeMauritanianPhone("+222 20-12-34-56")).toBe("+22220123456");
  });

  it("accepts a number given with the 222 prefix but no plus", () => {
    expect(normalizeMauritanianPhone("22220123456")).toBe("+22220123456");
  });
});

describe("isValidMauritanianPhone", () => {
  it("accepts valid Mauritanian mobiles", () => {
    expect(isValidMauritanianPhone("+22220123456")).toBe(true);
    expect(isValidMauritanianPhone("+22246123456")).toBe(true);
  });

  it("rejects short or foreign numbers", () => {
    expect(isValidMauritanianPhone("+2222012345")).toBe(false);
    expect(isValidMauritanianPhone("+12015550123")).toBe(false);
    expect(isValidMauritanianPhone("+22250123456")).toBe(false);
  });
});

describe("validatePasswordStrength", () => {
  it("rejects passwords shorter than 8 characters", () => {
    expect(validatePasswordStrength("abc123")).toContain("8 أحرف");
  });

  it("requires a letter and a digit", () => {
    expect(validatePasswordStrength("abcdefgh")).not.toBeNull();
    expect(validatePasswordStrength("12345678")).not.toBeNull();
  });

  it("accepts a password with letters and digits of sufficient length", () => {
    expect(validatePasswordStrength("Timinit2026")).toBeNull();
  });
});

describe("friendlyAuthError", () => {
  it("maps wrong credentials to an Arabic guidance message", () => {
    const message = friendlyAuthError({
      code: "invalid_credentials",
      message: "Invalid login credentials",
    });
    expect(message).toContain("غير صحيحة");
  });

  it("maps an unconfirmed email to a confirmation reminder", () => {
    const message = friendlyAuthError({
      code: "email_not_confirmed",
      message: "Email not confirmed",
    });
    expect(message).toContain("لم يتم تأكيد");
  });

  it("maps a disabled phone provider for each channel", () => {
    const sms = friendlyAuthError({ code: "phone_provider_disabled", message: "x" }, "sms");
    const whatsapp = friendlyAuthError(
      { code: "phone_provider_disabled", message: "x" },
      "whatsapp",
    );
    expect(sms).toContain("SMS");
    expect(whatsapp).toContain("WhatsApp");
  });

  it("maps rate limits to a wait message", () => {
    const message = friendlyAuthError({
      code: "over_email_send_rate_limit",
      message: "Email rate limit exceeded",
    });
    expect(message).toContain("انتظر");
  });

  it("maps network failures to a connection message", () => {
    const message = friendlyAuthError(new TypeError("Failed to fetch"));
    expect(message).toContain("الاتصال");
  });

  it("maps an expired or reused recovery link to a renew message", () => {
    const message = friendlyAuthError({
      code: "otp_expired",
      message: "Token has expired or is invalid",
    });
    expect(message).toContain("انتهت صلاحية");
  });

  it("maps a disabled Google provider to Supabase setup guidance", () => {
    const message = friendlyAuthError({
      code: "provider_disabled",
      message: "Provider is not enabled",
    });
    expect(message).toContain("Google");
    expect(message).toContain("Supabase");
  });

  it("maps same_password to a choose-a-different-password message", () => {
    const message = friendlyAuthError({
      code: "same_password",
      message: "New password should be different from the old password",
    });
    expect(message).toContain("مطابقة");
  });

  it("falls back to the provider message for unknown errors", () => {
    expect(friendlyAuthError(new Error("custom failure"))).toBe("custom failure");
    expect(friendlyAuthError(undefined)).toContain("تعذر");
  });
});

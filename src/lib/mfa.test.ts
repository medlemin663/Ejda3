import { describe, expect, it } from "vitest";

import {
  friendlyMfaError,
  hasVerifiedFactor,
  isAal2,
  isValidTotpCode,
  normalizeTotpCode,
  verifiedTotpFactor,
} from "./mfa";

const verifiedTotp = { id: "f1", factor_type: "totp", status: "verified" };
const pendingTotp = { id: "f2", factor_type: "totp", status: "unverified" };

describe("isAal2", () => {
  it("accepts only aal2", () => {
    expect(isAal2("aal2")).toBe(true);
    expect(isAal2("aal1")).toBe(false);
    expect(isAal2(null)).toBe(false);
    expect(isAal2(undefined)).toBe(false);
  });
});

describe("hasVerifiedFactor", () => {
  it("detects a verified TOTP factor", () => {
    expect(hasVerifiedFactor({ totp: [verifiedTotp] })).toBe(true);
  });

  it("ignores unverified factors", () => {
    expect(hasVerifiedFactor({ totp: [pendingTotp] })).toBe(false);
  });

  it("handles missing data", () => {
    expect(hasVerifiedFactor(null)).toBe(false);
    expect(hasVerifiedFactor(undefined)).toBe(false);
    expect(hasVerifiedFactor({})).toBe(false);
  });

  it("reads the aggregate all list as a fallback", () => {
    expect(hasVerifiedFactor({ all: [verifiedTotp] })).toBe(true);
  });
});

describe("verifiedTotpFactor", () => {
  it("returns the first verified TOTP factor", () => {
    expect(verifiedTotpFactor({ totp: [pendingTotp, verifiedTotp] })?.id).toBe("f1");
  });

  it("returns null when no TOTP factor is verified", () => {
    expect(verifiedTotpFactor({ totp: [pendingTotp] })).toBeNull();
    expect(verifiedTotpFactor(null)).toBeNull();
  });
});

describe("TOTP code validation", () => {
  it("strips spaces and dashes", () => {
    expect(normalizeTotpCode("123 456")).toBe("123456");
    expect(normalizeTotpCode("123-456")).toBe("123456");
  });

  it("requires exactly six digits", () => {
    expect(isValidTotpCode("123456")).toBe(true);
    expect(isValidTotpCode("12345")).toBe(false);
    expect(isValidTotpCode("1234567")).toBe(false);
    expect(isValidTotpCode("12a456")).toBe(false);
    expect(isValidTotpCode("")).toBe(false);
  });
});

describe("friendlyMfaError", () => {
  it("explains a disabled MFA provider", () => {
    expect(friendlyMfaError(new Error("MFA is not enabled"))).toContain("غير مفعّل");
  });

  it("explains an expired challenge", () => {
    expect(friendlyMfaError(new Error("challenge expired"))).toContain("انتهت صلاحيته");
  });

  it("falls back to the provider message", () => {
    expect(friendlyMfaError(new Error("custom failure"))).toBe("custom failure");
    expect(friendlyMfaError(undefined)).toContain("تعذر");
  });
});

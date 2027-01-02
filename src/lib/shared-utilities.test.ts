import { describe, expect, it } from "vitest";
import {
  classifySharedError,
  isValidTimeZone,
  normalizeEmail,
  normalizeReminderOffsets,
  redactSensitiveText,
  safeInternalPath,
  validateQuietHours,
} from "./shared-utilities";

describe("shared validation utilities", () => {
  it("normalizes email consistently", () => {
    expect(normalizeEmail("  USER@Example.COM ")).toBe("user@example.com");
  });

  it("accepts safe local paths and rejects external redirect tricks", () => {
    expect(safeInternalPath("/account?tab=security#keys")).toBe("/account?tab=security#keys");
    expect(safeInternalPath("//evil.example/path")).toBe("/account");
    expect(safeInternalPath("/\\\\evil.example")).toBe("/account");
    expect(safeInternalPath("https://evil.example")).toBe("/account");
    expect(safeInternalPath("/safe\\nheader")).toBe("/account");
  });

  it("validates IANA time zones", () => {
    expect(isValidTimeZone("Africa/Nouakchott")).toBe(true);
    expect(isValidTimeZone("Not/A_Timezone")).toBe(false);
  });

  it("requires complete and non-identical quiet-hour boundaries", () => {
    expect(validateQuietHours(null, null)).toBeNull();
    expect(validateQuietHours("22:00", "06:00")).toBeNull();
    expect(validateQuietHours("22:00", null)).not.toBeNull();
    expect(validateQuietHours("22:00", "22:00")).not.toBeNull();
    expect(validateQuietHours("25:00", "06:00")).not.toBeNull();
  });

  it("deduplicates, bounds and sorts reminder offsets", () => {
    expect(normalizeReminderOffsets([60, 1440, 60, -1, 50000, 30])).toEqual([30, 60, 1440]);
  });

  it("redacts credentials and tokens before logging", () => {
    const result = redactSensitiveText(
      "Authorization: Bearer abc.def_123; sb_secret_testvalue; ?access_token=abc123",
    );
    expect(result).not.toContain("abc.def_123");
    expect(result).not.toContain("sb_secret_testvalue");
    expect(result).toContain("[REDACTED]");
  });

  it("classifies common cross-cutting errors without exposing provider text", () => {
    expect(classifySharedError(new Error("Failed to fetch"))).toBe("network");
    expect(classifySharedError("Unauthorized: Invalid token")).toBe("authentication");
    expect(classifySharedError("new row violates row-level security")).toBe("permission");
    expect(classifySharedError("Invalid phone number")).toBe("validation");
    expect(classifySharedError("Record not found")).toBe("not-found");
    expect(classifySharedError("Unexpected response")).toBe("unknown");
  });
});

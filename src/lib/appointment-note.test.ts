import { describe, expect, it } from "vitest";
import {
  appendAppointmentNote,
  APPOINTMENT_NOTE_MAX_LENGTH,
  appointmentNotePrompts,
} from "./appointment-note";

describe("service appointment note prompts", () => {
  it("appends a prompt on a new line without replacing customer text", () => {
    expect(appendAppointmentNote("أحتاج إصلاح المكيف", "يرجى التواصل معي قبل الوصول")).toBe(
      "أحتاج إصلاح المكيف\\nيرجى التواصل معي قبل الوصول",
    );
  });

  it("returns a prompt as the first note when the field is empty", () => {
    expect(appendAppointmentNote("  ", "أحتاج الخدمة في المنزل")).toBe(
      "أحتاج الخدمة في المنزل",
    );
  });

  it("does not append a prompt already present", () => {
    expect(appendAppointmentNote("يرجى التواصل معي قبل الوصول", "يرجى التواصل معي قبل الوصول")).toBe(
      "يرجى التواصل معي قبل الوصول",
    );
  });

  it("respects the configured character limit", () => {
    expect(appendAppointmentNote("abc", "123456", 6)).toBe("abc\\n12");
    expect(appendAppointmentNote("abcdef", "x", 6)).toBe("abcdef");
    expect(appendAppointmentNote("abc", "x", 0)).toBe("");
  });

  it("exposes a bounded prompt list and a 1000-character limit", () => {
    expect(appointmentNotePrompts.length).toBeGreaterThan(0);
    expect(APPOINTMENT_NOTE_MAX_LENGTH).toBe(1000);
  });
});

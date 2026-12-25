import { describe, expect, it } from "vitest";
import { buildWhatsAppUrl, normalizeMauritaniaWhatsAppNumber } from "./whatsapp";

describe("Mauritania WhatsApp handoff", () => {
  it("normalizes a local eight-digit number", () => {
    expect(normalizeMauritaniaWhatsAppNumber("22 123 456")).toBe("22222123456");
  });

  it("rejects numbers outside the supported Mauritania format", () => {
    expect(normalizeMauritaniaWhatsAppNumber("+1 415 555 0100")).toBeNull();
    expect(normalizeMauritaniaWhatsAppNumber("")).toBeNull();
  });

  it("encodes the message without sending it", () => {
    expect(buildWhatsAppUrl("+222 22 123 456", "أريد حجز موعد")).toBe(
      "https://wa.me/22222123456?text=%D8%A3%D8%B1%D9%8A%D8%AF%20%D8%AD%D8%AC%D8%B2%20%D9%85%D9%88%D8%B9%D8%AF",
    );
  });
});

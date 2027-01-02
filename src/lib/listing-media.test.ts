import { describe, expect, it } from "vitest";
import {
  detectListingImageType,
  MAX_LISTING_MEDIA_BYTES,
  MAX_LISTING_MEDIA_FILES,
  sanitizeListingMediaFolder,
  validateListingMediaFiles,
} from "./listing-media";

describe("shared listing media validation", () => {
  it("accepts supported image metadata within limits", () => {
    const file = { type: "image/webp", size: 1024 } as File;
    expect(validateListingMediaFiles([file])).toBeNull();
  });

  it("rejects unsupported, empty, oversized and excessive uploads", () => {
    expect(validateListingMediaFiles([{ type: "image/svg+xml", size: 10 } as File])).toContain(
      "JPG",
    );
    expect(validateListingMediaFiles([{ type: "image/jpeg", size: 0 } as File])).toContain("فارغ");
    expect(
      validateListingMediaFiles([
        { type: "image/jpeg", size: MAX_LISTING_MEDIA_BYTES + 1 } as File,
      ]),
    ).toContain("5 ميغابايت");

    const files = Array.from(
      { length: MAX_LISTING_MEDIA_FILES + 1 },
      () =>
        ({
          type: "image/jpeg",
          size: 10,
        }) as File,
    );
    expect(validateListingMediaFiles(files)).toContain("4 صور");
  });

  it("rejects folder traversal and unsafe path characters", () => {
    expect(sanitizeListingMediaFolder("product_01")).toBe("product_01");
    expect(() => sanitizeListingMediaFolder("../private")).toThrow("غير صالح");
    expect(() => sanitizeListingMediaFolder("folder/name")).toThrow("غير صالح");
  });

  it("checks binary signatures instead of trusting the declared MIME type", async () => {
    const png = new File(
      [new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])],
      "valid.png",
      { type: "image/png" },
    );
    const jpeg = new File([new Uint8Array([0xff, 0xd8, 0xff, 0xdb])], "valid.jpg", {
      type: "image/jpeg",
    });
    const fakePng = new File(["not an image"], "fake.png", { type: "image/png" });

    await expect(detectListingImageType(png)).resolves.toBe("image/png");
    await expect(detectListingImageType(jpeg)).resolves.toBe("image/jpeg");
    await expect(detectListingImageType(fakePng)).resolves.toBeNull();
  });
});

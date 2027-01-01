import { describe, expect, it } from "vitest";
import {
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
});

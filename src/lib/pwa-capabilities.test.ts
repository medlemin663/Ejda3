import { describe, expect, it } from "vitest";

import { getInstallAvailability, isAppleMobileDevice } from "./pwa-capabilities";

describe("PWA installation capabilities", () => {
  it("recognizes iPhone and iPad user agents", () => {
    expect(isAppleMobileDevice("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)")).toBe(
      true,
    );
    expect(isAppleMobileDevice("Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)")).toBe(true);
  });

  it("does not classify desktop browsers as Apple mobile devices", () => {
    expect(isAppleMobileDevice("Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0)")).toBe(false);
    expect(isAppleMobileDevice("Mozilla/5.0 (X11; Linux x86_64)")).toBe(false);
  });

  it("prioritizes installed state over install prompts", () => {
    expect(
      getInstallAvailability({ standalone: true, canPrompt: true, isAppleMobile: true }),
    ).toBe(
      "installed",
    );
  });

  it("uses the native install prompt when available", () => {
    expect(
      getInstallAvailability({ standalone: false, canPrompt: true, isAppleMobile: false }),
    ).toBe("prompt");
  });

  it("provides manual installation guidance for Apple mobile browsers", () => {
    expect(
      getInstallAvailability({ standalone: false, canPrompt: false, isAppleMobile: true }),
    ).toBe("manual");
  });

  it("does not advertise installation where the browser offers no supported path", () => {
    expect(
      getInstallAvailability({ standalone: false, canPrompt: false, isAppleMobile: false }),
    ).toBe("unsupported");
  });
});

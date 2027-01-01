import { describe, expect, it } from "vitest";

import { getInstallAvailability, isAppleMobileDevice } from "./pwa-capabilities";

describe("PWA installation capabilities", () => {
  it("recognizes iPhone and iPad user agents", () => {
    const iphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)";
    const ipad = "Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)";
    expect(isAppleMobileDevice(iphone)).toBe(true);
    expect(isAppleMobileDevice(ipad)).toBe(true);
  });

  it("does not classify desktop browsers as Apple mobile devices", () => {
    const mac = "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0)";
    const linux = "Mozilla/5.0 (X11; Linux x86_64)";
    expect(isAppleMobileDevice(mac)).toBe(false);
    expect(isAppleMobileDevice(linux)).toBe(false);
  });

  it("prioritizes installed state over install prompts", () => {
    const installed = { standalone: true, canPrompt: true, isAppleMobile: true };
    expect(getInstallAvailability(installed)).toBe("installed");
  });

  it("uses the native install prompt when available", () => {
    const prompt = { standalone: false, canPrompt: true, isAppleMobile: false };
    expect(getInstallAvailability(prompt)).toBe("prompt");
  });

  it("provides manual installation guidance for Apple mobile browsers", () => {
    const manual = { standalone: false, canPrompt: false, isAppleMobile: true };
    expect(getInstallAvailability(manual)).toBe("manual");
  });

  it("does not advertise installation where the browser offers no supported path", () => {
    const unsupported = { standalone: false, canPrompt: false, isAppleMobile: false };
    expect(getInstallAvailability(unsupported)).toBe("unsupported");
  });
});

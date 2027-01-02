import { describe, expect, it } from "vitest";
import { renderErrorPage } from "./error-page";

describe("server error fallback page", () => {
  it("renders an Arabic RTL recovery page with retry and home actions", () => {
    const html = renderErrorPage();
    expect(html).toContain('<html lang="ar" dir="rtl">');
    expect(html).toContain("تعذر تحميل الصفحة");
    expect(html).toContain('href=""');
    expect(html).not.toContain("onclick=");
    expect(html).toContain('href="/"');
    expect(html).toContain('role="alert"');
  });
});

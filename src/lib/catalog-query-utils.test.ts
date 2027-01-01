import { describe, expect, it } from "vitest";
import { escapeLikePattern, getCatalogPageWindow } from "./catalog-query-utils";

describe("catalog pagination bounds", () => {
  it("uses a stable first-page window", () => {
    expect(getCatalogPageWindow(1, 30)).toEqual({
      page: 1,
      pageSize: 30,
      from: 0,
      to: 30,
    });
  });

  it("computes an inclusive range for later pages", () => {
    expect(getCatalogPageWindow(3, 20)).toEqual({
      page: 3,
      pageSize: 20,
      from: 40,
      to: 60,
    });
  });

  it("bounds invalid and excessive page inputs", () => {
    expect(getCatalogPageWindow(-2, 500)).toEqual({
      page: 1,
      pageSize: 50,
      from: 0,
      to: 50,
    });
    expect(getCatalogPageWindow(900, 0).page).toBe(500);
    expect(getCatalogPageWindow(900, 0).pageSize).toBe(1);
  });
});

describe("catalog LIKE input escaping", () => {
  it("escapes SQL LIKE wildcards and backslashes", () => {
    expect(escapeLikePattern("100%_ready\\now")).toBe("100\\%\\_ready\\\\now");
  });

  it("leaves ordinary Arabic and Latin search terms unchanged", () => {
    expect(escapeLikePattern("خدمات Rosso")).toBe("خدمات Rosso");
  });
});

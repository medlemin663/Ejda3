import { expect, test } from "@playwright/test";

// The configured Supabase URL and key are intentionally fake. These tests do
// not submit credentials, create accounts, or contact a production database.
test("login page renders the email/password form without submitting it", async ({ page }) => {
  await page.goto("/auth");

  await expect(page.getByLabel("البريد الإلكتروني")).toBeVisible();
  await expect(page.locator("#password")).toBeVisible();
  const submit = page.locator("form").getByRole("button", { name: "تسجيل الدخول" });
  await expect(submit).toBeVisible();
  await expect(submit).toBeEnabled();
});

test("protected account route sends an unauthenticated visitor to login", async ({ page }) => {
  await page.route("http://127.0.0.1:54321/**", async (route) => {
    await route.fulfill({
      status: 401,
      contentType: "application/json",
      body: '{"message":"not authenticated"}',
    });
  });

  await page.goto("/account");
  await expect(page).toHaveURL(/\/auth(?:\?|$)/);
  await expect(page.getByLabel("البريد الإلكتروني")).toBeVisible();
});

import { test, expect } from "@playwright/test";

test.describe("TrustVault E2E Smoke", () => {
  test("landing page renders security headings and CTAs", async ({ page }) => {
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: /Confidential by nature/i })
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: /Enter Your Vault/i }).first()
    ).toBeVisible();
  });

  test("unauthenticated user is redirected from /vault to /login", async ({
    page,
  }) => {
    await page.goto("/vault");
    await expect(page).toHaveURL(/\/login/);
  });
});

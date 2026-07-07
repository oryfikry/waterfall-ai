import { test, expect } from "@playwright/test";

test.describe("authentication and projects", () => {
  const email = `e2e-${Date.now()}@example.com`;
  const password = "E2E-password-123";
  const name = "E2E User";

  test("registers a new account, creates a project, and sees it on the dashboard", async ({ page }) => {
    await page.goto("/register");
    await page.fill('input[type="text"]', name);
    await page.fill('input[type="email"]', email);
    await page.fill('input[type="password"]', password);
    await page.click('button[type="submit"]');

    await page.waitForURL("/dashboard");
    await expect(page.locator("h1")).toContainText("Your projects");

    await page.fill('input[placeholder="Project name"]', "E2E Test Project");
    await page.click('button:has-text("Create project")');

    await expect(page.locator("h3", { hasText: "E2E Test Project" })).toBeVisible();
  });
});

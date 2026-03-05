import { expect, test } from "@playwright/test";

test("landing page renders the public marketing hero", async ({ page }) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });

  await expect(page).toHaveTitle("Revis");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("설정이 꼬이지 않는다");
  await expect(page.getByRole("link", { name: "무료로 시작하기" }).first()).toBeVisible();
});

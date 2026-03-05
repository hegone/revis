import { expect, test } from "@playwright/test";

test("dashboard loads for an authenticated user", async ({ page }) => {
  await page.goto("/dashboard", { waitUntil: "domcontentloaded" });

  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "대시보드" }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "내 작품" })).toBeVisible();
});

test("works loads for an authenticated user without assuming seeded data", async ({
  page,
}) => {
  await page.goto("/works", { waitUntil: "domcontentloaded" });

  await expect(page).toHaveURL(/\/works$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "내 작품" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "새 작품 만들기" }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "대시보드" })).toBeVisible();
});

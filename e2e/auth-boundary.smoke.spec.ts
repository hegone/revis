import { expect, test, type Page } from "@playwright/test";

const protectedRouteCases = [
  {
    name: "dashboard",
    path: "/dashboard",
    expectedNext: "/dashboard",
  },
  {
    name: "works",
    path: "/works",
    expectedNext: "/works",
  },
  {
    name: "codex",
    path: "/codex",
    expectedNext: "/codex",
  },
  {
    name: "settings",
    path: "/settings",
    expectedNext: "/settings",
  },
  {
    name: "editor episode route",
    path: "/editor/test-work/test-episode?panel=codex",
    expectedNext: "/editor/test-work/test-episode?panel=codex",
  },
] as const;

async function expectUnauthenticatedLoginBoundary(page: Page, expectedNext: string) {
  await expect(page).toHaveURL((url) => {
    return url.pathname === "/login" && url.searchParams.get("next") === expectedNext;
  });
  await expect(
    page.getByRole("heading", { level: 1, name: "다시 돌아오셨군요" }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Google" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Kakao" })).toBeVisible();
  await expect(page.locator('input[name="email"]')).toBeVisible();
  await expect(page.locator('input[name="password"]')).toBeVisible();
}

test.describe("unauthenticated auth boundary", () => {
  for (const routeCase of protectedRouteCases) {
    test(`${routeCase.name} redirects to login and preserves next`, async ({ page }) => {
      await page.goto(routeCase.path, { waitUntil: "domcontentloaded" });

      await expectUnauthenticatedLoginBoundary(page, routeCase.expectedNext);
    });
  }
});

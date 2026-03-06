import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { expect, test } from "@playwright/test";
import {
  authenticatedStorageStatePath,
  getAuthenticatedE2ECredentials,
} from "../auth-e2e";

test("logs in with the dedicated E2E user and persists auth state", async ({
  page,
}) => {
  const credentials = getAuthenticatedE2ECredentials();

  await page.goto("/login?next=%2Fdashboard", {
    waitUntil: "domcontentloaded",
  });

  await expect(
    page.getByRole("heading", { level: 1, name: "다시 돌아오셨군요" }),
  ).toBeVisible();

  await page.locator('input[name="email"]').fill(credentials.email);
  await page.locator('input[name="password"]').fill(credentials.password);
  await page.locator("form").getByRole("button", { name: "로그인" }).click();

  try {
    await expect(page).toHaveURL(/\/dashboard$/, { timeout: 15_000 });
  } catch (originalError) {
    const loginErrorAlert = page.getByRole("alert");
    const loginError =
      (await loginErrorAlert.count()) > 0
        ? await loginErrorAlert.first().textContent()
        : null;

    throw new Error(
      loginError
        ? `Authenticated E2E login failed: ${loginError}`
        : "Authenticated E2E login did not reach /dashboard. Check E2E_USER_EMAIL, E2E_USER_PASSWORD, and the current Supabase environment variables.",
      { cause: originalError },
    );
  }

  await expect(
    page.getByRole("heading", { level: 1, name: "대시보드" }),
  ).toBeVisible();

  mkdirSync(dirname(authenticatedStorageStatePath), { recursive: true });
  await page.context().storageState({ path: authenticatedStorageStatePath });
});

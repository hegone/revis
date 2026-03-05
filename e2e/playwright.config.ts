import { defineConfig } from "@playwright/test";
import {
  authenticatedStorageStatePath,
  hasAuthenticatedE2EEnvironment,
} from "./auth-e2e";

const configuredBaseURL = new URL(
  process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3000",
);
const resolvedPort = configuredBaseURL.port || "3000";
configuredBaseURL.port = resolvedPort;
const baseURL = configuredBaseURL.toString().replace(/\/$/, "");
const { hostname } = configuredBaseURL;
const localServerCommand = `pnpm --dir .. exec next dev --hostname ${hostname} --port ${resolvedPort}`;
const ciServerCommand = `pnpm --dir .. build && pnpm --dir .. exec next start --hostname ${hostname} --port ${resolvedPort}`;
const hasAuthenticatedE2E = hasAuthenticatedE2EEnvironment();

export default defineConfig({
  testDir: ".",
  testMatch: ["**/*.spec.ts", "**/*.setup.ts"],
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: "list",
  use: {
    baseURL,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },
  webServer: {
    command: process.env.CI ? ciServerCommand : localServerCommand,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    stdout: "pipe",
    stderr: "pipe",
    timeout: 120_000,
  },
  projects: [
    {
      name: "chromium",
      testIgnore: ["**/authenticated/**", "**/setup/**"],
      use: {
        browserName: "chromium",
      },
    },
    // Authenticated browser coverage stays off by default and turns on only when
    // a dedicated E2E user is supplied via E2E_USER_EMAIL and E2E_USER_PASSWORD.
    ...(hasAuthenticatedE2E
      ? [
          {
            name: "setup-authenticated",
            testMatch: ["**/setup/auth.setup.ts"],
            use: {
              browserName: "chromium" as const,
            },
          },
          {
            name: "chromium-authenticated",
            dependencies: ["setup-authenticated"],
            testMatch: ["**/authenticated/**/*.spec.ts"],
            use: {
              browserName: "chromium" as const,
              storageState: authenticatedStorageStatePath,
            },
          },
        ]
      : []),
  ],
});

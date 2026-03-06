import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const e2eDirectory = __dirname;
const projectRootDirectory = resolve(e2eDirectory, "..");

export const authenticatedStorageStatePath = resolve(e2eDirectory, ".auth/user.json");

const authenticatedE2EEnvFilePaths = [
  resolve(projectRootDirectory, ".env.local"),
  resolve(projectRootDirectory, ".env"),
] as const;

function parseEnvironmentFileValue(rawValue: string): string {
  const trimmedValue = rawValue.trim();

  if (
    (trimmedValue.startsWith('"') && trimmedValue.endsWith('"')) ||
    (trimmedValue.startsWith("'") && trimmedValue.endsWith("'"))
  ) {
    return trimmedValue.slice(1, -1);
  }

  return trimmedValue;
}

function getEnvironmentValueFromFiles(name: string): string | undefined {
  for (const filePath of authenticatedE2EEnvFilePaths) {
    if (!existsSync(filePath)) {
      continue;
    }

    const fileContents = readFileSync(filePath, "utf8");
    const matchingLine = fileContents
      .split(/\r?\n/u)
      .find((line) => line.startsWith(`${name}=`));

    if (!matchingLine) {
      continue;
    }

    return parseEnvironmentFileValue(matchingLine.slice(name.length + 1));
  }

  return undefined;
}

function resolveAuthenticatedE2EEnvironmentValue(
  name: "E2E_USER_EMAIL" | "E2E_USER_PASSWORD",
  candidateEnvironment: NodeJS.ProcessEnv,
): string | undefined {
  return candidateEnvironment[name] ?? getEnvironmentValueFromFiles(name);
}

export function hasAuthenticatedE2EEnvironment(
  candidateEnvironment: NodeJS.ProcessEnv = process.env,
): boolean {
  return Boolean(
    resolveAuthenticatedE2EEnvironmentValue(
      "E2E_USER_EMAIL",
      candidateEnvironment,
    ) &&
      resolveAuthenticatedE2EEnvironmentValue(
        "E2E_USER_PASSWORD",
        candidateEnvironment,
      ),
  );
}

export function getAuthenticatedE2ECredentials(
  candidateEnvironment: NodeJS.ProcessEnv = process.env,
): {
  email: string;
  password: string;
} {
  const email = resolveAuthenticatedE2EEnvironmentValue(
    "E2E_USER_EMAIL",
    candidateEnvironment,
  );
  const password = resolveAuthenticatedE2EEnvironmentValue(
    "E2E_USER_PASSWORD",
    candidateEnvironment,
  );

  if (!email || !password) {
    throw new Error(
      "Authenticated Playwright E2E requires E2E_USER_EMAIL and E2E_USER_PASSWORD.",
    );
  }

  return { email, password };
}

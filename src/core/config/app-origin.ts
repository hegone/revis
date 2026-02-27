/**
 * Resolves the canonical application origin for security-sensitive flows.
 *
 * Uses `NEXT_PUBLIC_APP_URL` when valid and falls back to the current request origin.
 */
export function resolveAppOrigin(fallbackOrigin: string): string {
  const configuredAppUrl = process.env.NEXT_PUBLIC_APP_URL;

  if (!configuredAppUrl || !URL.canParse(configuredAppUrl)) {
    return fallbackOrigin;
  }

  return new URL(configuredAppUrl).origin;
}

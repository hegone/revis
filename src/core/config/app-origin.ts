/**
 * Resolves the application origin for security-sensitive flows.
 *
 * In production, prefers the configured `NEXT_PUBLIC_APP_URL` to prevent host-header
 * based origin confusion. In non-production, prefers the request origin to support
 * local development on localhost/IP variants.
 */
export function resolveAppOrigin(requestOrigin: string): string {
  const configuredAppUrl = process.env.NEXT_PUBLIC_APP_URL;
  const hasValidConfiguredOrigin = configuredAppUrl && URL.canParse(configuredAppUrl);

  if (process.env.NODE_ENV === "production") {
    if (!hasValidConfiguredOrigin) {
      throw new Error(
        "NEXT_PUBLIC_APP_URL must be set to a valid URL in production",
      );
    }

    return new URL(configuredAppUrl).origin;
  }

  if (URL.canParse(requestOrigin)) {
    return new URL(requestOrigin).origin;
  }

  if (hasValidConfiguredOrigin) {
    return new URL(configuredAppUrl).origin;
  }

  return "http://localhost:3000";
}

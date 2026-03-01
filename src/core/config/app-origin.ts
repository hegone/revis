/**
 * Resolves the application origin for security-sensitive flows.
 *
 * In production, prefers the configured `NEXT_PUBLIC_APP_URL` to prevent host-header
 * based origin confusion. In non-production, prefers the request origin to support
 * local development on localhost/IP variants.
 */
export function resolveAppOrigin(requestOrigin: string): string {
  const isPreviewDeployment = process.env.VERCEL_ENV === "preview";
  const configuredAppUrl = process.env.NEXT_PUBLIC_APP_URL;
  const hasValidConfiguredOrigin = configuredAppUrl && URL.canParse(configuredAppUrl);

  // SECURITY: Preview-origin trust relies on Vercel's managed x-forwarded-* headers.
  // If deployed outside Vercel, validate requestOrigin against an allowlist.
  if (isPreviewDeployment) {
    if (URL.canParse(requestOrigin)) {
      return new URL(requestOrigin).origin;
    }

    const vercelUrl = process.env.VERCEL_URL?.trim();
    const vercelOrigin =
      vercelUrl && URL.canParse(`https://${vercelUrl}`)
        ? `https://${vercelUrl}`
        : null;

    return vercelOrigin ?? "http://localhost:3000";
  }

  // On Vercel preview deployments, `NODE_ENV` is still "production", but we need to
  // allow the per-deployment host origin when NEXT_PUBLIC_APP_URL isn't set.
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

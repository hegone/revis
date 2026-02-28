/**
 * Resolves whether auth cookies must be marked as Secure.
 *
 * Production defaults to Secure=true while allowing explicit override for
 * local HTTP testing (`SESSION_COOKIE_SECURE=false`).
 */
function resolveSecureCookieFlag(): boolean {
  const secureOverride = process.env.SESSION_COOKIE_SECURE;

  if (secureOverride === "true") {
    return true;
  }

  if (secureOverride === "false") {
    return false;
  }

  return process.env.NODE_ENV === "production";
}

/**
 * Returns the common Supabase session cookie options enforced by the backend.
 */
export function getSupabaseSessionCookieOptions() {
  return {
    path: "/",
    sameSite: "lax" as const,
    httpOnly: true,
    secure: resolveSecureCookieFlag(),
  };
}

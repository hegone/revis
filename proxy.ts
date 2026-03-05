import { createServerClient } from "@supabase/ssr";
import { NextRequest, NextResponse } from "next/server";
import {
  PROXY_AUTH_USER_EMAIL_HEADER,
  PROXY_AUTH_USER_ID_HEADER,
  PROXY_AUTH_TRUSTED_HEADER,
} from "@/core/auth/proxy-auth-headers";
import { getPublicEnvironment } from "@/core/config/env";
import { getSupabaseSessionCookieOptions } from "@/core/db/supabase/cookie-options";

const PROTECTED_ROUTE_PREFIXES = ["/works", "/editor", "/codex", "/dashboard", "/settings"];

function buildCspHeader(): string {
  const isDevelopment = process.env.NODE_ENV === "development";
  // Current strategy: explicit source allowlist + unsafe-inline scripts.
  // We intentionally do not advertise nonce/strict-dynamic protections here
  // because this app currently relies on inline Next.js framework scripts.
  const csp = [
    "default-src 'self'",
    "base-uri 'self'",
    "frame-ancestors 'none'",
    "form-action 'self'",
    `script-src 'self' 'unsafe-inline' https://va.vercel-scripts.com${isDevelopment ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' data: blob:",
    "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://vitals.vercel-insights.com",
    "upgrade-insecure-requests",
  ].join("; ");
  return csp;
}

/**
 * Validates authentication for protected routes and redirects unauthenticated users to login.
 */
export async function proxy(request: NextRequest) {
  const cspHeaderValue = buildCspHeader();
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("Content-Security-Policy", cspHeaderValue);

  const isProtectedRoute = PROTECTED_ROUTE_PREFIXES.some(
    (routePrefix) =>
      request.nextUrl.pathname === routePrefix || request.nextUrl.pathname.startsWith(`${routePrefix}/`),
  );

  if (!isProtectedRoute) {
    requestHeaders.delete(PROXY_AUTH_USER_ID_HEADER);
    requestHeaders.delete(PROXY_AUTH_USER_EMAIL_HEADER);
    requestHeaders.delete(PROXY_AUTH_TRUSTED_HEADER);
    const passthroughResponse = NextResponse.next({
      request: {
        headers: requestHeaders,
      },
    });
    passthroughResponse.headers.set("Content-Security-Policy", cspHeaderValue);
    return passthroughResponse;
  }

  const publicEnvironment = getPublicEnvironment();
  const pendingCookies: Array<{
    name: string;
    value: string;
    options?: Record<string, unknown>;
  }> = [];
  const supabaseClient = createServerClient(
    publicEnvironment.NEXT_PUBLIC_SUPABASE_URL,
    publicEnvironment.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookieOptions: getSupabaseSessionCookieOptions(),
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => {
            request.cookies.set(name, value);
            pendingCookies.push({ name, value, options });
          });
        },
      },
    },
  );

  // getUser() verifies the JWT against the Supabase Auth server and
  // refreshes expired tokens. RLS enforces authorization on every query.
  const {
    data: { user },
    error,
  } = await supabaseClient.auth.getUser();

  if (error || !user) {
    const loginRedirectUrl = request.nextUrl.clone();
    loginRedirectUrl.pathname = "/login";
    loginRedirectUrl.search = "";
    loginRedirectUrl.searchParams.set("next", `${request.nextUrl.pathname}${request.nextUrl.search}`);
    const redirectResponse = NextResponse.redirect(loginRedirectUrl);
    pendingCookies.forEach((cookie) => {
      redirectResponse.cookies.set({
        name: cookie.name,
        value: cookie.value,
        ...(cookie.options ?? {}),
      });
    });
    redirectResponse.headers.set("Content-Security-Policy", cspHeaderValue);
    return redirectResponse;
  }

  requestHeaders.set(PROXY_AUTH_USER_ID_HEADER, user.id);
  if (user.email) {
    requestHeaders.set(PROXY_AUTH_USER_EMAIL_HEADER, user.email);
  } else {
    requestHeaders.delete(PROXY_AUTH_USER_EMAIL_HEADER);
  }
  requestHeaders.set(PROXY_AUTH_TRUSTED_HEADER, "1");

  const protectedResponse = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });
  protectedResponse.headers.set("Content-Security-Policy", cspHeaderValue);
  pendingCookies.forEach((cookie) => {
    protectedResponse.cookies.set({
      name: cookie.name,
      value: cookie.value,
      ...(cookie.options ?? {}),
    });
  });
  return protectedResponse;
}

export const config = {
  matcher: [
    {
      source: "/((?!api|_next/static|_next/image|favicon.ico).*)",
    },
  ],
};

import { createServerClient } from "@supabase/ssr";
import { NextRequest, NextResponse } from "next/server";
import { getPublicEnvironment } from "@/core/config/env";
import { getSupabaseSessionCookieOptions } from "@/core/db/supabase/cookie-options";

const PROTECTED_ROUTE_PREFIXES = ["/works", "/editor", "/codex", "/dashboard", "/settings"];

function buildCspHeader(_nonce: string): string {
  const isDevelopment = process.env.NODE_ENV === "development";
  // Next.js injects inline <script> tags for RSC flight data that cannot
  // carry a nonce (especially on statically generated pages). Using
  // 'strict-dynamic' blocks these scripts and prevents hydration.
  // Until Next.js supports automatic nonce propagation for all internal
  // scripts, we use 'self' + 'unsafe-inline' as the script-src policy.
  const csp = [
    "default-src 'self'",
    "base-uri 'self'",
    "frame-ancestors 'none'",
    "form-action 'self'",
    `script-src 'self' 'unsafe-inline'${isDevelopment ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' data: blob:",
    "connect-src 'self' https://*.supabase.co wss://*.supabase.co",
    "upgrade-insecure-requests",
  ].join("; ");
  return csp;
}

/**
 * Validates authentication for protected routes and redirects unauthenticated users to login.
 */
export async function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const cspHeaderValue = buildCspHeader(nonce);
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", cspHeaderValue);

  const isProtectedRoute = PROTECTED_ROUTE_PREFIXES.some(
    (routePrefix) =>
      request.nextUrl.pathname === routePrefix || request.nextUrl.pathname.startsWith(`${routePrefix}/`),
  );

  const response = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });
  response.headers.set("Content-Security-Policy", cspHeaderValue);

  if (!isProtectedRoute) {
    return response;
  }

  const publicEnvironment = getPublicEnvironment();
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
            response.cookies.set(name, value, options);
          });
        },
      },
    },
  );

  // getSession() decodes the JWT locally without a network round-trip.
  // Actual authorization is enforced downstream by RLS on every query.
  const {
    data: { session },
    error,
  } = await supabaseClient.auth.getSession();

  if (error || !session) {
    const loginRedirectUrl = request.nextUrl.clone();
    loginRedirectUrl.pathname = "/login";
    loginRedirectUrl.search = "";
    loginRedirectUrl.searchParams.set("next", `${request.nextUrl.pathname}${request.nextUrl.search}`);
    const redirectResponse = NextResponse.redirect(loginRedirectUrl);
    response.cookies.getAll().forEach((cookie) => {
      redirectResponse.cookies.set(cookie);
    });
    redirectResponse.headers.set("Content-Security-Policy", cspHeaderValue);
    return redirectResponse;
  }

  return response;
}

export const config = {
  matcher: [
    {
      source: "/((?!api|_next/static|_next/image|favicon.ico).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};

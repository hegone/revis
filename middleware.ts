import { createServerClient } from "@supabase/ssr";
import { NextRequest, NextResponse } from "next/server";
import { getPublicEnvironment } from "@/core/config/env";
import { getSupabaseSessionCookieOptions } from "@/core/db/supabase/cookie-options";

const PROTECTED_ROUTE_PREFIXES = ["/works", "/editor", "/codex", "/dashboard", "/settings"];

/**
 * Validates authentication for protected routes and redirects unauthenticated users to login.
 */
export async function middleware(request: NextRequest) {
  const isProtectedRoute = PROTECTED_ROUTE_PREFIXES.some(
    (routePrefix) =>
      request.nextUrl.pathname === routePrefix || request.nextUrl.pathname.startsWith(`${routePrefix}/`),
  );

  if (!isProtectedRoute) {
    return NextResponse.next();
  }

  const response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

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

  const {
    data: { user },
    error,
  } = await supabaseClient.auth.getUser();

  if (error || !user) {
    const loginRedirectUrl = request.nextUrl.clone();
    loginRedirectUrl.pathname = "/login";
    loginRedirectUrl.search = "";
    loginRedirectUrl.searchParams.set("next", `${request.nextUrl.pathname}${request.nextUrl.search}`);
    return NextResponse.redirect(loginRedirectUrl);
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};

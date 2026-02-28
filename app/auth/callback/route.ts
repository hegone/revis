import { NextResponse } from "next/server";
import { resolveAppOrigin } from "@/core/config/app-origin";
import { createServerSupabaseClient } from "@/core/db/supabase/server";

/**
 * Exchanges an OAuth authorization code for a Supabase session and redirects accordingly.
 */
export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const appOrigin = resolveAppOrigin(requestUrl.origin);
  const oauthCode = requestUrl.searchParams.get("code");
  const requestedNextPath = requestUrl.searchParams.get("next");
  const safeNextPath =
    requestedNextPath && requestedNextPath.startsWith("/") && !requestedNextPath.startsWith("//")
      ? requestedNextPath
      : "/dashboard";

  if (!oauthCode) {
    const loginRedirectUrl = new URL("/login", appOrigin);
    loginRedirectUrl.searchParams.set("error", "AUTH_CALLBACK_CODE_MISSING");
    return NextResponse.redirect(loginRedirectUrl);
  }

  const supabaseClient = await createServerSupabaseClient();
  const { error } = await supabaseClient.auth.exchangeCodeForSession(oauthCode);

  if (error) {
    const loginRedirectUrl = new URL("/login", appOrigin);
    loginRedirectUrl.searchParams.set("error", "AUTH_CALLBACK_FAILED");
    // Dev-only: preserve the actual Supabase error message to speed up local diagnosis.
    if (process.env.NODE_ENV !== "production" && error.message) {
      loginRedirectUrl.searchParams.set("debug", error.message.slice(0, 300));
    }
    return NextResponse.redirect(loginRedirectUrl);
  }

  return NextResponse.redirect(new URL(safeNextPath, appOrigin));
}

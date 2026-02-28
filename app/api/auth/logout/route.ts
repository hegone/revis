import { NextResponse } from "next/server";
import { getAuthUserOrNull } from "@/core/auth/auth-session";
import { resolveAppOrigin } from "@/core/config/app-origin";
import { createServerSupabaseClient } from "@/core/db/supabase/server";

/**
 * Revokes the current Supabase session and clears auth cookies.
 */
export async function POST(_request: Request) {
  const requestUrl = new URL(_request.url);
  const authenticatedUser = await getAuthUserOrNull();

  if (!authenticatedUser) {
    return NextResponse.json(
      {
        error: {
          code: "UNAUTHORIZED",
          message: "인증이 필요합니다",
        },
      },
      { status: 401 },
    );
  }

  const appOrigin = resolveAppOrigin(requestUrl.origin);
  const requestOriginHeader = _request.headers.get("origin");
  const requestOrigin = requestOriginHeader && URL.canParse(requestOriginHeader)
    ? new URL(requestOriginHeader).origin
    : null;

  if (!requestOrigin || requestOrigin !== appOrigin) {
    return NextResponse.json(
      {
        error: {
          code: "FORBIDDEN",
          message: "유효하지 않은 요청 출처입니다",
        },
      },
      { status: 403 },
    );
  }

  const supabaseClient = await createServerSupabaseClient();
  const { error } = await supabaseClient.auth.signOut();

  if (error) {
    return NextResponse.json(
      {
        error: {
          code: "AUTH_SIGNOUT_FAILED",
          message: "로그아웃에 실패했습니다",
        },
      },
      { status: 500 },
    );
  }

  return NextResponse.json(
    {
      data: {
        success: true,
      },
    },
    { status: 200 },
  );
}

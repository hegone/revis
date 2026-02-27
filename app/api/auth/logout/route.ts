import { NextResponse } from "next/server";
import { getAuthUserOrNull } from "@/core/auth/auth-session";
import { createServerSupabaseClient } from "@/core/db/supabase/server";

/**
 * Revokes the current Supabase session and clears auth cookies.
 */
export async function POST(_request: Request) {
  void _request;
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

"use server";

import { headers } from "next/headers";
import { resolveAppOrigin } from "@/core/config/app-origin";
import { createServerSupabaseClient } from "@/core/db/supabase/server";
import { logger } from "@/core/utils/logger";
import {
  loginFormSchema,
  signupFormSchema,
  forgotPasswordSchema,
  type AuthActionResult,
  type SocialLoginActionResult,
  type SocialProvider,
} from "@/features/auth/types";

export async function emailLoginAction(
  formData: FormData,
): Promise<AuthActionResult> {
  const parsed = loginFormSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    const firstError = parsed.error.issues[0];
    return {
      success: false,
      error: { code: "VALIDATION_ERROR", message: firstError.message },
    };
  }

  try {
    const supabase = await createServerSupabaseClient();
    const { error } = await supabase.auth.signInWithPassword({
      email: parsed.data.email,
      password: parsed.data.password,
    });

    if (error) {
      return {
        success: false,
        error: {
          code: "LOGIN_FAILED",
          message: mapSupabaseAuthError("login", error.message),
        },
      };
    }

    return { success: true };
  } catch (error: unknown) {
    logger.error("auth.email_login.unexpected_error", undefined, error);
    return {
      success: false,
      error: {
        code: "UNEXPECTED_ERROR",
        message: "로그인 중 오류가 발생했습니다. 다시 시도해주세요.",
      },
    };
  }
}

export async function emailSignupAction(
  formData: FormData,
): Promise<AuthActionResult> {
  const parsed = signupFormSchema.safeParse({
    penName: formData.get("penName"),
    email: formData.get("email"),
    password: formData.get("password"),
    agreedToTerms: formData.get("agreedToTerms") === "true" ? true : false,
  });

  if (!parsed.success) {
    const firstError = parsed.error.issues[0];
    return {
      success: false,
      error: { code: "VALIDATION_ERROR", message: firstError.message },
    };
  }

  try {
    const supabase = await createServerSupabaseClient();
    const { error } = await supabase.auth.signUp({
      email: parsed.data.email,
      password: parsed.data.password,
      options: {
        data: {
          pen_name: parsed.data.penName,
        },
      },
    });

    if (error) {
      return {
        success: false,
        error: {
          code: "SIGNUP_FAILED",
          message: mapSupabaseAuthError("signup", error.message),
        },
      };
    }

    return { success: true };
  } catch (error: unknown) {
    logger.error("auth.email_signup.unexpected_error", undefined, error);
    return {
      success: false,
      error: {
        code: "UNEXPECTED_ERROR",
        message: "회원가입 중 오류가 발생했습니다. 다시 시도해주세요.",
      },
    };
  }
}

export async function forgotPasswordAction(
  formData: FormData,
): Promise<AuthActionResult> {
  const parsed = forgotPasswordSchema.safeParse({
    email: formData.get("email"),
  });

  if (!parsed.success) {
    const firstError = parsed.error.issues[0];
    return {
      success: false,
      error: { code: "VALIDATION_ERROR", message: firstError.message },
    };
  }

  try {
    const supabase = await createServerSupabaseClient();
    const { error } = await supabase.auth.resetPasswordForEmail(
      parsed.data.email,
    );

    if (error) {
      logger.warn("auth.forgot_password.suppressed_error", {
        message: error.message,
      });
      return { success: true };
    }

    return { success: true };
  } catch (error: unknown) {
    logger.error("auth.forgot_password.unexpected_error", undefined, error);
    return {
      success: false,
      error: {
        code: "UNEXPECTED_ERROR",
        message:
          "비밀번호 재설정 메일 발송 중 오류가 발생했습니다. 다시 시도해주세요.",
      },
    };
  }
}

/**
 * Starts a social OAuth flow on the server so PKCE verifier data is bound to cookies.
 */
export async function socialLoginAction(
  provider: SocialProvider,
  redirectPath: string,
): Promise<SocialLoginActionResult> {
  const safeNextPath =
    redirectPath.startsWith("/") && !redirectPath.startsWith("//")
      ? redirectPath
      : "/dashboard";
  const headerStore = await headers();
  const isVercelDeployment = Boolean(process.env.VERCEL);
  // Server Actions may not include a reliable `Origin` header. Prefer forwarded/host
  // headers so `redirectTo` stays on the same origin that received the PKCE cookies.
  const forwardedProto = headerStore
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim();
  // SECURITY: On Vercel, x-forwarded-* headers are controlled by the edge network.
  // If this app runs on different infrastructure, validate host values against
  // an allowlist before using them to build redirect origins.
  const forwardedHost = headerStore
    .get("x-forwarded-host")
    ?.split(",")[0]
    ?.trim();
  const host = forwardedHost ?? headerStore.get("host")?.split(",")[0]?.trim();
  const requestOriginFromHost = host
    ? `${forwardedProto ?? (isVercelDeployment ? "https" : "http")}://${host}`
    : null;

  const requestOriginHeader = headerStore.get("origin");
  const requestOriginFromHeader =
    requestOriginHeader && URL.canParse(requestOriginHeader)
      ? new URL(requestOriginHeader).origin
      : null;

  const vercelUrl = process.env.VERCEL_URL?.trim();
  const requestOriginFromVercel =
    vercelUrl && URL.canParse(`https://${vercelUrl}`)
      ? `https://${vercelUrl}`
      : null;

  const requestOrigin =
    requestOriginFromHost ??
    requestOriginFromHeader ??
    requestOriginFromVercel ??
    "http://localhost:3000";

  try {
    const appOrigin = resolveAppOrigin(requestOrigin);
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: `${appOrigin}/auth/callback?next=${encodeURIComponent(safeNextPath)}`,
      },
    });

    if (error) {
      return {
        success: false,
        error: {
          code: "OAUTH_START_FAILED",
          message: mapSupabaseAuthError("oauth", error.message),
        },
      };
    }

    if (!data.url) {
      return {
        success: false,
        error: {
          code: "OAUTH_REDIRECT_MISSING",
          message: "소셜 로그인 요청을 시작하지 못했습니다. 다시 시도해주세요.",
        },
      };
    }

    return {
      success: true,
      data: {
        url: data.url,
      },
    };
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : "";

    if (
      errorMessage.startsWith("Invalid public environment variables:") ||
      errorMessage.includes(
        "NEXT_PUBLIC_APP_URL must be set to a valid URL in production",
      )
    ) {
      logger.error("auth.social_login.config_error", undefined, error);
      return {
        success: false,
        error: {
          code: "CONFIG_MISSING",
          message: "로그인 설정이 완료되지 않았습니다. 잠시 후 다시 시도해주세요.",
        },
      };
    }

    logger.error("auth.social_login.unexpected_error", undefined, error);
    return {
      success: false,
      error: {
        code: "UNEXPECTED_ERROR",
        message: "로그인 중 오류가 발생했습니다. 다시 시도해주세요.",
      },
    };
  }
}

function mapSupabaseAuthError(
  flow: "login" | "signup" | "oauth",
  supabaseMessage: string,
): string {
  const normalizedMessage = supabaseMessage.toLowerCase();

  if (normalizedMessage.includes("rate limit")) {
    return "너무 많은 요청이 발생했습니다. 잠시 후 다시 시도해주세요.";
  }

  if (flow === "login") {
    return "이메일 또는 비밀번호가 올바르지 않습니다.";
  }

  if (flow === "signup" && normalizedMessage.includes("password should be at least")) {
    return "비밀번호는 8자 이상이어야 합니다.";
  }

  if (flow === "signup") {
    return "회원가입을 처리할 수 없습니다. 입력 정보를 확인 후 다시 시도해주세요.";
  }

  return "로그인 중 오류가 발생했습니다. 다시 시도해주세요.";
}

import { beforeEach, describe, expect, it, vi } from "vitest";
import { headers } from "next/headers";
import { createServerSupabaseClient } from "@/core/db/supabase/server";
import { logger } from "@/core/utils/logger";
import {
  emailLoginAction,
  emailSignupAction,
  forgotPasswordAction,
  socialLoginAction,
} from "@/features/auth/actions";

vi.mock("next/headers", () => ({
  headers: vi.fn(),
}));

vi.mock("@/core/db/supabase/server", () => ({
  createServerSupabaseClient: vi.fn(),
}));

vi.mock("@/core/utils/logger", () => ({
  logger: {
    debug: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

function createLoginFormData() {
  const formData = new FormData();
  formData.set("email", "author@example.com");
  formData.set("password", "password1234");
  return formData;
}

function createSignupFormData() {
  const formData = new FormData();
  formData.set("penName", "작가A");
  formData.set("email", "author@example.com");
  formData.set("password", "password1234");
  formData.set("agreedToTerms", "true");
  return formData;
}

function createForgotPasswordFormData() {
  const formData = new FormData();
  formData.set("email", "author@example.com");
  return formData;
}

describe("emailLoginAction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns a uniform login error for unconfirmed email responses", async () => {
    const signInWithPassword = vi.fn().mockResolvedValue({
      error: { message: "Email not confirmed" },
    });

    vi.mocked(createServerSupabaseClient).mockResolvedValue({
      auth: { signInWithPassword },
    } as never);

    const result = await emailLoginAction(createLoginFormData());

    expect(result).toEqual({
      success: false,
      error: {
        code: "LOGIN_FAILED",
        message: "이메일 또는 비밀번호가 올바르지 않습니다.",
      },
    });
  });
});

describe("emailSignupAction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns a generic signup error for already-registered emails", async () => {
    const signUp = vi.fn().mockResolvedValue({
      error: { message: "User already registered" },
    });

    vi.mocked(createServerSupabaseClient).mockResolvedValue({
      auth: { signUp },
    } as never);

    const result = await emailSignupAction(createSignupFormData());

    expect(result).toEqual({
      success: false,
      error: {
        code: "SIGNUP_FAILED",
        message: "회원가입을 처리할 수 없습니다. 입력 정보를 확인 후 다시 시도해주세요.",
      },
    });
  });
});

describe("forgotPasswordAction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns success even when Supabase returns a reset error", async () => {
    const resetPasswordForEmail = vi.fn().mockResolvedValue({
      error: { message: "User not found" },
    });

    vi.mocked(createServerSupabaseClient).mockResolvedValue({
      auth: { resetPasswordForEmail },
    } as never);

    const result = await forgotPasswordAction(createForgotPasswordFormData());

    expect(result).toEqual({ success: true });
    expect(logger.warn).toHaveBeenCalledWith(
      "auth.forgot_password.suppressed_error",
      { message: "User not found" },
    );
  });
});

describe("socialLoginAction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.unstubAllEnvs();

    vi.mocked(headers).mockResolvedValue({
      get: (name: string) => {
        if (name === "x-forwarded-proto") return "https";
        if (name === "x-forwarded-host") return "revis-preview.vercel.app";
        return null;
      },
    } as never);
  });

  it("returns CONFIG_MISSING when Supabase env validation fails", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("VERCEL_ENV", "preview");

    vi.mocked(createServerSupabaseClient).mockRejectedValue(
      new Error(
        "Invalid public environment variables: NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY",
      ),
    );

    const result = await socialLoginAction("google", "/dashboard");

    expect(result).toEqual({
      success: false,
      error: {
        code: "CONFIG_MISSING",
        message: "로그인 설정이 완료되지 않았습니다. 잠시 후 다시 시도해주세요.",
      },
    });
  });

  it("uses VERCEL_URL as origin fallback when forwarded headers are missing", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("VERCEL_URL", "revis-q5cw2gh0u-hegone1s-projects.vercel.app");
    vi.stubEnv("VERCEL", "1");

    vi.mocked(headers).mockResolvedValue({
      get: () => null,
    } as never);

    const signInWithOAuth = vi.fn().mockResolvedValue({
      data: { url: "https://example.supabase.co/auth/v1/authorize" },
      error: null,
    });

    vi.mocked(createServerSupabaseClient).mockResolvedValue({
      auth: {
        signInWithOAuth,
      },
    } as never);

    const result = await socialLoginAction("google", "/dashboard");

    expect(result).toEqual({
      success: true,
      data: { url: "https://example.supabase.co/auth/v1/authorize" },
    });

    expect(signInWithOAuth).toHaveBeenCalledWith({
      provider: "google",
      options: expect.objectContaining({
        redirectTo: expect.stringMatching(
          /^https:\/\/revis-q5cw2gh0u-hegone1s-projects\.vercel\.app\/auth\/callback\?next=/,
        ),
      }),
    });
  });
});

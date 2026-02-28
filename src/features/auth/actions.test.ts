import { beforeEach, describe, expect, it, vi } from "vitest";
import { headers } from "next/headers";
import { createServerSupabaseClient } from "@/core/db/supabase/server";
import { socialLoginAction } from "@/features/auth/actions";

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

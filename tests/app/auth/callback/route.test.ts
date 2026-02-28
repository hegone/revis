import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "../../../../app/auth/callback/route";
import { createServerSupabaseClient } from "@/core/db/supabase/server";

vi.mock("@/core/db/supabase/server", () => ({
  createServerSupabaseClient: vi.fn(),
}));

describe("GET /auth/callback", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("redirects to login when code is missing", async () => {
    const response = await GET(new Request("http://localhost:3000/auth/callback"));
    const redirectUrl = response.headers.get("location");

    expect(response.status).toBe(307);
    expect(redirectUrl).toBe("http://localhost:3000/login?error=AUTH_CALLBACK_CODE_MISSING");
  });

  it("redirects to login when Supabase code exchange fails", async () => {
    vi.mocked(createServerSupabaseClient).mockResolvedValue({
      auth: {
        exchangeCodeForSession: vi.fn().mockResolvedValue({
          data: {
            user: null,
            session: null,
          },
          error: {
            message: "exchange failed",
          },
        }),
      },
    } as never);

    const response = await GET(new Request("http://localhost:3000/auth/callback?code=oauth-code"));
    const redirectUrl = response.headers.get("location");
    const redirectLocation = redirectUrl ? new URL(redirectUrl) : null;

    expect(response.status).toBe(307);
    expect(redirectLocation?.origin).toBe("http://localhost:3000");
    expect(redirectLocation?.pathname).toBe("/login");
    expect(redirectLocation?.searchParams.get("error")).toBe("AUTH_CALLBACK_FAILED");
    expect(redirectLocation?.searchParams.get("debug")).toBe("exchange failed");
  });

  it("redirects to dashboard on successful session exchange", async () => {
    vi.mocked(createServerSupabaseClient).mockResolvedValue({
      auth: {
        exchangeCodeForSession: vi.fn().mockResolvedValue({
          data: {
            user: {
              id: "user-1",
            },
            session: {
              access_token: "token",
            },
          },
          error: null,
        }),
      },
    } as never);

    const response = await GET(
      new Request("http://localhost:3000/auth/callback?code=oauth-code&next=%2Fworks"),
    );
    const redirectUrl = response.headers.get("location");

    expect(response.status).toBe(307);
    expect(redirectUrl).toBe("http://localhost:3000/works");
  });

  it("uses NEXT_PUBLIC_APP_URL as canonical redirect origin when configured", async () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://revis.example.com");
    vi.stubEnv("NODE_ENV", "production");
    vi.mocked(createServerSupabaseClient).mockResolvedValue({
      auth: {
        exchangeCodeForSession: vi.fn().mockResolvedValue({
          data: {
            user: {
              id: "user-1",
            },
            session: {
              access_token: "token",
            },
          },
          error: null,
        }),
      },
    } as never);

    const response = await GET(
      new Request("http://malicious.example/auth/callback?code=oauth-code&next=%2Fworks"),
    );
    const redirectUrl = response.headers.get("location");

    expect(response.status).toBe(307);
    expect(redirectUrl).toBe("https://revis.example.com/works");
  });

  it.each(["google", "kakao", "naver"])(
    "uses the same callback path behavior for %s provider",
    async (provider) => {
      vi.mocked(createServerSupabaseClient).mockResolvedValue({
        auth: {
          exchangeCodeForSession: vi.fn().mockResolvedValue({
            data: {
              user: {
                id: "user-1",
              },
              session: {
                access_token: "token",
              },
            },
            error: null,
          }),
        },
      } as never);

      const response = await GET(
        new Request(
          `http://localhost:3000/auth/callback?code=oauth-code&provider=${provider}&next=%2Fdashboard`,
        ),
      );
      const redirectUrl = response.headers.get("location");

      expect(response.status).toBe(307);
      expect(redirectUrl).toBe("http://localhost:3000/dashboard");
    },
  );
});

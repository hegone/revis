import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { middleware } from "../middleware";
import { createServerClient } from "@supabase/ssr";

vi.mock("@supabase/ssr", () => ({
  createServerClient: vi.fn(),
}));

describe("middleware", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.unstubAllEnvs();
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon-key");
  });

  it("redirects unauthenticated protected route access to login with next path", async () => {
    vi.mocked(createServerClient).mockReturnValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: {
            user: null,
          },
          error: null,
        }),
      },
    } as never);

    const response = await middleware(new NextRequest("http://localhost:3000/dashboard"));
    const redirectLocation = response.headers.get("location");

    expect(response.status).toBe(307);
    expect(redirectLocation).toBe("http://localhost:3000/login?next=%2Fdashboard");
    expect(createServerClient).toHaveBeenCalledWith(
      "https://example.supabase.co",
      "anon-key",
      expect.objectContaining({
        cookieOptions: expect.objectContaining({
          path: "/",
          sameSite: "lax",
          httpOnly: true,
          secure: false,
        }),
      }),
    );
  });

  it("allows authenticated protected route access", async () => {
    vi.mocked(createServerClient).mockReturnValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: {
            user: {
              id: "user-1",
            },
          },
          error: null,
        }),
      },
    } as never);

    const response = await middleware(new NextRequest("http://localhost:3000/dashboard"));

    expect(response.status).toBe(200);
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  it("passes through routes that are not protected", async () => {
    const response = await middleware(new NextRequest("http://localhost:3000/pricing"));

    expect(response.status).toBe(200);
    expect(response.headers.get("x-middleware-next")).toBe("1");
    expect(createServerClient).not.toHaveBeenCalled();
  });
});

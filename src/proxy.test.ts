import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { config, proxy } from "../proxy";
import { createServerClient } from "@supabase/ssr";

vi.mock("@supabase/ssr", () => ({
  createServerClient: vi.fn(),
}));

describe("proxy", () => {
  function expectCspHeader(response: Response) {
    const cspHeader = response.headers.get("content-security-policy");
    expect(cspHeader).toBeTruthy();
    expect(cspHeader).toContain("default-src 'self'");
    expect(cspHeader).toContain("script-src 'self' 'unsafe-inline'");
    expect(cspHeader).not.toContain("'strict-dynamic'");
  }

  beforeEach(() => {
    vi.clearAllMocks();
    vi.unstubAllEnvs();
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon-key");
  });

  it("redirects unauthenticated protected route access to login with next path", async () => {
    vi.mocked(createServerClient).mockReturnValue({
      auth: {
        getSession: vi.fn().mockResolvedValue({
          data: {
            session: null,
          },
          error: null,
        }),
      },
    } as never);

    const response = await proxy(new NextRequest("http://localhost:3000/dashboard"));
    const redirectLocation = response.headers.get("location");

    expect(response.status).toBe(307);
    expect(redirectLocation).toBe("http://localhost:3000/login?next=%2Fdashboard");
    expectCspHeader(response);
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
        getSession: vi.fn().mockResolvedValue({
          data: {
            session: {
              user: { id: "user-1" },
              access_token: "token",
            },
          },
          error: null,
        }),
      },
    } as never);

    const response = await proxy(new NextRequest("http://localhost:3000/dashboard"));

    expect(response.status).toBe(200);
    expect(response.headers.get("x-middleware-next")).toBe("1");
    expectCspHeader(response);
  });

  it("passes through routes that are not protected", async () => {
    const response = await proxy(new NextRequest("http://localhost:3000/pricing"));

    expect(response.status).toBe(200);
    expect(response.headers.get("x-middleware-next")).toBe("1");
    expectCspHeader(response);
    expect(createServerClient).not.toHaveBeenCalled();
  });

  it("uses a matcher that excludes API/static routes and prefetch requests", () => {
    expect(config).toEqual({
      matcher: [
        {
          source: "/((?!api|_next/static|_next/image|favicon.ico).*)",
          missing: [
            { type: "header", key: "next-router-prefetch" },
            { type: "header", key: "purpose", value: "prefetch" },
          ],
        },
      ],
    });
  });
});

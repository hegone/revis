import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "../../../../../app/api/auth/logout/route";
import { createServerSupabaseClient } from "@/core/db/supabase/server";
import { getAuthUserOrNull } from "@/core/auth/auth-session";

vi.mock("@/core/db/supabase/server", () => ({
  createServerSupabaseClient: vi.fn(),
}));

vi.mock("@/core/auth/auth-session", () => ({
  getAuthUserOrNull: vi.fn(),
}));

describe("POST /api/auth/logout", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns UNAUTHORIZED when no authenticated user exists", async () => {
    vi.mocked(getAuthUserOrNull).mockResolvedValue(null);

    const response = await POST(new Request("http://localhost:3000/api/auth/logout", { method: "POST" }));
    const body = await response.json();

    expect(response.status).toBe(401);
    expect(body).toEqual({
      error: {
        code: "UNAUTHORIZED",
        message: "인증이 필요합니다",
      },
    });
  });

  it("returns success when signOut succeeds", async () => {
    vi.mocked(getAuthUserOrNull).mockResolvedValue({
      id: "user-1",
      email: "author@example.com",
    });

    vi.mocked(createServerSupabaseClient).mockResolvedValue({
      auth: {
        signOut: vi.fn().mockResolvedValue({
          error: null,
        }),
      },
    } as never);

    const response = await POST(new Request("http://localhost:3000/api/auth/logout", { method: "POST" }));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toEqual({
      data: {
        success: true,
      },
    });
  });

  it("returns typed error payload when signOut fails", async () => {
    vi.mocked(getAuthUserOrNull).mockResolvedValue({
      id: "user-1",
      email: "author@example.com",
    });

    vi.mocked(createServerSupabaseClient).mockResolvedValue({
      auth: {
        signOut: vi.fn().mockResolvedValue({
          error: {
            message: "failed to revoke session",
          },
        }),
      },
    } as never);

    const response = await POST(new Request("http://localhost:3000/api/auth/logout", { method: "POST" }));
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body).toEqual({
      error: {
        code: "AUTH_SIGNOUT_FAILED",
        message: "로그아웃에 실패했습니다",
      },
    });
  });
});

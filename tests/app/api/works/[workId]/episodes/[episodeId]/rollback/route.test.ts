import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import { POST } from "../../../../../../../../app/api/works/[workId]/episodes/[episodeId]/rollback/route";
import { createServerSupabaseClient } from "@/core/db/supabase/server";
import { requireAuth } from "@/core/auth/auth-session";
import { rollbackEpisodeToVersionForUser } from "@/features/works/services/episode-version-service";

vi.mock("@/core/db/supabase/server", () => ({
  createServerSupabaseClient: vi.fn(),
}));

vi.mock("@/core/auth/auth-session", () => ({
  AuthError: class AuthError extends Error {},
  requireAuth: vi.fn(),
}));

vi.mock("@/features/works/services/episode-version-service", () => ({
  rollbackEpisodeToVersionForUser: vi.fn(),
}));

function createRollbackRequest() {
  return new Request("http://localhost:3000/api/works/w/episodes/e/rollback", {
    method: "POST",
    body: JSON.stringify({ target_version_no: 12 }),
    headers: { "content-type": "application/json" },
  }) as unknown as NextRequest;
}

describe("POST /api/works/:workId/episodes/:episodeId/rollback", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("returns restored_version_no and new_version on success", async () => {
    vi.mocked(createServerSupabaseClient).mockResolvedValue({} as never);
    vi.mocked(requireAuth).mockResolvedValue({
      id: "user-1",
      email: "author@example.com",
    });
    vi.mocked(rollbackEpisodeToVersionForUser).mockResolvedValue({
      success: true,
      data: {
        restoredVersionNo: 12,
        newVersion: 26,
      },
    });

    const response = await POST(
      createRollbackRequest(),
      {
        params: Promise.resolve({
          workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
          episodeId: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
        }),
      },
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toEqual({
      data: {
        restored_version_no: 12,
        new_version: 26,
      },
    });
  });

  it("rate-limits rapid rollback requests", async () => {
    vi.mocked(createServerSupabaseClient).mockResolvedValue({} as never);
    vi.mocked(requireAuth).mockResolvedValue({
      id: "rate-limit-user-3",
      email: "author@example.com",
    });
    vi.mocked(rollbackEpisodeToVersionForUser).mockResolvedValue({
      success: true,
      data: {
        restoredVersionNo: 12,
        newVersion: 26,
      },
    });

    let response: Response | null = null;
    for (let attempt = 0; attempt < 61; attempt += 1) {
      response = await POST(createRollbackRequest(), {
        params: Promise.resolve({
          workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
          episodeId: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
        }),
      });
    }

    const body = await response!.json();
    expect(response!.status).toBe(429);
    expect(body).toEqual({
      error: {
        code: "RATE_LIMITED",
        message: "요청이 너무 많습니다. 잠시 후 다시 시도해주세요.",
        details: {
          retryAfterSeconds: expect.any(Number),
        },
      },
    });
    expect(rollbackEpisodeToVersionForUser).toHaveBeenCalledTimes(60);
  });
});

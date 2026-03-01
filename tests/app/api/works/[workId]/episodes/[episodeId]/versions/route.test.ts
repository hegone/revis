import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import { GET, POST } from "../../../../../../../../app/api/works/[workId]/episodes/[episodeId]/versions/route";
import { createServerSupabaseClient } from "@/core/db/supabase/server";
import { requireAuth } from "@/core/auth/auth-session";
import {
  createEpisodeVersionSnapshotForUser,
  listEpisodeVersionsForUser,
} from "@/features/works/services/episode-version-service";

vi.mock("@/core/db/supabase/server", () => ({
  createServerSupabaseClient: vi.fn(),
}));

vi.mock("@/core/auth/auth-session", () => ({
  AuthError: class AuthError extends Error {},
  requireAuth: vi.fn(),
}));

vi.mock("@/features/works/services/episode-version-service", () => ({
  listEpisodeVersionsForUser: vi.fn(),
  createEpisodeVersionSnapshotForUser: vi.fn(),
}));

function createVersionRequest() {
  return new Request("http://localhost:3000/api/works/w/episodes/e/versions", {
    method: "POST",
    body: JSON.stringify({ trigger: "manual" }),
    headers: { "content-type": "application/json" },
  }) as unknown as NextRequest;
}

describe("GET/POST /api/works/:workId/episodes/:episodeId/versions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("returns versions list on success", async () => {
    vi.mocked(createServerSupabaseClient).mockResolvedValue({} as never);
    vi.mocked(requireAuth).mockResolvedValue({
      id: "user-1",
      email: "author@example.com",
    });
    vi.mocked(listEpisodeVersionsForUser).mockResolvedValue({
      success: true,
      data: {
        versions: [
          {
            id: "v1",
            episodeId: "episode-1",
            versionNo: 12,
            charCount: 123,
            trigger: "manual",
            createdAt: "2026-02-28T00:00:10.000Z",
          },
        ],
      },
    });

    const response = await GET({} as unknown as NextRequest, {
      params: Promise.resolve({
        workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
        episodeId: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
      }),
    });
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.data.versions).toHaveLength(1);
    expect(body.data.versions[0].versionNo).toBe(12);
  });

  it("creates a version snapshot on success", async () => {
    vi.mocked(createServerSupabaseClient).mockResolvedValue({} as never);
    vi.mocked(requireAuth).mockResolvedValue({
      id: "user-1",
      email: "author@example.com",
    });
    vi.mocked(createEpisodeVersionSnapshotForUser).mockResolvedValue({
      success: true,
      data: {
        version: {
          id: "v1",
          episodeId: "episode-1",
          versionNo: 12,
          charCount: 123,
          trigger: "manual",
          createdAt: "2026-02-28T00:00:10.000Z",
        },
      },
    });

    const response = await POST(
      createVersionRequest(),
      {
        params: Promise.resolve({
          workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
          episodeId: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
        }),
      },
    );
    const body = await response.json();

    expect(response.status).toBe(201);
    expect(body.data.version.versionNo).toBe(12);
  });

  it("rate-limits rapid snapshot creation requests", async () => {
    vi.mocked(createServerSupabaseClient).mockResolvedValue({} as never);
    vi.mocked(requireAuth).mockResolvedValue({
      id: "rate-limit-user-2",
      email: "author@example.com",
    });
    vi.mocked(createEpisodeVersionSnapshotForUser).mockResolvedValue({
      success: true,
      data: {
        version: {
          id: "v1",
          episodeId: "episode-1",
          versionNo: 12,
          charCount: 123,
          trigger: "manual",
          createdAt: "2026-02-28T00:00:10.000Z",
        },
      },
    });

    let response: Response | null = null;
    for (let attempt = 0; attempt < 61; attempt += 1) {
      response = await POST(createVersionRequest(), {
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
    expect(createEpisodeVersionSnapshotForUser).toHaveBeenCalledTimes(60);
  });
});

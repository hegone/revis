import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import { GET, PATCH } from "../../../../../../../app/api/works/[workId]/episodes/[episodeId]/route";
import { createServerSupabaseClient } from "@/core/db/supabase/server";
import { requireAuth } from "@/core/auth/auth-session";
import { getEpisodeForWorkForUser } from "@/features/works/services/works-service";
import { autosaveEpisodeForUser } from "@/features/works/services/episode-editor-service";

vi.mock("@/core/db/supabase/server", () => ({
  createServerSupabaseClient: vi.fn(),
}));

vi.mock("@/core/auth/auth-session", () => ({
  AuthError: class AuthError extends Error {},
  requireAuth: vi.fn(),
}));

vi.mock("@/features/works/services/works-service", () => ({
  getEpisodeForWorkForUser: vi.fn(),
}));

vi.mock("@/features/works/services/episode-editor-service", () => ({
  autosaveEpisodeForUser: vi.fn(),
}));

describe("GET/PATCH /api/works/:workId/episodes/:episodeId", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("returns VALIDATION_ERROR when params are invalid", async () => {
    const response = await GET({} as unknown as NextRequest, {
      params: Promise.resolve({ workId: "not-a-uuid", episodeId: "also-not" }),
    });
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body).toEqual({
      error: {
        code: "VALIDATION_ERROR",
        message: "작품 ID 형식이 올바르지 않습니다.",
      },
    });
  });

  it("returns episode payload on success", async () => {
    vi.mocked(createServerSupabaseClient).mockResolvedValue({} as never);
    vi.mocked(requireAuth).mockResolvedValue({
      id: "user-1",
      email: "author@example.com",
    });
    vi.mocked(getEpisodeForWorkForUser).mockResolvedValue({
      success: true,
      data: {
        episode: {
          id: "episode-1",
          workId: "work-1",
          episodeNumber: 1,
          episodeType: "main",
          title: "1화",
          contentJson: { type: "doc" },
          contentText: "안녕",
          charCount: 2,
          charCountWithSpaces: 2,
          status: "draft",
          writingTimeSeconds: 0,
          version: 1,
          lastSnapshotAt: null,
          createdAt: "2026-02-28T00:00:00.000Z",
          updatedAt: "2026-02-28T00:00:00.000Z",
        },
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
    expect(body.data.episode.id).toBe("episode-1");
  });

  it("returns VALIDATION_ERROR when request body is not JSON", async () => {
    const response = await PATCH(
      new Request("http://localhost:3000/api/works/w/episodes/e", {
        method: "PATCH",
        body: "not-json",
        headers: { "content-type": "application/json" },
      }) as unknown as NextRequest,
      {
        params: Promise.resolve({
          workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
          episodeId: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
        }),
      },
    );
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body).toEqual({
      error: {
        code: "VALIDATION_ERROR",
        message: "요청 본문 형식이 올바르지 않습니다.",
      },
    });
  });

  it("returns saved_at and version on autosave success", async () => {
    vi.mocked(createServerSupabaseClient).mockResolvedValue({} as never);
    vi.mocked(requireAuth).mockResolvedValue({
      id: "user-1",
      email: "author@example.com",
    });
    vi.mocked(autosaveEpisodeForUser).mockResolvedValue({
      success: true,
      data: {
        savedAt: "2026-02-28T00:00:10.000Z",
        version: 4,
      },
    });

    const response = await PATCH(
      new Request("http://localhost:3000/api/works/w/episodes/e", {
        method: "PATCH",
        body: JSON.stringify({
          content_json: { type: "doc" },
          content_text: "a b\n",
          writing_time_delta_seconds: 30,
          client_version: 3,
        }),
        headers: { "content-type": "application/json" },
      }) as unknown as NextRequest,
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
        saved_at: "2026-02-28T00:00:10.000Z",
        version: 4,
      },
    });
  });
});


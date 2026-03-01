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

function createAutosaveRequest(body: Record<string, unknown>) {
  return new Request("http://localhost:3000/api/works/w/episodes/e", {
    method: "PATCH",
    body: JSON.stringify(body),
    headers: { "content-type": "application/json" },
  }) as unknown as NextRequest;
}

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
      createAutosaveRequest({
        content_json: { type: "doc" },
        content_text: "a b\n",
        writing_time_delta_seconds: 30,
        client_version: 3,
      }),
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
        savedAt: "2026-02-28T00:00:10.000Z",
        version: 4,
      },
    });
  });

  it("rejects autosave payloads with oversized content_text", async () => {
    const response = await PATCH(
      createAutosaveRequest({
        content_json: { type: "doc" },
        content_text: "가".repeat(100_001),
        writing_time_delta_seconds: 30,
        client_version: 1,
      }),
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
        message: "본문은 100,000자를 초과할 수 없습니다.",
      },
    });
  });

  it("rejects autosave payloads with oversized content_json", async () => {
    const response = await PATCH(
      createAutosaveRequest({
        content_json: { oversized: "a".repeat(5_000_001) },
        content_text: "유효한 본문",
        writing_time_delta_seconds: 30,
        client_version: 1,
      }),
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
        message: "에디터 콘텐츠가 허용 크기를 초과합니다.",
      },
    });
  });

  it("rejects autosave payloads when writing_time_delta_seconds exceeds one day", async () => {
    const response = await PATCH(
      createAutosaveRequest({
        content_json: { type: "doc" },
        content_text: "유효한 본문",
        writing_time_delta_seconds: 86_401,
        client_version: 1,
      }),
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
        message: "집필 시간 증분 값이 유효하지 않습니다.",
      },
    });
  });

  it("rate-limits write bursts per user", async () => {
    vi.mocked(createServerSupabaseClient).mockResolvedValue({} as never);
    vi.mocked(requireAuth).mockResolvedValue({
      id: "rate-limit-user-1",
      email: "author@example.com",
    });
    vi.mocked(autosaveEpisodeForUser).mockResolvedValue({
      success: true,
      data: {
        savedAt: "2026-03-01T00:00:10.000Z",
        version: 5,
      },
    });

    let response: Response | null = null;
    for (let attempt = 0; attempt < 61; attempt += 1) {
      response = await PATCH(
        createAutosaveRequest({
          content_json: { type: "doc" },
          content_text: "rate limit check",
          writing_time_delta_seconds: 10,
          client_version: 2,
        }),
        {
          params: Promise.resolve({
            workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
            episodeId: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
          }),
        },
      );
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
    expect(autosaveEpisodeForUser).toHaveBeenCalledTimes(60);
  });
});

import { beforeEach, describe, expect, it, vi } from "vitest";
import { requireAuth, AuthError } from "@/core/auth/auth-session";
import { createServerSupabaseClient } from "@/core/db/supabase/server";
import {
  createEpisodeAction,
  createWorkAction,
  reorderEpisodesAction,
  updateEpisodeAction,
} from "@/features/works/actions";
import {
  createEpisodeForWorkForUser,
  createWorkForUser,
  reorderEpisodesForWorkForUser,
  updateEpisodeForWorkForUser,
} from "@/features/works/services/works-service";

vi.mock("@/core/auth/auth-session", () => ({
  requireAuth: vi.fn(),
  AuthError: class extends Error {
    code: "UNAUTHORIZED";
    status: number;

    constructor(code: "UNAUTHORIZED", status: number, message: string) {
      super(message);
      this.code = code;
      this.status = status;
    }
  },
}));

vi.mock("@/core/db/supabase/server", () => ({
  createServerSupabaseClient: vi.fn(),
}));

vi.mock("@/features/works/services/works-service", () => ({
  createEpisodeForWorkForUser: vi.fn(),
  createWorkForUser: vi.fn(),
  reorderEpisodesForWorkForUser: vi.fn(),
  updateEpisodeForWorkForUser: vi.fn(),
}));

vi.mock("@/core/utils/logger", () => ({
  logger: {
    debug: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

describe("works actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(createServerSupabaseClient).mockResolvedValue({} as never);
    vi.mocked(requireAuth).mockResolvedValue({
      id: "3f8608dc-17ce-4219-974f-d5cb74e6f55e",
      email: "test@example.com",
    });
  });

  it("returns VALIDATION_ERROR when createWorkAction input is invalid", async () => {
    const result = await createWorkAction({
      title: "",
      genre: "판타지",
      platform: "invalid-platform",
    });

    expect(result).toEqual({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "작품 제목을 입력해주세요.",
      },
    });
  });

  it("returns service error for free plan limit", async () => {
    vi.mocked(createWorkForUser).mockResolvedValue({
      success: false,
      error: {
        code: "PLAN_LIMIT_EXCEEDED",
        message: "무료 플랜은 작품을 1개까지만 생성할 수 있습니다.",
      },
    });

    const result = await createWorkAction({
      title: "신작",
      genre: "판타지",
      platform: "kakaopage",
    });

    expect(result).toEqual({
      success: false,
      error: {
        code: "PLAN_LIMIT_EXCEEDED",
        message: "무료 플랜은 작품을 1개까지만 생성할 수 있습니다.",
      },
    });
  });

  it("returns UNAUTHORIZED when auth is missing", async () => {
    vi.mocked(requireAuth).mockRejectedValue(
      new AuthError("UNAUTHORIZED", 401, "인증이 필요합니다"),
    );

    const result = await createWorkAction({
      title: "신작",
      genre: "판타지",
      platform: "kakaopage",
    });

    expect(result).toEqual({
      success: false,
      error: {
        code: "UNAUTHORIZED",
        message: "인증이 필요합니다",
      },
    });
  });

  it("returns VALIDATION_ERROR when reorder payload has duplicate IDs", async () => {
    const duplicateId = "667d7f52-c2db-4f63-bbda-51df2747d2e5";

    const result = await reorderEpisodesAction({
      workId: "c4ef6f70-f4e4-4614-9826-145e32ff8fcd",
      episodeIds: [duplicateId, duplicateId],
    });

    expect(result).toEqual({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "회차 ID는 중복 없이 전달해야 합니다.",
      },
    });
  });

  it("returns success payload when reorder service succeeds", async () => {
    vi.mocked(reorderEpisodesForWorkForUser).mockResolvedValue({
      success: true,
      data: {
        episodes: [
          {
            id: "d82e16f3-6ba7-42eb-9f4b-7a65f31cb651",
            workId: "c4ef6f70-f4e4-4614-9826-145e32ff8fcd",
            episodeNumber: 1,
            episodeType: "main",
            title: "1화",
            contentJson: null,
            contentText: null,
            charCount: 0,
            charCountWithSpaces: 0,
            status: "draft",
            writingTimeSeconds: 0,
            version: 1,
            lastSnapshotAt: null,
            createdAt: "2026-02-28T00:00:00.000Z",
            updatedAt: "2026-02-28T00:00:00.000Z",
          },
        ],
      },
    });

    const result = await reorderEpisodesAction({
      workId: "c4ef6f70-f4e4-4614-9826-145e32ff8fcd",
      episodeIds: ["d82e16f3-6ba7-42eb-9f4b-7a65f31cb651"],
    });

    expect(result).toEqual({
      success: true,
      data: {
        episodes: [
          {
            id: "d82e16f3-6ba7-42eb-9f4b-7a65f31cb651",
            workId: "c4ef6f70-f4e4-4614-9826-145e32ff8fcd",
            episodeNumber: 1,
            episodeType: "main",
            title: "1화",
            contentJson: null,
            contentText: null,
            charCount: 0,
            charCountWithSpaces: 0,
            status: "draft",
            writingTimeSeconds: 0,
            version: 1,
            lastSnapshotAt: null,
            createdAt: "2026-02-28T00:00:00.000Z",
            updatedAt: "2026-02-28T00:00:00.000Z",
          },
        ],
      },
    });
  });

  it("allows episodeNumber 0 for prologue", async () => {
    vi.mocked(createEpisodeForWorkForUser).mockResolvedValue({
      success: true,
      data: {
        episode: {
          id: "d82e16f3-6ba7-42eb-9f4b-7a65f31cb651",
          workId: "c4ef6f70-f4e4-4614-9826-145e32ff8fcd",
          episodeNumber: 0,
          episodeType: "prologue",
          title: "프롤로그",
          contentJson: null,
          contentText: null,
          charCount: 0,
          charCountWithSpaces: 0,
          status: "draft",
          writingTimeSeconds: 0,
          version: 1,
          lastSnapshotAt: null,
          createdAt: "2026-02-28T00:00:00.000Z",
          updatedAt: "2026-02-28T00:00:00.000Z",
        },
      },
    });

    const result = await createEpisodeAction({
      workId: "c4ef6f70-f4e4-4614-9826-145e32ff8fcd",
      episodeNumber: 0,
      episodeType: "prologue",
      title: "프롤로그",
    });

    expect(result).toEqual({
      success: true,
      data: {
        episode: {
          id: "d82e16f3-6ba7-42eb-9f4b-7a65f31cb651",
          workId: "c4ef6f70-f4e4-4614-9826-145e32ff8fcd",
          episodeNumber: 0,
          episodeType: "prologue",
          title: "프롤로그",
          contentJson: null,
          contentText: null,
          charCount: 0,
          charCountWithSpaces: 0,
          status: "draft",
          writingTimeSeconds: 0,
          version: 1,
          lastSnapshotAt: null,
          createdAt: "2026-02-28T00:00:00.000Z",
          updatedAt: "2026-02-28T00:00:00.000Z",
        },
      },
    });
  });

  it("rejects unknown episodeType values", async () => {
    vi.mocked(createEpisodeForWorkForUser).mockResolvedValue({
      success: true,
      data: {
        episode: {
          id: "d82e16f3-6ba7-42eb-9f4b-7a65f31cb651",
          workId: "c4ef6f70-f4e4-4614-9826-145e32ff8fcd",
          episodeNumber: 0,
          episodeType: "main",
          title: "임시",
          contentJson: null,
          contentText: null,
          charCount: 0,
          charCountWithSpaces: 0,
          status: "draft",
          writingTimeSeconds: 0,
          version: 1,
          lastSnapshotAt: null,
          createdAt: "2026-02-28T00:00:00.000Z",
          updatedAt: "2026-02-28T00:00:00.000Z",
        },
      },
    });

    const result = await createEpisodeAction({
      workId: "c4ef6f70-f4e4-4614-9826-145e32ff8fcd",
      episodeNumber: 0,
      episodeType: "invalid-type",
      title: "프롤로그",
    });

    expect(result).toMatchObject({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
      },
    });
    expect(createEpisodeForWorkForUser).not.toHaveBeenCalled();
  });

  it("rejects updateEpisodeAction when contentText exceeds the security limit", async () => {
    const result = await updateEpisodeAction({
      workId: "c4ef6f70-f4e4-4614-9826-145e32ff8fcd",
      episodeId: "d82e16f3-6ba7-42eb-9f4b-7a65f31cb651",
      contentText: "가".repeat(100_001),
    });

    expect(result).toEqual({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "본문은 100,000자를 초과할 수 없습니다.",
      },
    });
    expect(updateEpisodeForWorkForUser).not.toHaveBeenCalled();
  });
});

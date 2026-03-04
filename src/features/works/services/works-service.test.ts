import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthenticatedUser } from "@/core/auth/auth-session";
import {
  archiveWorkForUser,
  createWorkForUser,
  deleteEpisodeForWorkForUser,
  getWorkForUser,
  listEpisodeSummariesForWorkForUser,
  reorderEpisodesForWorkForUser,
  updateWorkForUser,
  updateEpisodeStatusForUser,
} from "@/features/works/services/works-service";
import { RepositoryError } from "@/core/db/repository-error";
import { worksRepository } from "@/features/works/data/works-repository";
import { episodesRepository } from "@/features/works/data/episodes-repository";
import { episodeVersionsRepository } from "@/features/works/data/episode-versions-repository";

vi.mock("@/features/works/data/works-repository", () => ({
  worksRepository: {
    getUserPlanById: vi.fn(),
    countNonArchivedWorksForUser: vi.fn(),
    createWorkForUser: vi.fn(),
    getWorkByIdForUser: vi.fn(),
    updateWorkForUser: vi.fn(),
    archiveWorkForUser: vi.fn(),
  },
}));

vi.mock("@/features/works/data/episodes-repository", () => ({
  episodesRepository: {
    listEpisodeSummariesByWorkForUser: vi.fn(),
    listEpisodesByWorkForUser: vi.fn(),
    getEpisodeByIdForWork: vi.fn(),
    deleteEpisodeForWork: vi.fn(),
    reorderEpisodesByIdsForWork: vi.fn(),
    updateEpisodeStatusForWork: vi.fn(),
  },
}));

vi.mock("@/features/works/data/episode-versions-repository", () => ({
  episodeVersionsRepository: {
    createSnapshotForEpisode: vi.fn(),
  },
}));

const authenticatedUser: AuthenticatedUser = {
  id: "dcd675f0-392c-4356-b840-566cf4f08e30",
  email: "test@example.com",
};

describe("works-service", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("returns PLAN_LIMIT_EXCEEDED when free plan already has one non-archived work", async () => {
    vi.mocked(worksRepository.getUserPlanById).mockResolvedValue("free");
    vi.mocked(worksRepository.countNonArchivedWorksForUser).mockResolvedValue(1);

    const result = await createWorkForUser(
      { title: "신작", genre: "판타지", platform: "kakaopage" },
      { supabaseClient: {} as never, user: authenticatedUser },
    );

    expect(result).toEqual({
      success: false,
      error: {
        code: "PLAN_LIMIT_EXCEEDED",
        message: "무료 플랜은 작품을 1개까지만 생성할 수 있습니다.",
        details: {
          current: 1,
          limit: 1,
          plan: "free",
        },
      },
    });
  });

  it("returns PLAN_LIMIT_EXCEEDED when repository detects concurrent free-plan limit race", async () => {
    vi.mocked(worksRepository.getUserPlanById).mockResolvedValue("free");
    vi.mocked(worksRepository.countNonArchivedWorksForUser).mockResolvedValue(0);
    vi.mocked(worksRepository.createWorkForUser).mockRejectedValue(
      new RepositoryError(
        "WORK_PLAN_LIMIT_EXCEEDED",
        "무료 플랜은 작품을 1개까지만 생성할 수 있습니다.",
        "P0001",
      ),
    );

    const result = await createWorkForUser(
      { title: "신작", genre: "판타지", platform: "kakaopage" },
      { supabaseClient: {} as never, user: authenticatedUser },
    );

    expect(result).toEqual({
      success: false,
      error: {
        code: "PLAN_LIMIT_EXCEEDED",
        message: "무료 플랜은 작품을 1개까지만 생성할 수 있습니다.",
        details: {
          limit: 1,
          plan: "free",
        },
      },
    });
  });

  it("lists episode summaries without loading episode content fields", async () => {
    vi.mocked(worksRepository.getWorkByIdForUser).mockResolvedValue({
      id: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
      userId: authenticatedUser.id,
      title: "작품",
      genre: "판타지",
      platform: "kakaopage",
      status: "active",
      settings: {},
      createdAt: "2026-02-28T00:00:00.000Z",
      updatedAt: "2026-02-28T00:00:00.000Z",
    });
    vi.mocked(episodesRepository.listEpisodeSummariesByWorkForUser).mockResolvedValue([
      {
        id: "31bb9184-b357-449b-95e2-cf36b32f5fdb",
        workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
        episodeNumber: 1,
        episodeType: "main",
        title: "1화",
        charCount: 0,
        charCountWithSpaces: 0,
        status: "draft",
        writingTimeSeconds: 0,
        version: 1,
        lastSnapshotAt: null,
        createdAt: "2026-02-28T00:00:00.000Z",
        updatedAt: "2026-02-28T00:00:00.000Z",
      },
    ]);

    const result = await listEpisodeSummariesForWorkForUser(
      { workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc" },
      { supabaseClient: {} as never, user: authenticatedUser },
    );

    expect(episodesRepository.listEpisodeSummariesByWorkForUser).toHaveBeenCalledWith(
      {} as never,
      { workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc" },
    );
    expect(result).toEqual({
      success: true,
      data: {
        episodes: [
          {
            id: "31bb9184-b357-449b-95e2-cf36b32f5fdb",
            workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
            episodeNumber: 1,
            episodeType: "main",
            title: "1화",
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

  it("reuses one active-work lookup across get-work and list-episodes summary reads in the same request context", async () => {
    const supabaseClient = {} as never;
    const workId = "ecafba6f-f6a4-412c-a507-9de05804d6dc";

    vi.mocked(worksRepository.getWorkByIdForUser).mockResolvedValue({
      id: workId,
      userId: authenticatedUser.id,
      title: "작품",
      genre: "판타지",
      platform: "kakaopage",
      status: "active",
      settings: {},
      createdAt: "2026-02-28T00:00:00.000Z",
      updatedAt: "2026-02-28T00:00:00.000Z",
    });
    vi.mocked(episodesRepository.listEpisodeSummariesByWorkForUser).mockResolvedValue([]);

    const context = { supabaseClient, user: authenticatedUser };
    const [workResult, summariesResult] = await Promise.all([
      getWorkForUser({ workId, includeArchived: false }, context),
      listEpisodeSummariesForWorkForUser({ workId }, context),
    ]);

    expect(workResult.success).toBe(true);
    expect(summariesResult.success).toBe(true);
    expect(worksRepository.getWorkByIdForUser).toHaveBeenCalledTimes(1);
  });

  it("evicts rejected active-work lookup promise and retries a subsequent get", async () => {
    const supabaseClient = {} as never;
    const workId = "ecafba6f-f6a4-412c-a507-9de05804d6dc";
    vi.mocked(worksRepository.getWorkByIdForUser)
      .mockRejectedValueOnce(new RepositoryError("WORK_QUERY_FAILED", "실패", "500"))
      .mockResolvedValueOnce({
        id: workId,
        userId: authenticatedUser.id,
        title: "작품",
        genre: "판타지",
        platform: "kakaopage",
        status: "active",
        settings: {},
        createdAt: "2026-02-28T00:00:00.000Z",
        updatedAt: "2026-02-28T00:00:00.000Z",
      });

    const context = { supabaseClient, user: authenticatedUser };
    const first = await getWorkForUser({ workId, includeArchived: false }, context);
    const second = await getWorkForUser({ workId, includeArchived: false }, context);

    expect(first.success).toBe(false);
    expect(second.success).toBe(true);
    expect(worksRepository.getWorkByIdForUser).toHaveBeenCalledTimes(2);
  });

  it("invalidates cached active-work lookup after update and refetches current row", async () => {
    const supabaseClient = {} as never;
    const workId = "ecafba6f-f6a4-412c-a507-9de05804d6dc";
    vi.mocked(worksRepository.getWorkByIdForUser)
      .mockResolvedValueOnce({
        id: workId,
        userId: authenticatedUser.id,
        title: "작품",
        genre: "판타지",
        platform: "kakaopage",
        status: "active",
        settings: {},
        createdAt: "2026-02-28T00:00:00.000Z",
        updatedAt: "2026-02-28T00:00:00.000Z",
      })
      .mockResolvedValueOnce({
        id: workId,
        userId: authenticatedUser.id,
        title: "작품",
        genre: "판타지",
        platform: "kakaopage",
        status: "archived",
        settings: {},
        createdAt: "2026-02-28T00:00:00.000Z",
        updatedAt: "2026-02-28T00:00:00.000Z",
      });
    vi.mocked(worksRepository.updateWorkForUser).mockResolvedValue({
      id: workId,
      userId: authenticatedUser.id,
      title: "작품",
      genre: "판타지",
      platform: "kakaopage",
      status: "archived",
      settings: {},
      createdAt: "2026-02-28T00:00:00.000Z",
      updatedAt: "2026-02-28T00:00:00.000Z",
    });

    const context = { supabaseClient, user: authenticatedUser };
    const firstRead = await getWorkForUser({ workId, includeArchived: false }, context);
    const updateResult = await updateWorkForUser(
      { workId, status: "archived" },
      context,
    );
    const secondRead = await getWorkForUser({ workId, includeArchived: false }, context);

    expect(firstRead.success).toBe(true);
    expect(updateResult.success).toBe(true);
    expect(secondRead).toEqual({
      success: false,
      error: {
        code: "NOT_FOUND",
        message: "작품을 찾을 수 없습니다.",
      },
    });
    expect(worksRepository.getWorkByIdForUser).toHaveBeenCalledTimes(2);
  });

  it("invalidates cached active-work lookup when update returns null after pre-check", async () => {
    const supabaseClient = {} as never;
    const workId = "ecafba6f-f6a4-412c-a507-9de05804d6dc";
    vi.mocked(worksRepository.getWorkByIdForUser)
      .mockResolvedValueOnce({
        id: workId,
        userId: authenticatedUser.id,
        title: "작품",
        genre: "판타지",
        platform: "kakaopage",
        status: "active",
        settings: {},
        createdAt: "2026-02-28T00:00:00.000Z",
        updatedAt: "2026-02-28T00:00:00.000Z",
      })
      .mockResolvedValueOnce(null);
    vi.mocked(worksRepository.updateWorkForUser).mockResolvedValue(null);

    const context = { supabaseClient, user: authenticatedUser };
    const updateResult = await updateWorkForUser(
      { workId, status: "archived" },
      context,
    );
    const readAfterMiss = await getWorkForUser({ workId, includeArchived: false }, context);

    expect(updateResult).toEqual({
      success: false,
      error: {
        code: "NOT_FOUND",
        message: "작품을 찾을 수 없습니다.",
      },
    });
    expect(readAfterMiss).toEqual({
      success: false,
      error: {
        code: "NOT_FOUND",
        message: "작품을 찾을 수 없습니다.",
      },
    });
    expect(worksRepository.getWorkByIdForUser).toHaveBeenCalledTimes(2);
  });

  it("invalidates cached active-work lookup when update throws after pre-check", async () => {
    const supabaseClient = {} as never;
    const workId = "ecafba6f-f6a4-412c-a507-9de05804d6dc";
    vi.mocked(worksRepository.getWorkByIdForUser)
      .mockResolvedValueOnce({
        id: workId,
        userId: authenticatedUser.id,
        title: "작품",
        genre: "판타지",
        platform: "kakaopage",
        status: "active",
        settings: {},
        createdAt: "2026-02-28T00:00:00.000Z",
        updatedAt: "2026-02-28T00:00:00.000Z",
      })
      .mockResolvedValueOnce({
        id: workId,
        userId: authenticatedUser.id,
        title: "작품",
        genre: "판타지",
        platform: "kakaopage",
        status: "archived",
        settings: {},
        createdAt: "2026-02-28T00:00:00.000Z",
        updatedAt: "2026-02-28T00:00:00.000Z",
      });
    vi.mocked(worksRepository.updateWorkForUser).mockRejectedValue(
      new RepositoryError("WORK_UPDATE_PARSE_FAILED", "파싱 실패", "500"),
    );

    const context = { supabaseClient, user: authenticatedUser };
    const updateResult = await updateWorkForUser(
      { workId, status: "archived" },
      context,
    );
    const readAfterError = await getWorkForUser({ workId, includeArchived: false }, context);

    expect(updateResult).toEqual({
      success: false,
      error: {
        code: "UNEXPECTED_ERROR",
        message: "요청 처리 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.",
      },
    });
    expect(readAfterError).toEqual({
      success: false,
      error: {
        code: "NOT_FOUND",
        message: "작품을 찾을 수 없습니다.",
      },
    });
    expect(worksRepository.getWorkByIdForUser).toHaveBeenCalledTimes(2);
  });

  it("invalidates cached active-work lookup after archive and refetches current row", async () => {
    const supabaseClient = {} as never;
    const workId = "ecafba6f-f6a4-412c-a507-9de05804d6dc";
    vi.mocked(worksRepository.getWorkByIdForUser)
      .mockResolvedValueOnce({
        id: workId,
        userId: authenticatedUser.id,
        title: "작품",
        genre: "판타지",
        platform: "kakaopage",
        status: "active",
        settings: {},
        createdAt: "2026-02-28T00:00:00.000Z",
        updatedAt: "2026-02-28T00:00:00.000Z",
      })
      .mockResolvedValueOnce({
        id: workId,
        userId: authenticatedUser.id,
        title: "작품",
        genre: "판타지",
        platform: "kakaopage",
        status: "archived",
        settings: {},
        createdAt: "2026-02-28T00:00:00.000Z",
        updatedAt: "2026-02-28T00:00:00.000Z",
      });
    vi.mocked(worksRepository.archiveWorkForUser).mockResolvedValue({
      id: workId,
      userId: authenticatedUser.id,
      title: "작품",
      genre: "판타지",
      platform: "kakaopage",
      status: "archived",
      settings: {},
      createdAt: "2026-02-28T00:00:00.000Z",
      updatedAt: "2026-02-28T00:00:00.000Z",
    });

    const context = { supabaseClient, user: authenticatedUser };
    const firstRead = await getWorkForUser({ workId, includeArchived: false }, context);
    const archiveResult = await archiveWorkForUser({ workId }, context);
    const secondRead = await getWorkForUser({ workId, includeArchived: false }, context);

    expect(firstRead.success).toBe(true);
    expect(archiveResult.success).toBe(true);
    expect(secondRead.success).toBe(false);
    expect(worksRepository.getWorkByIdForUser).toHaveBeenCalledTimes(2);
  });

  it("invalidates cached active-work lookup when archive returns null after pre-check", async () => {
    const supabaseClient = {} as never;
    const workId = "ecafba6f-f6a4-412c-a507-9de05804d6dc";
    vi.mocked(worksRepository.getWorkByIdForUser)
      .mockResolvedValueOnce({
        id: workId,
        userId: authenticatedUser.id,
        title: "작품",
        genre: "판타지",
        platform: "kakaopage",
        status: "active",
        settings: {},
        createdAt: "2026-02-28T00:00:00.000Z",
        updatedAt: "2026-02-28T00:00:00.000Z",
      })
      .mockResolvedValueOnce(null);
    vi.mocked(worksRepository.archiveWorkForUser).mockResolvedValue(null);

    const context = { supabaseClient, user: authenticatedUser };
    const firstRead = await getWorkForUser({ workId, includeArchived: false }, context);
    const archiveResult = await archiveWorkForUser({ workId }, context);
    const readAfterMiss = await getWorkForUser({ workId, includeArchived: false }, context);

    expect(firstRead.success).toBe(true);
    expect(archiveResult).toEqual({
      success: false,
      error: {
        code: "NOT_FOUND",
        message: "작품을 찾을 수 없습니다.",
      },
    });
    expect(readAfterMiss).toEqual({
      success: false,
      error: {
        code: "NOT_FOUND",
        message: "작품을 찾을 수 없습니다.",
      },
    });
    expect(worksRepository.getWorkByIdForUser).toHaveBeenCalledTimes(2);
  });

  it("invalidates cached active-work lookup when archive throws after pre-check", async () => {
    const supabaseClient = {} as never;
    const workId = "ecafba6f-f6a4-412c-a507-9de05804d6dc";
    vi.mocked(worksRepository.getWorkByIdForUser)
      .mockResolvedValueOnce({
        id: workId,
        userId: authenticatedUser.id,
        title: "작품",
        genre: "판타지",
        platform: "kakaopage",
        status: "active",
        settings: {},
        createdAt: "2026-02-28T00:00:00.000Z",
        updatedAt: "2026-02-28T00:00:00.000Z",
      })
      .mockResolvedValueOnce({
        id: workId,
        userId: authenticatedUser.id,
        title: "작품",
        genre: "판타지",
        platform: "kakaopage",
        status: "archived",
        settings: {},
        createdAt: "2026-02-28T00:00:00.000Z",
        updatedAt: "2026-02-28T00:00:00.000Z",
      });
    vi.mocked(worksRepository.archiveWorkForUser).mockRejectedValue(
      new RepositoryError("WORK_ARCHIVE_PARSE_FAILED", "파싱 실패", "500"),
    );

    const context = { supabaseClient, user: authenticatedUser };
    const firstRead = await getWorkForUser({ workId, includeArchived: false }, context);
    const archiveResult = await archiveWorkForUser({ workId }, context);
    const readAfterError = await getWorkForUser({ workId, includeArchived: false }, context);

    expect(firstRead.success).toBe(true);
    expect(archiveResult).toEqual({
      success: false,
      error: {
        code: "UNEXPECTED_ERROR",
        message: "요청 처리 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.",
      },
    });
    expect(readAfterError).toEqual({
      success: false,
      error: {
        code: "NOT_FOUND",
        message: "작품을 찾을 수 없습니다.",
      },
    });
    expect(worksRepository.getWorkByIdForUser).toHaveBeenCalledTimes(2);
  });

  it("allows backward episode status transition", async () => {
    vi.mocked(worksRepository.getWorkByIdForUser).mockResolvedValue({
      id: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
      userId: authenticatedUser.id,
      title: "작품",
      genre: "판타지",
      platform: "kakaopage",
      status: "active",
      settings: {},
      createdAt: "2026-02-28T00:00:00.000Z",
      updatedAt: "2026-02-28T00:00:00.000Z",
    });
    vi.mocked(episodesRepository.getEpisodeByIdForWork).mockResolvedValue({
      id: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
      workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
      episodeNumber: 1,
      episodeType: "main",
      title: "1화",
      contentJson: null,
      contentText: null,
      charCount: 0,
      charCountWithSpaces: 0,
      status: "reviewing",
      writingTimeSeconds: 0,
      version: 1,
      lastSnapshotAt: null,
      createdAt: "2026-02-28T00:00:00.000Z",
      updatedAt: "2026-02-28T00:00:00.000Z",
    });
    vi.mocked(episodesRepository.updateEpisodeStatusForWork).mockResolvedValue({
      id: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
      workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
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
    });


    const result = await updateEpisodeStatusForUser(
      {
        workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
        episodeId: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
        status: "draft",
      },
      {
        supabaseClient: {} as never,
        user: authenticatedUser,
        episodeVersionsRepository: episodeVersionsRepository as never,
      },
    );

    expect(episodesRepository.updateEpisodeStatusForWork).toHaveBeenCalledWith(
      {} as never,
      {
        workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
        episodeId: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
        status: "draft",
        expectedCurrentStatus: "reviewing",
      },
    );
    expect(result).toEqual({
      success: true,
      data: {
        episode: {
          id: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
          workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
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
      },
    });
  });

  it("skips status update and snapshot creation when requested status is unchanged", async () => {
    const existingEpisode = {
      id: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
      workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
      episodeNumber: 1,
      episodeType: "main" as const,
      title: "1화",
      contentJson: { type: "doc" },
      contentText: "본문",
      charCount: 2,
      charCountWithSpaces: 2,
      status: "draft" as const,
      writingTimeSeconds: 0,
      version: 1,
      lastSnapshotAt: null,
      createdAt: "2026-02-28T00:00:00.000Z",
      updatedAt: "2026-02-28T00:00:00.000Z",
    };

    vi.mocked(worksRepository.getWorkByIdForUser).mockResolvedValue({
      id: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
      userId: authenticatedUser.id,
      title: "작품",
      genre: "판타지",
      platform: "kakaopage",
      status: "active",
      settings: {},
      createdAt: "2026-02-28T00:00:00.000Z",
      updatedAt: "2026-02-28T00:00:00.000Z",
    });
    vi.mocked(episodesRepository.getEpisodeByIdForWork).mockResolvedValue(existingEpisode);

    const result = await updateEpisodeStatusForUser(
      {
        workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
        episodeId: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
        status: "draft",
      },
      { supabaseClient: {} as never, user: authenticatedUser },
    );

    expect(episodesRepository.updateEpisodeStatusForWork).not.toHaveBeenCalled();
    expect(episodeVersionsRepository.createSnapshotForEpisode).not.toHaveBeenCalled();
    expect(result).toEqual({
      success: true,
      data: {
        episode: existingEpisode,
      },
    });
  });

  it("creates status_change snapshot after successful status update when content exists", async () => {
    vi.mocked(worksRepository.getWorkByIdForUser).mockResolvedValue({
      id: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
      userId: authenticatedUser.id,
      title: "작품",
      genre: "판타지",
      platform: "kakaopage",
      status: "active",
      settings: {},
      createdAt: "2026-02-28T00:00:00.000Z",
      updatedAt: "2026-02-28T00:00:00.000Z",
    });
    vi.mocked(episodesRepository.getEpisodeByIdForWork).mockResolvedValue({
      id: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
      workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
      episodeNumber: 1,
      episodeType: "main",
      title: "1화",
      contentJson: { type: "doc" },
      contentText: "a b\n",
      charCount: 2,
      charCountWithSpaces: 4,
      status: "reviewing",
      writingTimeSeconds: 0,
      version: 1,
      lastSnapshotAt: null,
      createdAt: "2026-02-28T00:00:00.000Z",
      updatedAt: "2026-02-28T00:00:00.000Z",
    });
    vi.mocked(episodesRepository.updateEpisodeStatusForWork).mockResolvedValue({
      id: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
      workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
      episodeNumber: 1,
      episodeType: "main",
      title: "1화",
      contentJson: { type: "doc" },
      contentText: "a b\n",
      charCount: 2,
      charCountWithSpaces: 4,
      status: "draft",
      writingTimeSeconds: 0,
      version: 1,
      lastSnapshotAt: null,
      createdAt: "2026-02-28T00:00:00.000Z",
      updatedAt: "2026-02-28T00:00:00.000Z",
    });
    vi.mocked(episodeVersionsRepository.createSnapshotForEpisode).mockResolvedValue({
      id: "e5a7c4d7-4f75-4c22-a3fc-e8c1ff0f9b43",
      episodeId: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
      versionNo: 12,
      charCount: 2,
      trigger: "status_change",
      createdAt: "2026-02-28T00:00:10.000Z",
    });

    const result = await updateEpisodeStatusForUser(
      {
        workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
        episodeId: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
        status: "draft",
      },
      { supabaseClient: {} as never, user: authenticatedUser },
    );

    expect(episodeVersionsRepository.createSnapshotForEpisode).toHaveBeenCalledWith(
      {} as never,
      {
        episodeId: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
        contentJson: { type: "doc" },
        contentText: "a b\n",
        charCount: 2,
        trigger: "status_change",
      },
    );
    expect(result.success).toBe(true);
  });

  it("does not fail status update when status_change snapshot creation throws", async () => {
    vi.mocked(worksRepository.getWorkByIdForUser).mockResolvedValue({
      id: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
      userId: authenticatedUser.id,
      title: "작품",
      genre: "판타지",
      platform: "kakaopage",
      status: "active",
      settings: {},
      createdAt: "2026-02-28T00:00:00.000Z",
      updatedAt: "2026-02-28T00:00:00.000Z",
    });
    vi.mocked(episodesRepository.getEpisodeByIdForWork).mockResolvedValue({
      id: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
      workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
      episodeNumber: 1,
      episodeType: "main",
      title: "1화",
      contentJson: { type: "doc" },
      contentText: "a b\n",
      charCount: 2,
      charCountWithSpaces: 4,
      status: "reviewing",
      writingTimeSeconds: 0,
      version: 1,
      lastSnapshotAt: null,
      createdAt: "2026-02-28T00:00:00.000Z",
      updatedAt: "2026-02-28T00:00:00.000Z",
    });
    vi.mocked(episodesRepository.updateEpisodeStatusForWork).mockResolvedValue({
      id: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
      workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
      episodeNumber: 1,
      episodeType: "main",
      title: "1화",
      contentJson: { type: "doc" },
      contentText: "a b\n",
      charCount: 2,
      charCountWithSpaces: 4,
      status: "draft",
      writingTimeSeconds: 0,
      version: 1,
      lastSnapshotAt: null,
      createdAt: "2026-02-28T00:00:00.000Z",
      updatedAt: "2026-02-28T00:00:00.000Z",
    });
    vi.mocked(episodeVersionsRepository.createSnapshotForEpisode).mockRejectedValue(
      new Error("snapshot failed"),
    );

    const result = await updateEpisodeStatusForUser(
      {
        workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
        episodeId: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
        status: "draft",
      },
      {
        supabaseClient: {} as never,
        user: authenticatedUser,
        episodeVersionsRepository: episodeVersionsRepository as never,
      },
    );

    expect(episodeVersionsRepository.createSnapshotForEpisode).toHaveBeenCalled();
    expect(result.success).toBe(true);
  });

  it("returns STATUS_TRANSITION_CONFLICT when concurrent update changes current status", async () => {
    vi.mocked(worksRepository.getWorkByIdForUser).mockResolvedValue({
      id: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
      userId: authenticatedUser.id,
      title: "작품",
      genre: "판타지",
      platform: "kakaopage",
      status: "active",
      settings: {},
      createdAt: "2026-02-28T00:00:00.000Z",
      updatedAt: "2026-02-28T00:00:00.000Z",
    });
    vi.mocked(episodesRepository.getEpisodeByIdForWork).mockResolvedValue({
      id: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
      workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
      episodeNumber: 1,
      episodeType: "main",
      title: "1화",
      contentJson: null,
      contentText: null,
      charCount: 0,
      charCountWithSpaces: 0,
      status: "reviewing",
      writingTimeSeconds: 0,
      version: 1,
      lastSnapshotAt: null,
      createdAt: "2026-02-28T00:00:00.000Z",
      updatedAt: "2026-02-28T00:00:00.000Z",
    });
    vi.mocked(episodesRepository.updateEpisodeStatusForWork).mockResolvedValue(null);

    const result = await updateEpisodeStatusForUser(
      {
        workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
        episodeId: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
        status: "ready",
      },
      { supabaseClient: {} as never, user: authenticatedUser },
    );

    expect(episodesRepository.updateEpisodeStatusForWork).toHaveBeenCalledWith(
      {} as never,
      {
        workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
        episodeId: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
        status: "ready",
        expectedCurrentStatus: "reviewing",
      },
    );
    expect(result).toEqual({
      success: false,
      error: {
        code: "STATUS_TRANSITION_CONFLICT",
        message: "회차 상태가 다른 요청에서 먼저 변경되었습니다. 새로고침 후 다시 시도해주세요.",
      },
    });
  });

  it("returns NOT_FOUND when status update fails because work was archived concurrently", async () => {
    vi.mocked(worksRepository.getWorkByIdForUser).mockResolvedValue({
      id: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
      userId: authenticatedUser.id,
      title: "작품",
      genre: "판타지",
      platform: "kakaopage",
      status: "active",
      settings: {},
      createdAt: "2026-02-28T00:00:00.000Z",
      updatedAt: "2026-02-28T00:00:00.000Z",
    });
    vi.mocked(episodesRepository.getEpisodeByIdForWork).mockResolvedValue({
      id: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
      workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
      episodeNumber: 1,
      episodeType: "main",
      title: "1화",
      contentJson: null,
      contentText: null,
      charCount: 0,
      charCountWithSpaces: 0,
      status: "reviewing",
      writingTimeSeconds: 0,
      version: 1,
      lastSnapshotAt: null,
      createdAt: "2026-02-28T00:00:00.000Z",
      updatedAt: "2026-02-28T00:00:00.000Z",
    });
    vi.mocked(episodesRepository.updateEpisodeStatusForWork).mockRejectedValue(
      new RepositoryError(
        "WORK_ARCHIVED",
        "보관된 작품에는 회차를 변경할 수 없습니다.",
        "P0001",
      ),
    );

    const result = await updateEpisodeStatusForUser(
      {
        workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
        episodeId: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
        status: "ready",
      },
      { supabaseClient: {} as never, user: authenticatedUser },
    );

    expect(result).toEqual({
      success: false,
      error: {
        code: "NOT_FOUND",
        message: "작품을 찾을 수 없습니다.",
      },
    });
  });

  it("rejects reorder when payload does not include all episodes exactly once", async () => {
    vi.mocked(worksRepository.getWorkByIdForUser).mockResolvedValue({
      id: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
      userId: authenticatedUser.id,
      title: "작품",
      genre: "판타지",
      platform: "kakaopage",
      status: "active",
      settings: {},
      createdAt: "2026-02-28T00:00:00.000Z",
      updatedAt: "2026-02-28T00:00:00.000Z",
    });
    vi.mocked(episodesRepository.listEpisodeSummariesByWorkForUser).mockResolvedValue([
      {
        id: "31bb9184-b357-449b-95e2-cf36b32f5fdb",
        workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
        episodeNumber: 1,
        episodeType: "main",
        title: "1화",
        charCount: 0,
        charCountWithSpaces: 0,
        status: "draft",
        writingTimeSeconds: 0,
        version: 1,
        lastSnapshotAt: null,
        createdAt: "2026-02-28T00:00:00.000Z",
        updatedAt: "2026-02-28T00:00:00.000Z",
      },
      {
        id: "972fd25f-f1d6-4a4a-b217-51d7e4470cef",
        workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
        episodeNumber: 2,
        episodeType: "main",
        title: "2화",
        charCount: 0,
        charCountWithSpaces: 0,
        status: "draft",
        writingTimeSeconds: 0,
        version: 1,
        lastSnapshotAt: null,
        createdAt: "2026-02-28T00:00:00.000Z",
        updatedAt: "2026-02-28T00:00:00.000Z",
      },
    ]);

    const result = await reorderEpisodesForWorkForUser(
      {
        workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
        episodeIds: ["31bb9184-b357-449b-95e2-cf36b32f5fdb"],
      },
      { supabaseClient: {} as never, user: authenticatedUser },
    );

    expect(result).toEqual({
      success: false,
      error: {
        code: "REORDER_INVALID",
        message: "회차 순서 변경은 해당 작품의 모든 회차를 중복 없이 포함해야 합니다.",
      },
    });
  });

  it("returns canonical episode summaries after atomic delete+reorder", async () => {
    vi.mocked(worksRepository.getWorkByIdForUser).mockResolvedValue({
      id: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
      userId: authenticatedUser.id,
      title: "작품",
      genre: "판타지",
      platform: "kakaopage",
      status: "active",
      settings: {},
      createdAt: "2026-02-28T00:00:00.000Z",
      updatedAt: "2026-02-28T00:00:00.000Z",
    });
    vi.mocked(episodesRepository.deleteEpisodeForWork).mockResolvedValue([
      {
        id: "31bb9184-b357-449b-95e2-cf36b32f5fdb",
        workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
        episodeNumber: 0,
        episodeType: "prologue",
        title: "프롤로그",
        charCount: 0,
        charCountWithSpaces: 0,
        status: "draft",
        writingTimeSeconds: 0,
        version: 1,
        lastSnapshotAt: null,
        createdAt: "2026-02-28T00:00:00.000Z",
        updatedAt: "2026-02-28T00:00:00.000Z",
      },
      {
        id: "972fd25f-f1d6-4a4a-b217-51d7e4470cef",
        workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
        episodeNumber: 1,
        episodeType: "main",
        title: "1화",
        charCount: 0,
        charCountWithSpaces: 0,
        status: "draft",
        writingTimeSeconds: 0,
        version: 1,
        lastSnapshotAt: null,
        createdAt: "2026-02-28T00:00:00.000Z",
        updatedAt: "2026-02-28T00:00:00.000Z",
      },
    ]);

    const result = await deleteEpisodeForWorkForUser(
      {
        workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
        episodeId: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
      },
      { supabaseClient: {} as never, user: authenticatedUser },
    );

    expect(episodesRepository.deleteEpisodeForWork).toHaveBeenCalledWith(
      {} as never,
      {
        workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
        episodeId: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
      },
    );
    expect(result).toEqual({
      success: true,
      data: {
        episodes: [
          {
            id: "31bb9184-b357-449b-95e2-cf36b32f5fdb",
            workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
            episodeNumber: 0,
            episodeType: "prologue",
            title: "프롤로그",
            charCount: 0,
            charCountWithSpaces: 0,
            status: "draft",
            writingTimeSeconds: 0,
            version: 1,
            lastSnapshotAt: null,
            createdAt: "2026-02-28T00:00:00.000Z",
            updatedAt: "2026-02-28T00:00:00.000Z",
          },
          {
            id: "972fd25f-f1d6-4a4a-b217-51d7e4470cef",
            workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
            episodeNumber: 1,
            episodeType: "main",
            title: "1화",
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

  it("returns NOT_FOUND when atomic delete reports missing episode", async () => {
    vi.mocked(worksRepository.getWorkByIdForUser).mockResolvedValue({
      id: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
      userId: authenticatedUser.id,
      title: "작품",
      genre: "판타지",
      platform: "kakaopage",
      status: "active",
      settings: {},
      createdAt: "2026-02-28T00:00:00.000Z",
      updatedAt: "2026-02-28T00:00:00.000Z",
    });
    vi.mocked(episodesRepository.deleteEpisodeForWork).mockResolvedValue(null);

    const result = await deleteEpisodeForWorkForUser(
      {
        workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
        episodeId: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
      },
      { supabaseClient: {} as never, user: authenticatedUser },
    );

    expect(result).toEqual({
      success: false,
      error: {
        code: "NOT_FOUND",
        message: "회차를 찾을 수 없습니다.",
      },
    });
  });
});

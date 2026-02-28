import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthenticatedUser } from "@/core/auth/auth-session";
import {
  createEpisodeVersionSnapshotForUser,
  listEpisodeVersionsForUser,
  rollbackEpisodeToVersionForUser,
} from "@/features/works/services/episode-version-service";
import { worksRepository } from "@/features/works/data/works-repository";
import { episodesRepository } from "@/features/works/data/episodes-repository";
import { episodeVersionsRepository } from "@/features/works/data/episode-versions-repository";

vi.mock("@/features/works/data/works-repository", () => ({
  worksRepository: {
    getWorkByIdForUser: vi.fn(),
  },
}));

vi.mock("@/features/works/data/episodes-repository", () => ({
  episodesRepository: {
    getEpisodeByIdForWork: vi.fn(),
    restoreEpisodeFromVersionForWork: vi.fn(),
  },
}));

vi.mock("@/features/works/data/episode-versions-repository", () => ({
  episodeVersionsRepository: {
    listEpisodeVersionMetadataForEpisode: vi.fn(),
    createSnapshotForEpisode: vi.fn(),
    getEpisodeVersionSnapshotByNo: vi.fn(),
  },
}));

const authenticatedUser: AuthenticatedUser = {
  id: "dcd675f0-392c-4356-b840-566cf4f08e30",
  email: "test@example.com",
};

describe("episode-version-service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("lists episode version metadata", async () => {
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
      contentText: "안녕",
      charCount: 2,
      charCountWithSpaces: 2,
      status: "draft",
      writingTimeSeconds: 10,
      version: 3,
      lastSnapshotAt: null,
      createdAt: "2026-02-28T00:00:00.000Z",
      updatedAt: "2026-02-28T00:00:00.000Z",
    });
    vi.mocked(episodeVersionsRepository.listEpisodeVersionMetadataForEpisode).mockResolvedValue(
      [
        {
          id: "e5a7c4d7-4f75-4c22-a3fc-e8c1ff0f9b43",
          episodeId: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
          versionNo: 12,
          charCount: 5847,
          trigger: "manual",
          createdAt: "2026-02-28T00:00:10.000Z",
        },
      ],
    );

    const result = await listEpisodeVersionsForUser(
      {
        workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
        episodeId: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
      },
      { supabaseClient: {} as never, user: authenticatedUser },
    );

    expect(result).toEqual({
      success: true,
      data: {
        versions: [
          {
            id: "e5a7c4d7-4f75-4c22-a3fc-e8c1ff0f9b43",
            episodeId: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
            versionNo: 12,
            charCount: 5847,
            trigger: "manual",
            createdAt: "2026-02-28T00:00:10.000Z",
          },
        ],
      },
    });
  });

  it("creates a manual snapshot from current episode content", async () => {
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
      status: "draft",
      writingTimeSeconds: 10,
      version: 3,
      lastSnapshotAt: null,
      createdAt: "2026-02-28T00:00:00.000Z",
      updatedAt: "2026-02-28T00:00:00.000Z",
    });
    vi.mocked(episodeVersionsRepository.createSnapshotForEpisode).mockResolvedValue({
      id: "e5a7c4d7-4f75-4c22-a3fc-e8c1ff0f9b43",
      episodeId: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
      versionNo: 12,
      charCount: 2,
      trigger: "manual",
      createdAt: "2026-02-28T00:00:10.000Z",
    });

    const result = await createEpisodeVersionSnapshotForUser(
      {
        workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
        episodeId: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
        trigger: "manual",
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
        trigger: "manual",
      },
    );
    expect(result).toEqual({
      success: true,
      data: {
        version: {
          id: "e5a7c4d7-4f75-4c22-a3fc-e8c1ff0f9b43",
          episodeId: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
          versionNo: 12,
          charCount: 2,
          trigger: "manual",
          createdAt: "2026-02-28T00:00:10.000Z",
        },
      },
    });
  });

  it("rolls back to a target version and increments episode version", async () => {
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
      contentText: "현재",
      charCount: 2,
      charCountWithSpaces: 2,
      status: "draft",
      writingTimeSeconds: 10,
      version: 25,
      lastSnapshotAt: null,
      createdAt: "2026-02-28T00:00:00.000Z",
      updatedAt: "2026-02-28T00:00:00.000Z",
    });
    vi.mocked(episodeVersionsRepository.getEpisodeVersionSnapshotByNo).mockResolvedValue({
      id: "e5a7c4d7-4f75-4c22-a3fc-e8c1ff0f9b43",
      episodeId: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
      versionNo: 12,
      contentJson: { type: "doc" },
      contentText: "복원",
      charCount: 2,
      trigger: "manual",
      createdAt: "2026-02-28T00:00:10.000Z",
    });
    vi.mocked(episodeVersionsRepository.createSnapshotForEpisode).mockResolvedValue({
      id: "e0a7c4d7-4f75-4c22-a3fc-e8c1ff0f9b99",
      episodeId: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
      versionNo: 13,
      charCount: 2,
      trigger: "pre_rollback",
      createdAt: "2026-02-28T00:00:11.000Z",
    });
    vi.mocked(episodesRepository.restoreEpisodeFromVersionForWork).mockResolvedValue({
      id: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
      workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
      episodeNumber: 1,
      episodeType: "main",
      title: "1화",
      contentJson: { type: "doc" },
      contentText: "복원",
      charCount: 2,
      charCountWithSpaces: 2,
      status: "draft",
      writingTimeSeconds: 10,
      version: 26,
      lastSnapshotAt: null,
      createdAt: "2026-02-28T00:00:00.000Z",
      updatedAt: "2026-02-28T00:00:12.000Z",
    });

    const result = await rollbackEpisodeToVersionForUser(
      {
        workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
        episodeId: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
        targetVersionNo: 12,
      },
      { supabaseClient: {} as never, user: authenticatedUser },
    );

    expect(result).toEqual({
      success: true,
      data: {
        restoredVersionNo: 12,
        newVersion: 26,
      },
    });
  });

  it("does not create pre_rollback snapshot when rollback conflicts", async () => {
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
      contentText: "현재",
      charCount: 2,
      charCountWithSpaces: 2,
      status: "draft",
      writingTimeSeconds: 10,
      version: 25,
      lastSnapshotAt: null,
      createdAt: "2026-02-28T00:00:00.000Z",
      updatedAt: "2026-02-28T00:00:00.000Z",
    });
    vi.mocked(episodeVersionsRepository.getEpisodeVersionSnapshotByNo).mockResolvedValue({
      id: "e5a7c4d7-4f75-4c22-a3fc-e8c1ff0f9b43",
      episodeId: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
      versionNo: 12,
      contentJson: { type: "doc" },
      contentText: "복원",
      charCount: 2,
      trigger: "manual",
      createdAt: "2026-02-28T00:00:10.000Z",
    });
    vi.mocked(episodesRepository.restoreEpisodeFromVersionForWork).mockResolvedValue(null);

    const result = await rollbackEpisodeToVersionForUser(
      {
        workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
        episodeId: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
        targetVersionNo: 12,
      },
      { supabaseClient: {} as never, user: authenticatedUser },
    );

    expect(result).toEqual({
      success: false,
      error: {
        code: "CONCURRENT_UPDATE",
        message: "회차가 다른 요청에서 먼저 저장되었습니다. 새로고침 후 다시 시도해주세요.",
      },
    });
    expect(episodeVersionsRepository.createSnapshotForEpisode).not.toHaveBeenCalled();
  });

  it("reverts rollback when pre_rollback snapshot creation fails", async () => {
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
      contentText: "현재",
      charCount: 2,
      charCountWithSpaces: 2,
      status: "draft",
      writingTimeSeconds: 10,
      version: 25,
      lastSnapshotAt: null,
      createdAt: "2026-02-28T00:00:00.000Z",
      updatedAt: "2026-02-28T00:00:00.000Z",
    });
    vi.mocked(episodeVersionsRepository.getEpisodeVersionSnapshotByNo).mockResolvedValue({
      id: "e5a7c4d7-4f75-4c22-a3fc-e8c1ff0f9b43",
      episodeId: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
      versionNo: 12,
      contentJson: { type: "doc" },
      contentText: "복원",
      charCount: 2,
      trigger: "manual",
      createdAt: "2026-02-28T00:00:10.000Z",
    });
    vi.mocked(episodesRepository.restoreEpisodeFromVersionForWork)
      .mockResolvedValueOnce({
        id: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
        workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
        episodeNumber: 1,
        episodeType: "main",
        title: "1화",
        contentJson: { type: "doc" },
        contentText: "복원",
        charCount: 2,
        charCountWithSpaces: 2,
        status: "draft",
        writingTimeSeconds: 10,
        version: 26,
        lastSnapshotAt: null,
        createdAt: "2026-02-28T00:00:00.000Z",
        updatedAt: "2026-02-28T00:00:12.000Z",
      })
      .mockResolvedValueOnce({
        id: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
        workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
        episodeNumber: 1,
        episodeType: "main",
        title: "1화",
        contentJson: { type: "doc" },
        contentText: "현재",
        charCount: 2,
        charCountWithSpaces: 2,
        status: "draft",
        writingTimeSeconds: 10,
        version: 27,
        lastSnapshotAt: null,
        createdAt: "2026-02-28T00:00:00.000Z",
        updatedAt: "2026-02-28T00:00:13.000Z",
      });
    vi.mocked(episodeVersionsRepository.createSnapshotForEpisode).mockRejectedValue(
      new Error("snapshot failed"),
    );

    const result = await rollbackEpisodeToVersionForUser(
      {
        workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
        episodeId: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
        targetVersionNo: 12,
      },
      { supabaseClient: {} as never, user: authenticatedUser },
    );

    expect(episodesRepository.restoreEpisodeFromVersionForWork).toHaveBeenCalledTimes(2);
    expect(episodesRepository.restoreEpisodeFromVersionForWork).toHaveBeenNthCalledWith(
      2,
      {} as never,
      {
        workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
        episodeId: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
        contentJson: { type: "doc" },
        contentText: "현재",
        charCount: 2,
        charCountWithSpaces: 2,
        version: 27,
        expectedCurrentVersion: 26,
      },
    );
    expect(result).toEqual({
      success: false,
      error: {
        code: "UNEXPECTED_ERROR",
        message: "롤백 기록 저장에 실패했습니다. 잠시 후 다시 시도해주세요.",
      },
    });
  });
});

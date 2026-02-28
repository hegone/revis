import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthenticatedUser } from "@/core/auth/auth-session";
import { autosaveEpisodeForUser } from "@/features/works/services/episode-editor-service";
import { worksRepository } from "@/features/works/data/works-repository";
import { episodesRepository } from "@/features/works/data/episodes-repository";

vi.mock("@/features/works/data/works-repository", () => ({
  worksRepository: {
    getWorkByIdForUser: vi.fn(),
  },
}));

vi.mock("@/features/works/data/episodes-repository", () => ({
  episodesRepository: {
    getEpisodeByIdForWork: vi.fn(),
    autosaveEpisodeForWork: vi.fn(),
  },
}));

const authenticatedUser: AuthenticatedUser = {
  id: "dcd675f0-392c-4356-b840-566cf4f08e30",
  email: "test@example.com",
};

describe("episode-editor-service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns NOT_FOUND when work is not accessible", async () => {
    vi.mocked(worksRepository.getWorkByIdForUser).mockResolvedValue(null);

    const result = await autosaveEpisodeForUser(
      {
        workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
        episodeId: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
        contentJson: { type: "doc" },
        contentText: "안녕",
        writingTimeDeltaSeconds: 5,
        clientVersion: 1,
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

  it("returns NOT_FOUND when episode does not exist", async () => {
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
    vi.mocked(episodesRepository.getEpisodeByIdForWork).mockResolvedValue(null);

    const result = await autosaveEpisodeForUser(
      {
        workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
        episodeId: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
        contentJson: { type: "doc" },
        contentText: "안녕",
        writingTimeDeltaSeconds: 5,
        clientVersion: 1,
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

  it("autosaves even when episode is not draft", async () => {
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
      status: "ready",
      writingTimeSeconds: 10,
      version: 3,
      lastSnapshotAt: null,
      createdAt: "2026-02-28T00:00:00.000Z",
      updatedAt: "2026-02-28T00:00:00.000Z",
    });
    vi.mocked(episodesRepository.autosaveEpisodeForWork).mockResolvedValue({
      id: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
      workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
      episodeNumber: 1,
      episodeType: "main",
      title: "1화",
      contentJson: { type: "doc" },
      contentText: "안녕",
      charCount: 2,
      charCountWithSpaces: 2,
      status: "ready",
      writingTimeSeconds: 15,
      version: 4,
      lastSnapshotAt: null,
      createdAt: "2026-02-28T00:00:00.000Z",
      updatedAt: "2026-02-28T00:00:10.000Z",
    });

    const result = await autosaveEpisodeForUser(
      {
        workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
        episodeId: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
        contentJson: { type: "doc" },
        contentText: "안녕",
        writingTimeDeltaSeconds: 5,
        clientVersion: 3,
      },
      { supabaseClient: {} as never, user: authenticatedUser },
    );

    expect(result).toEqual({
      success: true,
      data: {
        savedAt: "2026-02-28T00:00:10.000Z",
        version: 4,
      },
    });
  });

  it("autosaves by updating content, character counts, writing time, and version", async () => {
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
      status: "draft",
      writingTimeSeconds: 10,
      version: 3,
      lastSnapshotAt: null,
      createdAt: "2026-02-28T00:00:00.000Z",
      updatedAt: "2026-02-28T00:00:00.000Z",
    });
    vi.mocked(episodesRepository.autosaveEpisodeForWork).mockResolvedValue({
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
      writingTimeSeconds: 40,
      version: 4,
      lastSnapshotAt: null,
      createdAt: "2026-02-28T00:00:00.000Z",
      updatedAt: "2026-02-28T00:00:10.000Z",
    });

    const result = await autosaveEpisodeForUser(
      {
        workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
        episodeId: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
        contentJson: { type: "doc" },
        contentText: "a b\n",
        writingTimeDeltaSeconds: 30,
        clientVersion: 3,
      },
      { supabaseClient: {} as never, user: authenticatedUser },
    );

    expect(episodesRepository.autosaveEpisodeForWork).toHaveBeenCalledWith(
      {} as never,
      {
        workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
        episodeId: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
        contentJson: { type: "doc" },
        contentText: "a b\n",
        charCount: 2,
        charCountWithSpaces: 4,
        writingTimeSeconds: 40,
        version: 4,
        expectedCurrentVersion: 3,
      },
    );
    expect(result).toEqual({
      success: true,
      data: {
        savedAt: "2026-02-28T00:00:10.000Z",
        version: 4,
      },
    });
  });

  it("returns CONCURRENT_UPDATE when autosave conflicts with a newer version", async () => {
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
      status: "draft",
      writingTimeSeconds: 10,
      version: 3,
      lastSnapshotAt: null,
      createdAt: "2026-02-28T00:00:00.000Z",
      updatedAt: "2026-02-28T00:00:00.000Z",
    });
    vi.mocked(episodesRepository.autosaveEpisodeForWork).mockResolvedValue(null);

    const result = await autosaveEpisodeForUser(
      {
        workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
        episodeId: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
        contentJson: { type: "doc" },
        contentText: "안녕",
        writingTimeDeltaSeconds: 5,
        clientVersion: 3,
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
  });
});

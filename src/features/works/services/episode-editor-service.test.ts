import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthenticatedUser } from "@/core/auth/auth-session";
import { RepositoryError } from "@/core/db/repository-error";
import { autosaveEpisodeForUser } from "@/features/works/services/episode-editor-service";
import { episodesRepository } from "@/features/works/data/episodes-repository";

vi.mock("@/features/works/data/episodes-repository", () => ({
  episodesRepository: {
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
    vi.mocked(episodesRepository.autosaveEpisodeForWork).mockResolvedValue({
      outcome: "work_not_found",
    });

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
    vi.mocked(episodesRepository.autosaveEpisodeForWork).mockResolvedValue({
      outcome: "episode_not_found",
    });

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
    vi.mocked(episodesRepository.autosaveEpisodeForWork).mockResolvedValue({
      outcome: "saved",
      savedAt: "2026-02-28T00:00:10.000Z",
      version: 4,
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
    vi.mocked(episodesRepository.autosaveEpisodeForWork).mockResolvedValue({
      outcome: "saved",
      savedAt: "2026-02-28T00:00:10.000Z",
      version: 4,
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
        writingTimeDeltaSeconds: 30,
        clientVersion: 3,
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
    vi.mocked(episodesRepository.autosaveEpisodeForWork).mockResolvedValue({
      outcome: "concurrent_update",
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
      success: false,
      error: {
        code: "CONCURRENT_UPDATE",
        message: "회차가 다른 요청에서 먼저 저장되었습니다. 새로고침 후 다시 시도해주세요.",
      },
    });
  });

  it("maps WORK_ARCHIVED repository errors to NOT_FOUND", async () => {
    vi.mocked(episodesRepository.autosaveEpisodeForWork).mockRejectedValue(
      new RepositoryError("WORK_ARCHIVED", "보관된 작품에는 회차를 변경할 수 없습니다."),
    );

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
        code: "NOT_FOUND",
        message: "작품을 찾을 수 없습니다.",
      },
    });
  });
});

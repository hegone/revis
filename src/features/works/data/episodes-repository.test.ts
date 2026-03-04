import { describe, expect, it, vi } from "vitest";
import { episodesRepository } from "./episodes-repository";

describe("episodesRepository.getEpisodeStatsByWorkIds", () => {
  const WORK_ID_1 = "a0000000-0000-4000-a000-000000000001";
  const WORK_ID_2 = "a0000000-0000-4000-a000-000000000002";

  it("queries aggregated stats via RPC and fills missing work ids with zero", async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: [
        {
          work_id: WORK_ID_1,
          episode_count: 3,
          char_count: 1200,
        },
      ],
      error: null,
    });

    const fakeSupabaseClient = {
      rpc,
    } as unknown as Parameters<
      typeof episodesRepository.getEpisodeStatsByWorkIds
    >[0];

    const stats = await episodesRepository.getEpisodeStatsByWorkIds(
      fakeSupabaseClient,
      [WORK_ID_1, WORK_ID_2],
    );

    expect(rpc).toHaveBeenCalledWith("get_episode_stats_by_work_ids", {
      input_work_ids: [WORK_ID_1, WORK_ID_2],
    });
    expect(stats).toEqual([
      { workId: WORK_ID_1, episodeCount: 3, charCount: 1200 },
      { workId: WORK_ID_2, episodeCount: 0, charCount: 0 },
    ]);
  });

  it("returns an empty array without querying when work ids are empty", async () => {
    const rpc = vi.fn();
    const fakeSupabaseClient = {
      rpc,
    } as unknown as Parameters<
      typeof episodesRepository.getEpisodeStatsByWorkIds
    >[0];

    const stats = await episodesRepository.getEpisodeStatsByWorkIds(
      fakeSupabaseClient,
      [],
    );

    expect(stats).toEqual([]);
    expect(rpc).not.toHaveBeenCalled();
  });
});

describe("episodesRepository.autosaveEpisodeForWork", () => {
  const WORK_ID = "ecafba6f-f6a4-412c-a507-9de05804d6dc";
  const EPISODE_ID = "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef";

  it("writes through a single autosave RPC and returns saved payload", async () => {
    const single = vi.fn().mockResolvedValue({
      data: {
        result_code: "saved",
        saved_at: "2026-03-04T11:00:00.000Z",
        version: 7,
      },
      error: null,
    });
    const rpc = vi.fn().mockReturnValue({ single });

    const fakeSupabaseClient = {
      rpc,
    } as unknown as Parameters<
      typeof episodesRepository.autosaveEpisodeForWork
    >[0];

    const result = await episodesRepository.autosaveEpisodeForWork(
      fakeSupabaseClient,
      {
        workId: WORK_ID,
        episodeId: EPISODE_ID,
        contentJson: { type: "doc" },
        contentText: "본문",
        charCount: 2,
        charCountWithSpaces: 2,
        writingTimeDeltaSeconds: 30,
        clientVersion: 6,
      },
    );

    expect(rpc).toHaveBeenCalledWith("autosave_episode_for_work", {
      p_work_id: WORK_ID,
      p_episode_id: EPISODE_ID,
      p_content_json: { type: "doc" },
      p_content_text: "본문",
      p_char_count: 2,
      p_char_count_with_spaces: 2,
      p_writing_time_delta_seconds: 30,
      p_client_version: 6,
    });
    expect(single).toHaveBeenCalledTimes(1);
    expect(result).toEqual({
      outcome: "saved",
      savedAt: "2026-03-04T11:00:00.000Z",
      version: 7,
    });
  });

  it("returns conflict outcome when RPC reports concurrent update", async () => {
    const single = vi.fn().mockResolvedValue({
      data: {
        result_code: "concurrent_update",
        saved_at: null,
        version: null,
      },
      error: null,
    });
    const rpc = vi.fn().mockReturnValue({ single });

    const fakeSupabaseClient = {
      rpc,
    } as unknown as Parameters<
      typeof episodesRepository.autosaveEpisodeForWork
    >[0];

    const result = await episodesRepository.autosaveEpisodeForWork(
      fakeSupabaseClient,
      {
        workId: WORK_ID,
        episodeId: EPISODE_ID,
        contentJson: { type: "doc" },
        contentText: "본문",
        charCount: 2,
        charCountWithSpaces: 2,
        writingTimeDeltaSeconds: 30,
        clientVersion: 6,
      },
    );

    expect(result).toEqual({
      outcome: "concurrent_update",
    });
  });

  it("returns work_not_found outcome when RPC reports inaccessible work", async () => {
    const single = vi.fn().mockResolvedValue({
      data: {
        result_code: "work_not_found",
        saved_at: null,
        version: null,
      },
      error: null,
    });
    const rpc = vi.fn().mockReturnValue({ single });

    const fakeSupabaseClient = {
      rpc,
    } as unknown as Parameters<
      typeof episodesRepository.autosaveEpisodeForWork
    >[0];

    const result = await episodesRepository.autosaveEpisodeForWork(
      fakeSupabaseClient,
      {
        workId: WORK_ID,
        episodeId: EPISODE_ID,
        contentJson: { type: "doc" },
        contentText: "본문",
        charCount: 2,
        charCountWithSpaces: 2,
        writingTimeDeltaSeconds: 30,
        clientVersion: 6,
      },
    );

    expect(result).toEqual({
      outcome: "work_not_found",
    });
  });

  it("returns episode_not_found outcome when RPC reports missing episode", async () => {
    const single = vi.fn().mockResolvedValue({
      data: {
        result_code: "episode_not_found",
        saved_at: null,
        version: null,
      },
      error: null,
    });
    const rpc = vi.fn().mockReturnValue({ single });

    const fakeSupabaseClient = {
      rpc,
    } as unknown as Parameters<
      typeof episodesRepository.autosaveEpisodeForWork
    >[0];

    const result = await episodesRepository.autosaveEpisodeForWork(
      fakeSupabaseClient,
      {
        workId: WORK_ID,
        episodeId: EPISODE_ID,
        contentJson: { type: "doc" },
        contentText: "본문",
        charCount: 2,
        charCountWithSpaces: 2,
        writingTimeDeltaSeconds: 30,
        clientVersion: 6,
      },
    );

    expect(result).toEqual({
      outcome: "episode_not_found",
    });
  });
});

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

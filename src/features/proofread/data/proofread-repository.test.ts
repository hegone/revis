import { describe, expect, it, vi } from "vitest";
import { proofreadRepository } from "@/features/proofread/data/proofread-repository";

describe("proofreadRepository", () => {
  it("creates a proofread job and maps the row", async () => {
    const single = vi.fn().mockResolvedValue({
      data: {
        result_code: "created",
        id: "f996258f-0727-4c0f-9e39-7c46fcddbed2",
        work_id: "631e155b-cafb-4a3e-9bb0-1dff1d7988fe",
        user_id: "173ee39e-f4d7-4ee0-9bd9-c20cc85d6b59",
        episode_id: "f205315a-334c-4634-a502-840d164f463f",
        type: "proofread",
        status: "pending",
        input_params: { paragraphCount: 2 },
        input_hash: "abc123",
        result: null,
        model: null,
        token_usage: null,
        error: null,
        retry_count: 0,
        max_retries: 2,
        created_at: "2026-03-06T00:00:00.000Z",
        started_at: null,
        finished_at: null,
        estimated_cost_krw: null,
      },
      error: null,
    });
    const rpc = vi.fn().mockReturnValue({ single });

    const fakeSupabaseClient = {
      rpc,
    } as unknown as Parameters<typeof proofreadRepository.createProofreadJob>[0];

    const result = await proofreadRepository.createProofreadJob(fakeSupabaseClient, {
      workId: "631e155b-cafb-4a3e-9bb0-1dff1d7988fe",
      userId: "173ee39e-f4d7-4ee0-9bd9-c20cc85d6b59",
      episodeId: "f205315a-334c-4634-a502-840d164f463f",
      inputParams: { paragraphCount: 2 },
      inputHash: "abc123",
    });

    expect(rpc).toHaveBeenCalledWith("create_proofread_job_if_slot_available", {
      p_work_id: "631e155b-cafb-4a3e-9bb0-1dff1d7988fe",
      p_episode_id: "f205315a-334c-4634-a502-840d164f463f",
      p_input_params: { paragraphCount: 2 },
      p_input_hash: "abc123",
    });
    expect(result).toEqual({
      outcome: "created",
      job: expect.objectContaining({
        status: "pending",
        inputParams: { paragraphCount: 2 },
      }),
    });
  });

  it("returns a concurrent-limit outcome when the atomic proofread job RPC rejects the slot", async () => {
    const single = vi.fn().mockResolvedValue({
      data: {
        result_code: "concurrent_limit_exceeded",
        id: null,
        work_id: null,
        user_id: null,
        episode_id: null,
        type: null,
        status: null,
        input_params: null,
        input_hash: null,
        result: null,
        model: null,
        token_usage: null,
        error: null,
        retry_count: null,
        max_retries: null,
        created_at: null,
        started_at: null,
        finished_at: null,
        estimated_cost_krw: null,
      },
      error: null,
    });
    const rpc = vi.fn().mockReturnValue({ single });
    const fakeSupabaseClient = {
      rpc,
    } as unknown as Parameters<typeof proofreadRepository.createProofreadJob>[0];

    const result = await proofreadRepository.createProofreadJob(fakeSupabaseClient, {
      workId: "631e155b-cafb-4a3e-9bb0-1dff1d7988fe",
      userId: "173ee39e-f4d7-4ee0-9bd9-c20cc85d6b59",
      episodeId: "f205315a-334c-4634-a502-840d164f463f",
      inputParams: { paragraphCount: 2 },
      inputHash: "abc123",
    });

    expect(rpc).toHaveBeenCalledWith("create_proofread_job_if_slot_available", {
      p_work_id: "631e155b-cafb-4a3e-9bb0-1dff1d7988fe",
      p_episode_id: "f205315a-334c-4634-a502-840d164f463f",
      p_input_hash: "abc123",
      p_input_params: { paragraphCount: 2 },
    });
    expect(result).toEqual({
      outcome: "concurrent_limit_exceeded",
    });
  });

  it("counts active analysis jobs using pending and running statuses without a proofread-only filter", async () => {
    const inStatus = vi.fn().mockResolvedValue({
      count: 2,
      error: null,
    });
    const eqUser = vi.fn().mockReturnValue({ in: inStatus });
    const select = vi.fn().mockReturnValue({ eq: eqUser });
    const from = vi.fn().mockReturnValue({ select });

    const fakeSupabaseClient = {
      from,
    } as unknown as Parameters<typeof proofreadRepository.countRunningJobs>[0];

    const count = await proofreadRepository.countRunningJobs(
      fakeSupabaseClient,
      "173ee39e-f4d7-4ee0-9bd9-c20cc85d6b59",
    );

    expect(inStatus).toHaveBeenCalledWith("status", ["pending", "running"]);
    expect(eqUser).toHaveBeenCalledTimes(1);
    expect(count).toBe(2);
  });

  it("loads proofread episode source with content and version", async () => {
    const maybeSingle = vi.fn().mockResolvedValue({
      data: {
        id: "f205315a-334c-4634-a502-840d164f463f",
        work_id: "631e155b-cafb-4a3e-9bb0-1dff1d7988fe",
        content_text: "첫 문단\n둘째 문단",
        content_json: { type: "doc" },
        version: 3,
      },
      error: null,
    });
    const eqEpisode = vi.fn().mockReturnValue({ maybeSingle });
    const eqWork = vi.fn().mockReturnValue({ eq: eqEpisode });
    const select = vi.fn().mockReturnValue({ eq: eqWork });
    const from = vi.fn().mockReturnValue({ select });

    const fakeSupabaseClient = {
      from,
    } as unknown as Parameters<typeof proofreadRepository.getEpisodeForProofread>[0];

    const episode = await proofreadRepository.getEpisodeForProofread(
      fakeSupabaseClient,
      {
        workId: "631e155b-cafb-4a3e-9bb0-1dff1d7988fe",
        episodeId: "f205315a-334c-4634-a502-840d164f463f",
      },
    );

    expect(episode).toEqual({
      id: "f205315a-334c-4634-a502-840d164f463f",
      workId: "631e155b-cafb-4a3e-9bb0-1dff1d7988fe",
      contentText: "첫 문단\n둘째 문단",
      contentJson: { type: "doc" },
      version: 3,
    });
  });
});

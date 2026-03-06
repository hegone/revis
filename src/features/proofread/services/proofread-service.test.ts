import { beforeEach, describe, expect, it, vi } from "vitest";
import { LlmClientError } from "@/core/ai/llm-client";
import {
  getProofreadJobForUser,
  requestProofreadForEpisode,
} from "@/features/proofread/services/proofread-service";

describe("proofread service", () => {
  const user = {
    id: "173ee39e-f4d7-4ee0-9bd9-c20cc85d6b59",
    email: "test@example.com",
  };
  const supabaseClient = {} as never;

  const usersRepository = {
    getUserPlanById: vi.fn(),
  };

  const proofreadRepository = {
    createProofreadJob: vi.fn(),
    getProofreadJob: vi.fn(),
    updateJobStatus: vi.fn(),
    countRunningJobs: vi.fn(),
    countMonthlyProofreadJobs: vi.fn(),
    getEpisodeForProofread: vi.fn(),
    updateEpisodeContentForProofread: vi.fn(),
  };

  const llmClient = {
    completeLlm: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(usersRepository.getUserPlanById).mockResolvedValue("free");
    vi.mocked(proofreadRepository.countRunningJobs).mockResolvedValue(0);
    vi.mocked(proofreadRepository.countMonthlyProofreadJobs).mockResolvedValue(0);
  });

  it("does not enforce a monthly proofread quota when the free-plan limit is unset", async () => {
    vi.mocked(proofreadRepository.countMonthlyProofreadJobs).mockResolvedValue(999);
    vi.mocked(proofreadRepository.getEpisodeForProofread).mockResolvedValue({
      id: "f205315a-334c-4634-a502-840d164f463f",
      workId: "631e155b-cafb-4a3e-9bb0-1dff1d7988fe",
      contentText: "그 는 왔다",
      contentJson: { type: "doc" },
      version: 1,
    });
    vi.mocked(proofreadRepository.createProofreadJob).mockResolvedValue({
      id: "a566223d-db79-4d72-a447-963acb6d8f81",
      workId: "631e155b-cafb-4a3e-9bb0-1dff1d7988fe",
      userId: user.id,
      episodeId: "f205315a-334c-4634-a502-840d164f463f",
      type: "proofread",
      status: "pending",
      inputParams: null,
      inputHash: "hash",
      result: null,
      model: null,
      tokenUsage: null,
      error: null,
      retryCount: 0,
      maxRetries: 2,
      createdAt: "2026-03-06T00:00:00.000Z",
      startedAt: null,
      finishedAt: null,
      estimatedCostKrw: null,
    });
    vi.mocked(llmClient.completeLlm).mockResolvedValue({
      content: JSON.stringify({
        corrections: [],
        skipped: [],
        stats: {
          totalErrors: 0,
          totalSuggestions: 0,
          totalSkipped: 0,
        },
      }),
      tokenUsage: {
        promptTokens: 100,
        completionTokens: 20,
      },
      model: "gpt-5-nano",
      durationMs: 10,
    });

    const result = await requestProofreadForEpisode(
      {
        workId: "631e155b-cafb-4a3e-9bb0-1dff1d7988fe",
        episodeId: "f205315a-334c-4634-a502-840d164f463f",
      },
      { supabaseClient, user, usersRepository, proofreadRepository, llmClient },
    );

    expect(result).toEqual({
      success: true,
      data: {
        jobId: "a566223d-db79-4d72-a447-963acb6d8f81",
        warnings: [],
        chunkCount: 1,
      },
    });
  });

  it("returns validation error when episode content is empty", async () => {
    vi.mocked(proofreadRepository.getEpisodeForProofread).mockResolvedValue({
      id: "f205315a-334c-4634-a502-840d164f463f",
      workId: "631e155b-cafb-4a3e-9bb0-1dff1d7988fe",
      contentText: "   ",
      contentJson: { type: "doc" },
      version: 1,
    });

    const result = await requestProofreadForEpisode(
      {
        workId: "631e155b-cafb-4a3e-9bb0-1dff1d7988fe",
        episodeId: "f205315a-334c-4634-a502-840d164f463f",
      },
      { supabaseClient, user, usersRepository, proofreadRepository, llmClient },
    );

    expect(result).toEqual({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "본문이 비어 있어 교정을 시작할 수 없습니다.",
      },
    });
  });

  it("rejects episode content that exceeds the 50,000-character limit", async () => {
    vi.mocked(proofreadRepository.getEpisodeForProofread).mockResolvedValue({
      id: "f205315a-334c-4634-a502-840d164f463f",
      workId: "631e155b-cafb-4a3e-9bb0-1dff1d7988fe",
      contentText: "가".repeat(50_001),
      contentJson: { type: "doc" },
      version: 1,
    });

    const result = await requestProofreadForEpisode(
      {
        workId: "631e155b-cafb-4a3e-9bb0-1dff1d7988fe",
        episodeId: "f205315a-334c-4634-a502-840d164f463f",
      },
      { supabaseClient, user, usersRepository, proofreadRepository, llmClient },
    );

    expect(result).toEqual({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "본문은 50,000자를 초과할 수 없습니다.",
      },
    });
    expect(proofreadRepository.createProofreadJob).not.toHaveBeenCalled();
    expect(llmClient.completeLlm).not.toHaveBeenCalled();
  });

  it("creates a job and marks it completed after a successful llm run", async () => {
    vi.mocked(proofreadRepository.getEpisodeForProofread).mockResolvedValue({
      id: "f205315a-334c-4634-a502-840d164f463f",
      workId: "631e155b-cafb-4a3e-9bb0-1dff1d7988fe",
      contentText: "그 는 왔다",
      contentJson: { type: "doc" },
      version: 1,
    });
    vi.mocked(proofreadRepository.createProofreadJob).mockResolvedValue({
      id: "a566223d-db79-4d72-a447-963acb6d8f81",
      workId: "631e155b-cafb-4a3e-9bb0-1dff1d7988fe",
      userId: user.id,
      episodeId: "f205315a-334c-4634-a502-840d164f463f",
      type: "proofread",
      status: "pending",
      inputParams: null,
      inputHash: "hash",
      result: null,
      model: null,
      tokenUsage: null,
      error: null,
      retryCount: 0,
      maxRetries: 2,
      createdAt: "2026-03-06T00:00:00.000Z",
      startedAt: null,
      finishedAt: null,
      estimatedCostKrw: null,
    });
    vi.mocked(llmClient.completeLlm).mockResolvedValue({
      content: JSON.stringify({
        corrections: [
          {
            id: "corr-1",
            type: "spacing",
            severity: "error",
            location: {
              paragraphIndex: 0,
              startOffset: 0,
              endOffset: 3,
            },
            original: "그 는",
            suggestion: "그는",
            reason: "띄어쓰기 수정",
            canAutoFix: true,
          },
        ],
        skipped: [],
        stats: {
          totalErrors: 1,
          totalSuggestions: 0,
          totalSkipped: 0,
        },
      }),
      tokenUsage: {
        promptTokens: 100,
        completionTokens: 20,
        cachedTokens: 3,
      },
      model: "gpt-5-nano",
      durationMs: 10,
    });

    const result = await requestProofreadForEpisode(
      {
        workId: "631e155b-cafb-4a3e-9bb0-1dff1d7988fe",
        episodeId: "f205315a-334c-4634-a502-840d164f463f",
      },
      { supabaseClient, user, usersRepository, proofreadRepository, llmClient },
    );

    expect(result).toEqual({
      success: true,
      data: {
        jobId: "a566223d-db79-4d72-a447-963acb6d8f81",
        warnings: [],
        chunkCount: 1,
      },
    });
    expect(proofreadRepository.updateJobStatus).toHaveBeenNthCalledWith(
      1,
      supabaseClient,
      "a566223d-db79-4d72-a447-963acb6d8f81",
      {
        status: "running",
        retryCount: 0,
      },
    );
    expect(proofreadRepository.updateJobStatus).toHaveBeenNthCalledWith(
      2,
      supabaseClient,
      "a566223d-db79-4d72-a447-963acb6d8f81",
      expect.objectContaining({
        status: "completed",
        model: "gpt-5-nano",
      }),
    );
  });

  it("marks the job failed when llm returns a correction whose offsets do not match the source paragraph", async () => {
    vi.mocked(proofreadRepository.getEpisodeForProofread).mockResolvedValue({
      id: "f205315a-334c-4634-a502-840d164f463f",
      workId: "631e155b-cafb-4a3e-9bb0-1dff1d7988fe",
      contentText: "그 는 왔다",
      contentJson: { type: "doc" },
      version: 1,
    });
    vi.mocked(proofreadRepository.createProofreadJob).mockResolvedValue({
      id: "a566223d-db79-4d72-a447-963acb6d8f81",
      workId: "631e155b-cafb-4a3e-9bb0-1dff1d7988fe",
      userId: user.id,
      episodeId: "f205315a-334c-4634-a502-840d164f463f",
      type: "proofread",
      status: "pending",
      inputParams: null,
      inputHash: "hash",
      result: null,
      model: null,
      tokenUsage: null,
      error: null,
      retryCount: 0,
      maxRetries: 2,
      createdAt: "2026-03-06T00:00:00.000Z",
      startedAt: null,
      finishedAt: null,
      estimatedCostKrw: null,
    });
    vi.mocked(llmClient.completeLlm).mockResolvedValue({
      content: JSON.stringify({
        corrections: [
          {
            id: "corr-1",
            type: "spacing",
            severity: "error",
            location: {
              paragraphIndex: 0,
              startOffset: 1,
              endOffset: 3,
            },
            original: "그 는",
            suggestion: "그는",
            reason: "띄어쓰기 수정",
            canAutoFix: true,
          },
        ],
        skipped: [],
        stats: {
          totalErrors: 1,
          totalSuggestions: 0,
          totalSkipped: 0,
        },
      }),
      tokenUsage: {
        promptTokens: 100,
        completionTokens: 20,
      },
      model: "gpt-5-nano",
      durationMs: 10,
    });

    const result = await requestProofreadForEpisode(
      {
        workId: "631e155b-cafb-4a3e-9bb0-1dff1d7988fe",
        episodeId: "f205315a-334c-4634-a502-840d164f463f",
      },
      { supabaseClient, user, usersRepository, proofreadRepository, llmClient },
    );

    expect(result).toEqual({
      success: true,
      data: {
        jobId: "a566223d-db79-4d72-a447-963acb6d8f81",
        warnings: [],
        chunkCount: 1,
      },
    });
    expect(proofreadRepository.updateJobStatus).toHaveBeenLastCalledWith(
      supabaseClient,
      "a566223d-db79-4d72-a447-963acb6d8f81",
      expect.objectContaining({
        status: "failed",
        error: expect.objectContaining({
          code: "ANALYSIS_RESULT_INVALID",
        }),
      }),
    );
  });

  it("marks the job failed when llm returns an out-of-range paragraph index", async () => {
    vi.mocked(proofreadRepository.getEpisodeForProofread).mockResolvedValue({
      id: "f205315a-334c-4634-a502-840d164f463f",
      workId: "631e155b-cafb-4a3e-9bb0-1dff1d7988fe",
      contentText: "그 는 왔다",
      contentJson: { type: "doc" },
      version: 1,
    });
    vi.mocked(proofreadRepository.createProofreadJob).mockResolvedValue({
      id: "a566223d-db79-4d72-a447-963acb6d8f81",
      workId: "631e155b-cafb-4a3e-9bb0-1dff1d7988fe",
      userId: user.id,
      episodeId: "f205315a-334c-4634-a502-840d164f463f",
      type: "proofread",
      status: "pending",
      inputParams: null,
      inputHash: "hash",
      result: null,
      model: null,
      tokenUsage: null,
      error: null,
      retryCount: 0,
      maxRetries: 2,
      createdAt: "2026-03-06T00:00:00.000Z",
      startedAt: null,
      finishedAt: null,
      estimatedCostKrw: null,
    });
    vi.mocked(llmClient.completeLlm).mockResolvedValue({
      content: JSON.stringify({
        corrections: [],
        skipped: [
          {
            text: "으아아아",
            reason: "intentional_exclamation",
            paragraphIndex: 5,
          },
        ],
        stats: {
          totalErrors: 0,
          totalSuggestions: 0,
          totalSkipped: 1,
        },
      }),
      tokenUsage: {
        promptTokens: 100,
        completionTokens: 20,
      },
      model: "gpt-5-nano",
      durationMs: 10,
    });

    const result = await requestProofreadForEpisode(
      {
        workId: "631e155b-cafb-4a3e-9bb0-1dff1d7988fe",
        episodeId: "f205315a-334c-4634-a502-840d164f463f",
      },
      { supabaseClient, user, usersRepository, proofreadRepository, llmClient },
    );

    expect(result).toEqual({
      success: true,
      data: {
        jobId: "a566223d-db79-4d72-a447-963acb6d8f81",
        warnings: [],
        chunkCount: 1,
      },
    });

    expect(proofreadRepository.updateJobStatus).toHaveBeenLastCalledWith(
      supabaseClient,
      "a566223d-db79-4d72-a447-963acb6d8f81",
      expect.objectContaining({
        status: "failed",
        error: expect.objectContaining({
          code: "ANALYSIS_RESULT_INVALID",
        }),
      }),
    );
  });

  it("marks the job failed and still returns the job id when llm fails", async () => {
    vi.mocked(proofreadRepository.getEpisodeForProofread).mockResolvedValue({
      id: "f205315a-334c-4634-a502-840d164f463f",
      workId: "631e155b-cafb-4a3e-9bb0-1dff1d7988fe",
      contentText: "그 는 왔다",
      contentJson: { type: "doc" },
      version: 1,
    });
    vi.mocked(proofreadRepository.createProofreadJob).mockResolvedValue({
      id: "a566223d-db79-4d72-a447-963acb6d8f81",
      workId: "631e155b-cafb-4a3e-9bb0-1dff1d7988fe",
      userId: user.id,
      episodeId: "f205315a-334c-4634-a502-840d164f463f",
      type: "proofread",
      status: "pending",
      inputParams: null,
      inputHash: "hash",
      result: null,
      model: null,
      tokenUsage: null,
      error: null,
      retryCount: 0,
      maxRetries: 2,
      createdAt: "2026-03-06T00:00:00.000Z",
      startedAt: null,
      finishedAt: null,
      estimatedCostKrw: null,
    });
    vi.mocked(llmClient.completeLlm).mockRejectedValue(
      new LlmClientError("LLM_RATE_LIMIT", "Rate limit exceeded"),
    );

    const result = await requestProofreadForEpisode(
      {
        workId: "631e155b-cafb-4a3e-9bb0-1dff1d7988fe",
        episodeId: "f205315a-334c-4634-a502-840d164f463f",
      },
      { supabaseClient, user, usersRepository, proofreadRepository, llmClient },
    );

    expect(result).toEqual({
      success: true,
      data: {
        jobId: "a566223d-db79-4d72-a447-963acb6d8f81",
        warnings: [],
        chunkCount: 1,
      },
    });
    expect(proofreadRepository.updateJobStatus).toHaveBeenLastCalledWith(
      supabaseClient,
      "a566223d-db79-4d72-a447-963acb6d8f81",
      expect.objectContaining({
        status: "failed",
        error: expect.objectContaining({
          code: "LLM_RATE_LIMIT",
        }),
      }),
    );
  });

  it("returns a performance warning and splits large episodes into multiple llm chunks", async () => {
    const largeFirstParagraph = "가".repeat(20_000);
    const largeSecondParagraph = "나".repeat(15_005);

    vi.mocked(proofreadRepository.getEpisodeForProofread).mockResolvedValue({
      id: "f205315a-334c-4634-a502-840d164f463f",
      workId: "631e155b-cafb-4a3e-9bb0-1dff1d7988fe",
      contentText: `${largeFirstParagraph}\n${largeSecondParagraph}`,
      contentJson: { type: "doc" },
      version: 1,
    });
    vi.mocked(proofreadRepository.createProofreadJob).mockResolvedValue({
      id: "a566223d-db79-4d72-a447-963acb6d8f81",
      workId: "631e155b-cafb-4a3e-9bb0-1dff1d7988fe",
      userId: user.id,
      episodeId: "f205315a-334c-4634-a502-840d164f463f",
      type: "proofread",
      status: "pending",
      inputParams: null,
      inputHash: "hash",
      result: null,
      model: null,
      tokenUsage: null,
      error: null,
      retryCount: 0,
      maxRetries: 2,
      createdAt: "2026-03-06T00:00:00.000Z",
      startedAt: null,
      finishedAt: null,
      estimatedCostKrw: null,
    });
    vi.mocked(llmClient.completeLlm)
      .mockResolvedValueOnce({
        content: JSON.stringify({
          corrections: [],
          skipped: [],
          stats: {
            totalErrors: 0,
            totalSuggestions: 0,
            totalSkipped: 0,
          },
        }),
        tokenUsage: {
          promptTokens: 100,
          completionTokens: 20,
          cachedTokens: 4,
        },
        model: "gpt-5-nano",
        durationMs: 10,
      })
      .mockResolvedValueOnce({
        content: JSON.stringify({
          corrections: [],
          skipped: [
            {
              text: largeSecondParagraph.slice(0, 5),
              reason: "intentional_exclamation",
              paragraphIndex: 1,
            },
          ],
          stats: {
            totalErrors: 0,
            totalSuggestions: 0,
            totalSkipped: 1,
          },
        }),
        tokenUsage: {
          promptTokens: 90,
          completionTokens: 15,
          cachedTokens: 2,
        },
        model: "gpt-5-nano",
        durationMs: 10,
      });

    const result = await requestProofreadForEpisode(
      {
        workId: "631e155b-cafb-4a3e-9bb0-1dff1d7988fe",
        episodeId: "f205315a-334c-4634-a502-840d164f463f",
      },
      { supabaseClient, user, usersRepository, proofreadRepository, llmClient },
    );

    expect(result).toEqual({
      success: true,
      data: {
        jobId: "a566223d-db79-4d72-a447-963acb6d8f81",
        warnings: [
          {
            code: "LARGE_EPISODE_PERFORMANCE_WARNING",
            message:
              "본문이 30,000자를 넘어 여러 청크로 나누어 교정합니다. 완료까지 시간이 더 걸릴 수 있습니다.",
          },
        ],
        chunkCount: 2,
      },
    });
    expect(proofreadRepository.createProofreadJob).toHaveBeenCalledWith(
      supabaseClient,
      expect.objectContaining({
        inputParams: {
          paragraphCount: 2,
          contentLength: 35_006,
          chunkCount: 2,
          warningCodes: ["LARGE_EPISODE_PERFORMANCE_WARNING"],
        },
      }),
    );
    expect(llmClient.completeLlm).toHaveBeenCalledTimes(2);
    expect(proofreadRepository.updateJobStatus).toHaveBeenNthCalledWith(
      2,
      supabaseClient,
      "a566223d-db79-4d72-a447-963acb6d8f81",
      expect.objectContaining({
        status: "completed",
        tokenUsage: {
          prompt_tokens: 190,
          completion_tokens: 35,
          cached_tokens: 6,
        },
        result: {
          corrections: [],
          skipped: [
            {
              text: largeSecondParagraph.slice(0, 5),
              reason: "intentional_exclamation",
              paragraphIndex: 1,
            },
          ],
          stats: {
            totalErrors: 0,
            totalSuggestions: 0,
            totalSkipped: 1,
          },
        },
      }),
    );
  });

  it("returns a normalized proofread job", async () => {
    vi.mocked(proofreadRepository.getProofreadJob).mockResolvedValue({
      id: "a566223d-db79-4d72-a447-963acb6d8f81",
      workId: "631e155b-cafb-4a3e-9bb0-1dff1d7988fe",
      userId: user.id,
      episodeId: "f205315a-334c-4634-a502-840d164f463f",
      type: "proofread",
      status: "completed",
      inputParams: null,
      inputHash: "hash",
      result: {
        corrections: [],
        skipped: [],
        stats: {
          totalErrors: 0,
          totalSuggestions: 0,
          totalSkipped: 0,
        },
      },
      model: "gpt-5-nano",
      tokenUsage: null,
      error: null,
      retryCount: 0,
      maxRetries: 2,
      createdAt: "2026-03-06T00:00:00.000Z",
      startedAt: "2026-03-06T00:00:01.000Z",
      finishedAt: "2026-03-06T00:00:02.000Z",
      estimatedCostKrw: null,
    });

    const result = await getProofreadJobForUser(
      { jobId: "a566223d-db79-4d72-a447-963acb6d8f81" },
      { supabaseClient, user, proofreadRepository },
    );

    expect(result).toEqual({
      success: true,
      data: {
        job: expect.objectContaining({
          type: "proofread",
          status: "completed",
        }),
      },
    });
  });
});

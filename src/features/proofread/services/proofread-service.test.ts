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

  function createPendingProofreadJobResult() {
    return {
      outcome: "created" as const,
      job: {
        id: "a566223d-db79-4d72-a447-963acb6d8f81",
        workId: "631e155b-cafb-4a3e-9bb0-1dff1d7988fe",
        userId: user.id,
        episodeId: "f205315a-334c-4634-a502-840d164f463f",
        type: "proofread" as const,
        status: "pending" as const,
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
      },
    };
  }

  it("does not enforce a monthly proofread quota when the free-plan limit is unset", async () => {
    vi.mocked(proofreadRepository.countMonthlyProofreadJobs).mockResolvedValue(999);
    vi.mocked(proofreadRepository.getEpisodeForProofread).mockResolvedValue({
      id: "f205315a-334c-4634-a502-840d164f463f",
      workId: "631e155b-cafb-4a3e-9bb0-1dff1d7988fe",
      contentText: "그 는 왔다",
      contentJson: { type: "doc" },
      version: 1,
    });
    vi.mocked(proofreadRepository.createProofreadJob).mockResolvedValue(createPendingProofreadJobResult());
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

  it("returns concurrent-limit error when the atomic job reservation RPC rejects the slot", async () => {
    vi.mocked(proofreadRepository.getEpisodeForProofread).mockResolvedValue({
      id: "f205315a-334c-4634-a502-840d164f463f",
      workId: "631e155b-cafb-4a3e-9bb0-1dff1d7988fe",
      contentText: "그 는 왔다",
      contentJson: { type: "doc" },
      version: 1,
    });
    vi.mocked(proofreadRepository.createProofreadJob).mockResolvedValue({
      outcome: "concurrent_limit_exceeded",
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
        code: "CONCURRENT_LIMIT_EXCEEDED",
        message: "동시에 실행할 수 있는 교정 작업은 최대 2개입니다.",
        details: {
          limit: 2,
        },
      },
    });
    expect(proofreadRepository.countRunningJobs).not.toHaveBeenCalled();
    expect(llmClient.completeLlm).not.toHaveBeenCalled();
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
    vi.mocked(proofreadRepository.createProofreadJob).mockResolvedValue(createPendingProofreadJobResult());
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

  it("returns an error when llm returns a correction whose offsets do not match the source paragraph", async () => {
    vi.mocked(proofreadRepository.getEpisodeForProofread).mockResolvedValue({
      id: "f205315a-334c-4634-a502-840d164f463f",
      workId: "631e155b-cafb-4a3e-9bb0-1dff1d7988fe",
      contentText: "그 는 왔다",
      contentJson: { type: "doc" },
      version: 1,
    });
    vi.mocked(proofreadRepository.createProofreadJob).mockResolvedValue(createPendingProofreadJobResult());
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
      success: false,
      error: {
        code: "ANALYSIS_RESULT_INVALID",
        message: "교정 결과의 원문과 좌표가 실제 문단 텍스트와 일치하지 않습니다.",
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

  it("returns an error when llm returns an out-of-range paragraph index", async () => {
    vi.mocked(proofreadRepository.getEpisodeForProofread).mockResolvedValue({
      id: "f205315a-334c-4634-a502-840d164f463f",
      workId: "631e155b-cafb-4a3e-9bb0-1dff1d7988fe",
      contentText: "그 는 왔다",
      contentJson: { type: "doc" },
      version: 1,
    });
    vi.mocked(proofreadRepository.createProofreadJob).mockResolvedValue(createPendingProofreadJobResult());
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
      success: false,
      error: {
        code: "ANALYSIS_RESULT_INVALID",
        message: "건너뜀 결과에 존재하지 않는 문단 좌표가 포함되어 있습니다.",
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

  it("returns an error when llm returns offsets beyond the paragraph length", async () => {
    vi.mocked(proofreadRepository.getEpisodeForProofread).mockResolvedValue({
      id: "f205315a-334c-4634-a502-840d164f463f",
      workId: "631e155b-cafb-4a3e-9bb0-1dff1d7988fe",
      contentText: "그 는 왔다",
      contentJson: { type: "doc" },
      version: 1,
    });
    vi.mocked(proofreadRepository.createProofreadJob).mockResolvedValue(createPendingProofreadJobResult());
    vi.mocked(llmClient.completeLlm).mockResolvedValue({
      content: JSON.stringify({
        corrections: [
          {
            id: "corr-1",
            type: "spacing",
            severity: "error",
            location: {
              paragraphIndex: 0,
              startOffset: 20,
              endOffset: 20,
            },
            original: "",
            suggestion: "그는",
            reason: "잘못된 좌표",
            canAutoFix: false,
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
      success: false,
      error: {
        code: "ANALYSIS_RESULT_INVALID",
        message: "교정 결과의 좌표가 문단 범위를 벗어났습니다.",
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

  it("returns an error when llm fails after exhausting retries", async () => {
    vi.mocked(proofreadRepository.getEpisodeForProofread).mockResolvedValue({
      id: "f205315a-334c-4634-a502-840d164f463f",
      workId: "631e155b-cafb-4a3e-9bb0-1dff1d7988fe",
      contentText: "그 는 왔다",
      contentJson: { type: "doc" },
      version: 1,
    });
    vi.mocked(proofreadRepository.createProofreadJob).mockResolvedValue(createPendingProofreadJobResult());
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
      success: false,
      error: {
        code: "LLM_RATE_LIMIT",
        message: "Rate limit exceeded",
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

  it("retries transport failures before failing the job", async () => {
    vi.mocked(proofreadRepository.getEpisodeForProofread).mockResolvedValue({
      id: "f205315a-334c-4634-a502-840d164f463f",
      workId: "631e155b-cafb-4a3e-9bb0-1dff1d7988fe",
      contentText: "그 는 왔다",
      contentJson: { type: "doc" },
      version: 1,
    });
    vi.mocked(proofreadRepository.createProofreadJob).mockResolvedValue(createPendingProofreadJobResult());
    vi.mocked(llmClient.completeLlm)
      .mockRejectedValueOnce(
        new LlmClientError("LLM_REQUEST_FAILED", "transport failed"),
      )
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
    expect(llmClient.completeLlm).toHaveBeenCalledTimes(2);
    expect(proofreadRepository.updateJobStatus).toHaveBeenNthCalledWith(
      3,
      supabaseClient,
      "a566223d-db79-4d72-a447-963acb6d8f81",
      expect.objectContaining({
        status: "completed",
      }),
    );
  });

  it("does not retry non-rate-limited 4xx llm api errors", async () => {
    vi.mocked(proofreadRepository.getEpisodeForProofread).mockResolvedValue({
      id: "f205315a-334c-4634-a502-840d164f463f",
      workId: "631e155b-cafb-4a3e-9bb0-1dff1d7988fe",
      contentText: "그 는 왔다",
      contentJson: { type: "doc" },
      version: 1,
    });
    vi.mocked(proofreadRepository.createProofreadJob).mockResolvedValue(
      createPendingProofreadJobResult(),
    );
    vi.mocked(llmClient.completeLlm).mockRejectedValue(
      new LlmClientError("LLM_API_CLIENT_ERROR", "invalid request", { status: 400 }),
    );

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
        code: "LLM_API_CLIENT_ERROR",
        message: "invalid request",
      },
    });
    expect(llmClient.completeLlm).toHaveBeenCalledTimes(1);
    expect(proofreadRepository.updateJobStatus).toHaveBeenLastCalledWith(
      supabaseClient,
      "a566223d-db79-4d72-a447-963acb6d8f81",
      expect.objectContaining({
        status: "failed",
        retryCount: 0,
        error: {
          code: "LLM_API_CLIENT_ERROR",
          message: "invalid request",
        },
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
    vi.mocked(proofreadRepository.createProofreadJob).mockResolvedValue(createPendingProofreadJobResult());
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

  it("splits a single oversized paragraph into multiple llm chunks", async () => {
    const oversizedParagraph = "가".repeat(26_000);

    vi.mocked(proofreadRepository.getEpisodeForProofread).mockResolvedValue({
      id: "f205315a-334c-4634-a502-840d164f463f",
      workId: "631e155b-cafb-4a3e-9bb0-1dff1d7988fe",
      contentText: oversizedParagraph,
      contentJson: { type: "doc" },
      version: 1,
    });
    vi.mocked(proofreadRepository.createProofreadJob).mockResolvedValue(createPendingProofreadJobResult());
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
        },
        model: "gpt-5-nano",
        durationMs: 10,
      })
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
          promptTokens: 80,
          completionTokens: 10,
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
        chunkCount: 2,
      },
    });
    expect(llmClient.completeLlm).toHaveBeenCalledTimes(2);
  });

  it("rejects corrections whose absolute offsets fall outside the current oversized-paragraph segment", async () => {
    const oversizedParagraph = "가".repeat(26_000);

    vi.mocked(proofreadRepository.getEpisodeForProofread).mockResolvedValue({
      id: "f205315a-334c-4634-a502-840d164f463f",
      workId: "631e155b-cafb-4a3e-9bb0-1dff1d7988fe",
      contentText: oversizedParagraph,
      contentJson: { type: "doc" },
      version: 1,
    });
    vi.mocked(proofreadRepository.createProofreadJob).mockResolvedValue(
      createPendingProofreadJobResult(),
    );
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
        },
        model: "gpt-5-nano",
        durationMs: 10,
      })
      .mockResolvedValueOnce({
        content: JSON.stringify({
          corrections: [
            {
              id: "corr-1",
              type: "style",
              severity: "suggestion",
              location: {
                paragraphIndex: 0,
                startOffset: 0,
                endOffset: 1,
              },
              original: "가",
              suggestion: "나",
              reason: "세그먼트 내부 좌표를 잘못 반환한 케이스",
              canAutoFix: false,
            },
          ],
          skipped: [],
          stats: {
            totalErrors: 0,
            totalSuggestions: 1,
            totalSkipped: 0,
          },
        }),
        tokenUsage: {
          promptTokens: 80,
          completionTokens: 10,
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
      success: false,
      error: {
        code: "ANALYSIS_RESULT_INVALID",
        message: "교정 결과의 좌표가 현재 세그먼트 범위를 벗어났습니다.",
      },
    });
    expect(proofreadRepository.updateJobStatus).toHaveBeenLastCalledWith(
      supabaseClient,
      "a566223d-db79-4d72-a447-963acb6d8f81",
      expect.objectContaining({
        status: "failed",
        error: {
          code: "ANALYSIS_RESULT_INVALID",
          message: "교정 결과의 좌표가 현재 세그먼트 범위를 벗어났습니다.",
        },
      }),
    );
  });

  it("renames duplicate correction ids when merging chunk results", async () => {
    const largeFirstParagraph = "가".repeat(20_000);
    const largeSecondParagraph = "나".repeat(15_005);

    vi.mocked(proofreadRepository.getEpisodeForProofread).mockResolvedValue({
      id: "f205315a-334c-4634-a502-840d164f463f",
      workId: "631e155b-cafb-4a3e-9bb0-1dff1d7988fe",
      contentText: `${largeFirstParagraph}\n${largeSecondParagraph}`,
      contentJson: { type: "doc" },
      version: 1,
    });
    vi.mocked(proofreadRepository.createProofreadJob).mockResolvedValue(createPendingProofreadJobResult());
    vi.mocked(llmClient.completeLlm)
      .mockResolvedValueOnce({
        content: JSON.stringify({
          corrections: [
            {
              id: "corr-1",
              type: "style",
              severity: "suggestion",
              location: {
                paragraphIndex: 0,
                startOffset: 0,
                endOffset: 2,
              },
              original: largeFirstParagraph.slice(0, 2),
              suggestion: largeFirstParagraph.slice(0, 2),
              reason: "첫 청크 제안",
              canAutoFix: false,
            },
          ],
          skipped: [],
          stats: {
            totalErrors: 0,
            totalSuggestions: 1,
            totalSkipped: 0,
          },
        }),
        tokenUsage: {
          promptTokens: 100,
          completionTokens: 20,
        },
        model: "gpt-5-nano",
        durationMs: 10,
      })
      .mockResolvedValueOnce({
        content: JSON.stringify({
          corrections: [
            {
              id: "corr-1",
              type: "style",
              severity: "suggestion",
              location: {
                paragraphIndex: 1,
                startOffset: 0,
                endOffset: 2,
              },
              original: largeSecondParagraph.slice(0, 2),
              suggestion: largeSecondParagraph.slice(0, 2),
              reason: "둘째 청크 제안",
              canAutoFix: false,
            },
          ],
          skipped: [],
          stats: {
            totalErrors: 0,
            totalSuggestions: 1,
            totalSkipped: 0,
          },
        }),
        tokenUsage: {
          promptTokens: 80,
          completionTokens: 10,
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
    expect(proofreadRepository.updateJobStatus).toHaveBeenLastCalledWith(
      supabaseClient,
      "a566223d-db79-4d72-a447-963acb6d8f81",
      expect.objectContaining({
        status: "completed",
        result: expect.objectContaining({
          corrections: [
            expect.objectContaining({ id: "chunk-0-corr-1" }),
            expect.objectContaining({ id: "chunk-1-corr-1" }),
          ],
        }),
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

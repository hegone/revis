import { describe, expect, it, vi } from "vitest";
import { RepositoryError } from "@/core/db/repository-error";
import { runExtractSettingsJob } from "./extract-settings-job-runner";

const baseJob = {
  id: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
  workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
  userId: "3f8608dc-17ce-4219-974f-d5cb74e6f55e",
  episodeId: "8d7d7c52-ae97-4c73-9d3a-7759ed600b31",
  type: "extract_settings",
  status: "running",
  inputParams: {},
  inputHash: null,
  resultSummary: null,
  model: null,
  tokenUsage: null,
  error: null,
  retryCount: 0,
  maxRetries: 2,
  createdAt: "2026-03-07T00:00:00.000Z",
  startedAt: "2026-03-07T00:00:01.000Z",
  finishedAt: null,
  estimatedCostKrw: null,
} as const;

describe("runExtractSettingsJob", () => {
  it("completes with zero counts when no suggestions are generated", async () => {
    const replacePendingExtractSettingsSuggestionsForEpisode = vi
      .fn()
      .mockResolvedValue([]);

    const result = await runExtractSettingsJob(baseJob, {
      supabaseClient: {} as never,
      readEpisode: vi.fn().mockResolvedValue({
        id: baseJob.episodeId,
        workId: baseJob.workId,
        episodeNumber: 7,
        contentText: "설정 추출 후보가 없는 평이한 문장이다.",
      }),
      extractSuggestions: vi.fn().mockResolvedValue({
        suggestions: [],
        skippedCount: 1,
        model: null,
        tokenUsage: null,
      }),
      suggestionsRepository: {
        replacePendingExtractSettingsSuggestionsForEpisode,
      },
    });

    expect(replacePendingExtractSettingsSuggestionsForEpisode).toHaveBeenCalledWith(
      expect.anything(),
      {
        workId: baseJob.workId,
        jobId: baseJob.id,
        episodeId: baseJob.episodeId,
        suggestions: [],
      },
    );
    expect(result).toMatchObject({
      success: true,
      completion: {
        resultSummary: {
          suggestionCount: 0,
          newEntryCount: 0,
          updateEntryCount: 0,
          skippedCount: 1,
        },
      },
    });
  });

  it("persists generated suggestions and rejects jobs without episode ids", async () => {
    const replacePendingExtractSettingsSuggestionsForEpisode = vi
      .fn()
      .mockResolvedValue([
        {
          id: "2e37ce31-f1b5-418f-a2a8-1f1b4b7c4a77",
          workId: baseJob.workId,
          jobId: baseJob.id,
          episodeId: baseJob.episodeId,
          suggestionType: "update_entry",
          category: "character",
          targetEntryId: "11111111-1111-4111-8111-111111111111",
          suggestedData: {
            lastEpisode: 12,
            sourceParagraphs: [
              {
                paragraphIndex: 0,
                excerpt: "김도현은 검을 뽑았다.",
              },
            ],
          },
          reasoning: "기존 캐릭터 재등장",
          status: "pending",
          resolvedAt: null,
          createdAt: "2026-03-07T00:00:10.000Z",
        },
      ]);

    const successResult = await runExtractSettingsJob(baseJob, {
      supabaseClient: {} as never,
      readEpisode: vi.fn().mockResolvedValue({
        id: baseJob.episodeId,
        workId: baseJob.workId,
        episodeNumber: 12,
        contentText: "김도현은 검을 뽑았다.",
      }),
      extractSuggestions: vi.fn().mockResolvedValue({
        suggestions: [
          {
            suggestionType: "update_entry",
            category: "character",
            targetEntryId: "11111111-1111-4111-8111-111111111111",
            payload: {
              lastEpisode: 12,
              sourceParagraphs: [
                {
                  paragraphIndex: 0,
                  excerpt: "김도현은 검을 뽑았다.",
                },
              ],
            },
            reasoning: "기존 캐릭터 재등장",
          },
        ],
        skippedCount: 0,
        model: "gpt-5-nano",
        tokenUsage: {
          promptTokens: 120,
          completionTokens: 12,
          cachedTokens: 40,
          totalTokens: 132,
        },
      }),
      suggestionsRepository: {
        replacePendingExtractSettingsSuggestionsForEpisode,
      },
    });

    expect(successResult).toMatchObject({
      success: true,
      completion: {
        resultSummary: {
          suggestionCount: 1,
          updateEntryCount: 1,
        },
        model: "gpt-5-nano",
        tokenUsage: {
          promptTokens: 120,
          completionTokens: 12,
          cachedTokens: 40,
          totalTokens: 132,
        },
      },
    });
    expect(
      replacePendingExtractSettingsSuggestionsForEpisode,
    ).toHaveBeenCalledWith(
      expect.anything(),
      {
        workId: baseJob.workId,
        jobId: baseJob.id,
        episodeId: baseJob.episodeId,
        suggestions: [
          {
            suggestionType: "update_entry",
            category: "character",
            targetEntryId: "11111111-1111-4111-8111-111111111111",
            suggestedData: {
              lastEpisode: 12,
              sourceParagraphs: [
                {
                  paragraphIndex: 0,
                  excerpt: "김도현은 검을 뽑았다.",
                },
              ],
            },
            reasoning: "기존 캐릭터 재등장",
          },
        ],
      },
    );
    expect(
      replacePendingExtractSettingsSuggestionsForEpisode,
    ).toHaveBeenCalledTimes(1);

    const missingEpisodeResult = await runExtractSettingsJob(
      {
        ...baseJob,
        episodeId: null,
      },
      {
        supabaseClient: {} as never,
        readEpisode: vi.fn(),
        extractSuggestions: vi.fn(),
        suggestionsRepository: {
          replacePendingExtractSettingsSuggestionsForEpisode: vi.fn(),
        },
      },
    );

    expect(missingEpisodeResult).toEqual({
      success: false,
      failure: {
        code: "ANALYSIS_JOB_INPUT_INVALID",
        message: "extract_settings 작업 입력이 올바르지 않습니다.",
        category: "permanent",
        retryable: false,
        details: {
          type: "extract_settings",
        },
      },
    });
  });

  it("derives completed counts from persisted replacement rows when stale jobs no-op", async () => {
    const replacePendingExtractSettingsSuggestionsForEpisode = vi
      .fn()
      .mockResolvedValue([]);

    const result = await runExtractSettingsJob(baseJob, {
      supabaseClient: {} as never,
      readEpisode: vi.fn().mockResolvedValue({
        id: baseJob.episodeId,
        workId: baseJob.workId,
        episodeNumber: 12,
        contentText: "김도현은 검을 뽑았다.",
      }),
      extractSuggestions: vi.fn().mockResolvedValue({
        suggestions: [
          {
            suggestionType: "update_entry",
            category: "character",
            targetEntryId: "11111111-1111-4111-8111-111111111111",
            payload: {
              lastEpisode: 12,
              sourceParagraphs: [
                {
                  paragraphIndex: 0,
                  excerpt: "김도현은 검을 뽑았다.",
                },
              ],
            },
            reasoning: "기존 캐릭터 재등장",
          },
        ],
        skippedCount: 0,
        model: null,
        tokenUsage: null,
      }),
      suggestionsRepository: {
        replacePendingExtractSettingsSuggestionsForEpisode,
      },
    });

    expect(result).toMatchObject({
      success: true,
      completion: {
        resultSummary: {
          suggestionCount: 0,
          newEntryCount: 0,
          updateEntryCount: 0,
          skippedCount: 0,
        },
      },
    });
  });

  it("treats empty episode text as a no-op without calling extraction", async () => {
    const extractSuggestions = vi.fn();

    const result = await runExtractSettingsJob(baseJob, {
      supabaseClient: {} as never,
      readEpisode: vi.fn().mockResolvedValue({
        id: baseJob.episodeId,
        workId: baseJob.workId,
        episodeNumber: 12,
        contentText: "",
      }),
      extractSuggestions,
      suggestionsRepository: {
        replacePendingExtractSettingsSuggestionsForEpisode: vi
          .fn()
          .mockResolvedValue([]),
      },
    });

    expect(extractSuggestions).not.toHaveBeenCalled();
    expect(result).toMatchObject({
      success: true,
      completion: {
        resultSummary: {
          suggestionCount: 0,
          skippedCount: 0,
        },
      },
    });
  });

  it("preserves previous pending suggestions when extraction fails before replacement is ready", async () => {
    const replacePendingExtractSettingsSuggestionsForEpisode = vi
      .fn()
      .mockResolvedValue([]);

    await expect(
      runExtractSettingsJob(baseJob, {
        supabaseClient: {} as never,
        readEpisode: vi.fn().mockResolvedValue({
          id: baseJob.episodeId,
          workId: baseJob.workId,
          episodeNumber: 12,
          contentText: "김도현은 검을 뽑았다.",
        }),
        extractSuggestions: vi.fn().mockRejectedValue(new Error("OPENAI_TIMEOUT")),
        suggestionsRepository: {
          replacePendingExtractSettingsSuggestionsForEpisode,
        },
      }),
    ).rejects.toThrow("OPENAI_TIMEOUT");

    expect(
      replacePendingExtractSettingsSuggestionsForEpisode,
    ).not.toHaveBeenCalled();
  });

  it("marks repository query failures as transient so worker retries can recover", async () => {
    const result = await runExtractSettingsJob(baseJob, {
      supabaseClient: {} as never,
      readEpisode: vi.fn().mockRejectedValue(
        new RepositoryError(
          "EPISODE_QUERY_FAILED",
          "회차를 조회하지 못했습니다.",
          "08006",
        ),
      ),
      extractSuggestions: vi.fn(),
      suggestionsRepository: {
        replacePendingExtractSettingsSuggestionsForEpisode: vi.fn(),
      },
    });

    expect(result).toEqual({
      success: false,
      failure: {
        code: "EPISODE_QUERY_FAILED",
        message: "회차를 조회하지 못했습니다.",
        category: "transient",
        retryable: true,
        details: {
          repositoryCode: "EPISODE_QUERY_FAILED",
          dbCode: "08006",
        },
      },
    });
  });

  it("keeps RPC contract failures permanent instead of retrying them", async () => {
    const result = await runExtractSettingsJob(baseJob, {
      supabaseClient: {} as never,
      readEpisode: vi.fn().mockResolvedValue({
        id: baseJob.episodeId,
        workId: baseJob.workId,
        episodeNumber: 12,
        contentText: "김도현은 검을 뽑았다.",
      }),
      extractSuggestions: vi.fn().mockResolvedValue({
        suggestions: [],
        skippedCount: 0,
        model: null,
        tokenUsage: null,
      }),
      suggestionsRepository: {
        replacePendingExtractSettingsSuggestionsForEpisode: vi
          .fn()
          .mockRejectedValue(
            new RepositoryError(
              "SUGGESTIONS_REPLACE_FOR_EPISODE_FAILED",
              "같은 회차의 추출 제안을 교체하지 못했습니다.",
              "22023",
              {
                hint: "extract_settings_suggestions_invalid_payload",
              },
            ),
          ),
      },
    });

    expect(result).toEqual({
      success: false,
      failure: {
        code: "SUGGESTIONS_REPLACE_FOR_EPISODE_FAILED",
        message: "같은 회차의 추출 제안을 교체하지 못했습니다.",
        category: "permanent",
        retryable: false,
        details: {
          repositoryCode: "SUGGESTIONS_REPLACE_FOR_EPISODE_FAILED",
          dbCode: "22023",
          hint: "extract_settings_suggestions_invalid_payload",
        },
      },
    });
  });
});

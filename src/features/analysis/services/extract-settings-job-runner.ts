import type {
  AnalysisJob,
  CompleteAnalysisJobUpdate,
} from "@/core/types/analysis-job";
import { RepositoryError } from "@/core/db/repository-error";
import {
  extractSettingsJobResultSummarySchema,
  parseExtractSettingsJobInput,
} from "@/core/types/analysis-job";
import type {
  CodexSuggestion,
  CodexCategory,
  ExtractSettingsNewEntrySuggestionPayload,
  ExtractSettingsUpdateEntrySuggestionPayload,
} from "@/core/types/codex";

type ServerSupabaseClient = Awaited<
  ReturnType<typeof import("@/core/db/supabase/server").createServerSupabaseClient>
>;

interface ExtractSettingsEpisodeSnapshot {
  id: string;
  workId: string;
  episodeNumber: number;
  contentText: string;
}

interface ExtractSettingsSuggestionDraft {
  suggestionType: "new_entry" | "update_entry";
  category: CodexCategory;
  targetEntryId: string | null;
  payload:
    | ExtractSettingsNewEntrySuggestionPayload
    | ExtractSettingsUpdateEntrySuggestionPayload;
  reasoning: string;
}

interface ExtractSettingsSuggestionResult {
  suggestions: ExtractSettingsSuggestionDraft[];
  skippedCount: number;
  model: string | null;
  tokenUsage:
    | import("@/core/types/analysis-job").AnalysisJobTokenUsage
    | null;
}

function createInvalidInputFailure() {
  return {
    success: false as const,
    failure: {
      code: "ANALYSIS_JOB_INPUT_INVALID",
      message: "extract_settings 작업 입력이 올바르지 않습니다.",
      category: "permanent" as const,
      retryable: false,
      details: {
        type: "extract_settings",
      },
    },
  };
}

function createRepositoryFailure(error: RepositoryError) {
  const isParseFailure = error.code.endsWith("_PARSE_FAILED");
  const isContractFailure =
    error.dbCode === "22023" ||
    error.dbCode === "P0001" ||
    error.details?.hint === "extract_settings_suggestions_invalid_payload" ||
    error.details?.hint === "analysis_job_not_found_or_invalid" ||
    error.details?.hint === "episode_not_found";
  const category: "permanent" | "transient" =
    isParseFailure || isContractFailure ? "permanent" : "transient";

  return {
    success: false as const,
    failure: {
      code: error.code,
      message: error.message,
      category,
      retryable: !(isParseFailure || isContractFailure),
      details: {
        repositoryCode: error.code,
        ...(error.dbCode ? { dbCode: error.dbCode } : {}),
        ...(typeof error.details?.hint === "string"
          ? { hint: error.details.hint }
          : {}),
      },
    },
  };
}

/**
 * Executes the retrieval-first `extract_settings` worker pipeline for one job.
 */
export async function runExtractSettingsJob(
  job: AnalysisJob,
  context: {
    supabaseClient: ServerSupabaseClient;
    readEpisode: (
      supabaseClient: ServerSupabaseClient,
      input: { workId: string; episodeId: string },
    ) => Promise<ExtractSettingsEpisodeSnapshot | null>;
    extractSuggestions: (input: {
      jobId: string;
      workId: string;
      episodeId: string;
      episodeNumber: number;
      contentText: string;
    }) => Promise<ExtractSettingsSuggestionResult>;
    suggestionsRepository: {
      replacePendingExtractSettingsSuggestionsForEpisode: (
        supabaseClient: ServerSupabaseClient,
        input: {
          workId: string;
          jobId: string;
          episodeId: string;
          suggestions: Array<{
            suggestionType: "new_entry" | "update_entry";
            category: CodexCategory;
            targetEntryId: string | null;
            suggestedData: Record<string, unknown>;
            reasoning: string | null;
          }>;
        },
      ) => Promise<CodexSuggestion[]>;
    };
  },
): Promise<
  | { success: true; completion: CompleteAnalysisJobUpdate }
  | {
      success: false;
      failure: {
        code: string;
        message: string;
        category: "transient" | "permanent";
        retryable: boolean;
        details?: Record<string, unknown>;
      };
    }
> {
  try {
    const parsedInput = parseExtractSettingsJobInput(job);
    if (!parsedInput.success) {
      return createInvalidInputFailure();
    }

    const startedAt = Date.now();
    const episode = await context.readEpisode(context.supabaseClient, {
      workId: parsedInput.data.workId,
      episodeId: parsedInput.data.episodeId,
    });

    if (!episode) {
      return {
        success: false,
        failure: {
          code: "ANALYSIS_JOB_EPISODE_NOT_FOUND",
          message: "분석할 회차를 찾을 수 없습니다.",
          category: "permanent",
          retryable: false,
        },
      };
    }

    if (episode.contentText.trim().length === 0) {
      await context.suggestionsRepository.replacePendingExtractSettingsSuggestionsForEpisode(
        context.supabaseClient,
        {
          workId: parsedInput.data.workId,
          jobId: job.id,
          episodeId: parsedInput.data.episodeId,
          suggestions: [],
        },
      );

      const resultSummary = extractSettingsJobResultSummarySchema.parse({
        suggestionCount: 0,
        newEntryCount: 0,
        updateEntryCount: 0,
        skippedCount: 0,
        durationMs: Date.now() - startedAt,
      });

      return {
        success: true,
        completion: {
          resultSummary,
        },
      };
    }

    const extractionResult = await context.extractSuggestions({
      jobId: job.id,
      workId: parsedInput.data.workId,
      episodeId: parsedInput.data.episodeId,
      episodeNumber: episode.episodeNumber,
      contentText: episode.contentText,
    });

    const persistedSuggestions =
      await context.suggestionsRepository.replacePendingExtractSettingsSuggestionsForEpisode(
      context.supabaseClient,
      {
        workId: parsedInput.data.workId,
        jobId: job.id,
        episodeId: parsedInput.data.episodeId,
        suggestions: extractionResult.suggestions.map((suggestion) => ({
          suggestionType: suggestion.suggestionType,
          category: suggestion.category,
          targetEntryId: suggestion.targetEntryId,
          suggestedData: suggestion.payload,
          reasoning: suggestion.reasoning,
        })),
      },
    );

    const resultSummary = extractSettingsJobResultSummarySchema.parse({
      suggestionCount: persistedSuggestions.length,
      newEntryCount: persistedSuggestions.filter(
        (suggestion) => suggestion.suggestionType === "new_entry",
      ).length,
      updateEntryCount: persistedSuggestions.filter(
        (suggestion) => suggestion.suggestionType === "update_entry",
      ).length,
      skippedCount: extractionResult.skippedCount,
      durationMs: Date.now() - startedAt,
    });

    return {
      success: true,
      completion: {
        resultSummary,
        ...(extractionResult.model ? { model: extractionResult.model } : {}),
        ...(extractionResult.tokenUsage
          ? { tokenUsage: extractionResult.tokenUsage }
          : {}),
      },
    };
  } catch (error: unknown) {
    if (error instanceof RepositoryError) {
      return createRepositoryFailure(error);
    }

    throw error;
  }
}

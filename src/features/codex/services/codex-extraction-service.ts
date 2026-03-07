import {
  ANALYSIS_JOB_TIMEOUT_SECONDS,
} from "@/core/types/analysis-job";
import {
  isExtractSettingsLlmResponseInvalidError,
  type ExtractSettingsLlmCandidateOption,
} from "@/core/ai/extract-settings-client";
import type {
  CodexEntry,
  CodexSearchResult,
  ExtractSettingsNewEntrySuggestionPayload,
  ExtractSettingsUpdateEntrySuggestionPayload,
} from "@/core/types/codex";
import type {
  ExtractSettingsLookupPort,
  ExtractSettingsLlmAssistPort,
  ExtractSettingsSuggestionDraft,
  ExtractSettingsSuggestionResult,
} from "./codex-extraction-types";
import {
  buildExtractSettingsAssistSystemPrompt,
  buildExtractSettingsAssistUserPrompt,
  createExtractSettingsPromptCacheKey,
} from "./codex-extraction-prompt";
import {
  extractSettingsCandidates,
  normalizeExtractSettingsCandidateName,
  splitEpisodeIntoParagraphs,
} from "./codex-extraction-rules";

const HYBRID_MATCH_UPDATE_THRESHOLD = 0.9;
const EXTRACT_SETTINGS_JOB_TIME_BUDGET_MS =
  ANALYSIS_JOB_TIMEOUT_SECONDS * 1000 - 5_000;

function mergeOptionalTokenCount(
  currentValue: number | undefined,
  nextValue: number | undefined,
) {
  if (currentValue === undefined && nextValue === undefined) {
    return undefined;
  }

  return (currentValue ?? 0) + (nextValue ?? 0);
}

function mergeTokenUsage(
  currentUsage: ExtractSettingsSuggestionResult["tokenUsage"],
  nextUsage: ExtractSettingsSuggestionResult["tokenUsage"],
) {
  if (!currentUsage) {
    return nextUsage;
  }

  if (!nextUsage) {
    return currentUsage;
  }

  return {
    promptTokens: mergeOptionalTokenCount(
      currentUsage.promptTokens,
      nextUsage.promptTokens,
    ),
    completionTokens: mergeOptionalTokenCount(
      currentUsage.completionTokens,
      nextUsage.completionTokens,
    ),
    cachedTokens: mergeOptionalTokenCount(
      currentUsage.cachedTokens,
      nextUsage.cachedTokens,
    ),
    totalTokens: mergeOptionalTokenCount(
      currentUsage.totalTokens,
      nextUsage.totalTokens,
    ),
  };
}

function toLlmCandidateOptions(
  narrowedMatches: Array<CodexEntry | CodexSearchResult>,
): ExtractSettingsLlmCandidateOption[] {
  return narrowedMatches.slice(0, 5).map((match) => ({
    id: match.id,
    category: match.category,
    name: match.name,
    description: match.description,
    relevanceScore: "relevanceScore" in match ? match.relevanceScore : 1,
  }));
}

function toUpdatePayload(
  matchedEntry: CodexEntry | CodexSearchResult,
  episodeNumber: number,
  sourceParagraphs: ExtractSettingsUpdateEntrySuggestionPayload["sourceParagraphs"],
): ExtractSettingsUpdateEntrySuggestionPayload | null {
  const payload: ExtractSettingsUpdateEntrySuggestionPayload = {
    sourceParagraphs,
  };

  if (matchedEntry.firstEpisode === null || matchedEntry.firstEpisode > episodeNumber) {
    payload.firstEpisode = episodeNumber;
  }

  if (matchedEntry.lastEpisode === null || matchedEntry.lastEpisode < episodeNumber) {
    payload.lastEpisode = episodeNumber;
  }

  const hasEpisodeChange =
    payload.firstEpisode !== undefined || payload.lastEpisode !== undefined;
  const parsedPayload = hasEpisodeChange ? payload : null;

  return parsedPayload;
}

function createNewEntryPayload(input: {
  name: string;
  episodeNumber: number;
  sourceParagraphs: ExtractSettingsNewEntrySuggestionPayload["sourceParagraphs"];
}): ExtractSettingsNewEntrySuggestionPayload {
  return {
    name: input.name,
    description: input.sourceParagraphs[0]?.excerpt,
    firstEpisode: input.episodeNumber,
    lastEpisode: input.episodeNumber,
    sourceParagraphs: input.sourceParagraphs,
  };
}

/**
 * Generates retrieval-first codex suggestion drafts for one episode.
 */
export async function extractSettingsSuggestionsFromEpisode(
  input: {
    jobId: string;
    workId: string;
    episodeId: string;
    episodeNumber: number;
    contentText: string;
  },
  context: {
    lookupCandidate: ExtractSettingsLookupPort;
    assistCandidate?: ExtractSettingsLlmAssistPort;
    getCurrentTimeMs?: () => number;
  },
): Promise<ExtractSettingsSuggestionResult> {
  const paragraphs = splitEpisodeIntoParagraphs(input.contentText);
  const candidates = extractSettingsCandidates(paragraphs);
  const getCurrentTimeMs = context.getCurrentTimeMs ?? Date.now;
  const startedAtMs = getCurrentTimeMs();

  const suggestions: ExtractSettingsSuggestionDraft[] = [];
  let skippedCount = 0;
  let model: string | null = null;
  let tokenUsage: ExtractSettingsSuggestionResult["tokenUsage"] = null;

  for (const [candidateIndex, candidate] of candidates.entries()) {
    // Leave a small buffer for persistence and worker completion after extraction.
    if (getCurrentTimeMs() - startedAtMs >= EXTRACT_SETTINGS_JOB_TIME_BUDGET_MS) {
      skippedCount += candidates.length - candidateIndex;
      break;
    }

    const lookupResult = await context.lookupCandidate({
      workId: input.workId,
      candidateName: candidate.name,
      inferredCategory: candidate.inferredCategory,
    });

    const exactMatches = lookupResult.exactMatches.filter(
      (entry) =>
        normalizeExtractSettingsCandidateName(entry.name) ===
        candidate.normalizedName,
    );

    if (exactMatches.length === 1) {
      const exactMatch = exactMatches[0]!;
      const payload = toUpdatePayload(
        exactMatch,
        input.episodeNumber,
        candidate.sourceParagraphs,
      );

      if (!payload) {
        skippedCount += 1;
        continue;
      }

      suggestions.push({
        suggestionType: "update_entry",
        category: exactMatch.category,
        targetEntryId: exactMatch.id,
        payload,
        reasoning: `기존 설정 "${exactMatch.name}"와 정확히 일치하는 언급을 회차 ${input.episodeNumber}에서 다시 확인했습니다.`,
      });
      continue;
    }

    const narrowedMatches =
      exactMatches.length > 1 ? exactMatches : lookupResult.hybridMatches;
    const narrowedCandidates = toLlmCandidateOptions(narrowedMatches);
    if (context.assistCandidate && narrowedCandidates.length > 0) {
      if (getCurrentTimeMs() - startedAtMs >= EXTRACT_SETTINGS_JOB_TIME_BUDGET_MS) {
        skippedCount += candidates.length - candidateIndex;
        break;
      }

      try {
        const llmResult = await context.assistCandidate({
          jobId: input.jobId,
          systemPrompt: buildExtractSettingsAssistSystemPrompt(),
          userPrompt: buildExtractSettingsAssistUserPrompt({
            episodeNumber: input.episodeNumber,
            candidate,
            narrowedCandidates,
          }),
          promptCacheKey: createExtractSettingsPromptCacheKey({
            workId: input.workId,
            candidate,
            narrowedCandidates,
          }),
          narrowedCandidates,
        });

        model = llmResult.model;
        tokenUsage = mergeTokenUsage(tokenUsage, llmResult.tokenUsage);

        if (llmResult.decision === "skip") {
          skippedCount += 1;
          continue;
        }

        if (llmResult.decision === "new_entry") {
          suggestions.push({
            suggestionType: "new_entry",
            category: candidate.inferredCategory,
            targetEntryId: null,
            payload: createNewEntryPayload({
              name: llmResult.normalizedName ?? candidate.name,
              episodeNumber: input.episodeNumber,
              sourceParagraphs: candidate.sourceParagraphs,
            }),
            reasoning: llmResult.reasoning,
          });
          continue;
        }

        const matchedCandidate = narrowedMatches.find(
          (entry) => entry.id === llmResult.matchedEntryId,
        );

        if (!matchedCandidate) {
          skippedCount += 1;
          continue;
        }

        const payload = toUpdatePayload(
          matchedCandidate,
          input.episodeNumber,
          candidate.sourceParagraphs,
        );

        if (!payload) {
          skippedCount += 1;
          continue;
        }

        suggestions.push({
          suggestionType: "update_entry",
          category: matchedCandidate.category,
          targetEntryId: matchedCandidate.id,
          payload,
          reasoning: llmResult.reasoning,
        });
        continue;
      } catch (error: unknown) {
        if (isExtractSettingsLlmResponseInvalidError(error)) {
          skippedCount += 1;
          continue;
        }

        throw error;
      }
    }

    if (exactMatches.length > 1) {
      skippedCount += 1;
      continue;
    }

    const hybridMatch = lookupResult.hybridMatches[0];
    if (hybridMatch && hybridMatch.relevanceScore >= HYBRID_MATCH_UPDATE_THRESHOLD) {
      const payload = toUpdatePayload(
        hybridMatch,
        input.episodeNumber,
        candidate.sourceParagraphs,
      );

      if (!payload) {
        skippedCount += 1;
        continue;
      }

      suggestions.push({
        suggestionType: "update_entry",
        category: hybridMatch.category,
        targetEntryId: hybridMatch.id,
        payload,
        reasoning: `기존 설정 "${hybridMatch.name}"와 높은 유사도(${hybridMatch.relevanceScore.toFixed(2)})로 연결된 언급입니다.`,
      });
      continue;
    }

    suggestions.push({
      suggestionType: "new_entry",
      category: candidate.inferredCategory,
      targetEntryId: null,
      payload: createNewEntryPayload({
        name: candidate.name,
        episodeNumber: input.episodeNumber,
        sourceParagraphs: candidate.sourceParagraphs,
      }),
      reasoning: `기존 코덱스에서 일치하는 항목을 찾지 못해 새 설정 후보로 분류했습니다.`,
    });
  }

  return {
    suggestions,
    skippedCount,
    model,
    tokenUsage,
  };
}

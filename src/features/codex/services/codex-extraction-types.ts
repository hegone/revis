import type {
  ExtractSettingsLlmAssistPort,
} from "@/core/ai/extract-settings-client";
import type { AnalysisJobTokenUsage } from "@/core/types/analysis-job";
import type {
  CodexCategory,
  CodexEntry,
  CodexSearchResult,
  ExtractSettingsNewEntrySuggestionPayload,
  ExtractSettingsSuggestionSourceParagraph,
  ExtractSettingsUpdateEntrySuggestionPayload,
} from "@/core/types/codex";

export interface ExtractSettingsParagraph {
  paragraphIndex: number;
  text: string;
}

export interface ExtractSettingsCandidate {
  name: string;
  normalizedName: string;
  inferredCategory: CodexCategory;
  sourceParagraphs: ExtractSettingsSuggestionSourceParagraph[];
}

export interface ExtractSettingsLookupResult {
  exactMatches: CodexEntry[];
  hybridMatches: CodexSearchResult[];
}

export type ExtractSettingsLookupPort = (input: {
  workId: string;
  candidateName: string;
  inferredCategory: CodexCategory;
}) => Promise<ExtractSettingsLookupResult>;

export type { ExtractSettingsLlmAssistPort };

export interface ExtractSettingsNewEntrySuggestionDraft {
  suggestionType: "new_entry";
  category: CodexCategory;
  targetEntryId: null;
  payload: ExtractSettingsNewEntrySuggestionPayload;
  reasoning: string;
}

export interface ExtractSettingsUpdateEntrySuggestionDraft {
  suggestionType: "update_entry";
  category: CodexCategory;
  targetEntryId: string;
  payload: ExtractSettingsUpdateEntrySuggestionPayload;
  reasoning: string;
}

export type ExtractSettingsSuggestionDraft =
  | ExtractSettingsNewEntrySuggestionDraft
  | ExtractSettingsUpdateEntrySuggestionDraft;

export interface ExtractSettingsSuggestionResult {
  suggestions: ExtractSettingsSuggestionDraft[];
  skippedCount: number;
  model: string | null;
  tokenUsage: AnalysisJobTokenUsage | null;
}

import { createHash } from "node:crypto";
import type {
  ExtractSettingsLlmCandidateOption,
} from "@/core/ai/extract-settings-client";
import type { ExtractSettingsCandidate } from "./codex-extraction-types";

/**
 * Shared system prompt for narrowed extract-settings classification.
 */
export function buildExtractSettingsAssistSystemPrompt() {
  return [
    "당신은 한국어 웹소설 코덱스 설정 추출 보조 판정기다.",
    "목표는 추출 후보가 기존 코덱스 항목과 같은 설정인지, 새 설정인지, 아니면 증거가 약해 건너뛰어야 하는지 판단하는 것이다.",
    "반드시 제공된 후보 문단과 narrowed existing candidates만 근거로 사용한다.",
    "제공되지 않은 작품 전체 정보나 상식을 추가 추론하지 않는다.",
    "기존 항목과 동일하다고 확신할 때만 update_entry를 선택한다.",
    "증거가 부족하거나 언급이 너무 약하면 skip을 선택한다.",
    "새 설정으로 판단하면 normalizedName에는 저장용 표제어를 짧고 명확하게 적는다.",
    "reasoning은 1문장으로 간결하게 작성한다.",
  ].join(" ");
}

/**
 * Creates the user prompt with only the narrowed evidence needed for one classification.
 */
export function buildExtractSettingsAssistUserPrompt(input: {
  episodeNumber: number;
  candidate: ExtractSettingsCandidate;
  narrowedCandidates: ExtractSettingsLlmCandidateOption[];
}) {
  return [
    "다음 추출 후보를 판정해줘.",
    "",
    "후보:",
    JSON.stringify(
      {
        name: input.candidate.name,
        inferredCategory: input.candidate.inferredCategory,
        episodeNumber: input.episodeNumber,
        sourceParagraphs: input.candidate.sourceParagraphs,
      },
      null,
      2,
    ),
    "",
    "기존 narrowed candidates:",
    JSON.stringify(
      input.narrowedCandidates.map((candidate) => ({
        id: candidate.id,
        category: candidate.category,
        name: candidate.name,
        description: candidate.description,
        relevanceScore: candidate.relevanceScore,
      })),
      null,
      2,
    ),
    "",
    "출력 규칙:",
    '- decision은 "update_entry" | "new_entry" | "skip" 중 하나',
    "- update_entry면 matchedEntryId는 기존 candidate id 중 하나",
    "- new_entry 또는 skip이면 matchedEntryId는 null",
    "- new_entry면 normalizedName은 비어 있지 않은 표제어",
    "- update_entry나 skip이면 normalizedName은 null 가능",
  ].join("\n");
}

/**
 * Builds a deterministic cache key so the stable prompt prefix can benefit from prompt caching.
 */
export function createExtractSettingsPromptCacheKey(input: {
  workId: string;
  candidate: ExtractSettingsCandidate;
  narrowedCandidates: ExtractSettingsLlmCandidateOption[];
}) {
  const digest = createHash("sha256")
    .update(
      JSON.stringify({
        version: 1,
        workId: input.workId,
        candidateName: input.candidate.normalizedName,
        category: input.candidate.inferredCategory,
        candidateIds: input.narrowedCandidates.map((candidate) => candidate.id),
      }),
    )
    .digest("hex")
    .slice(0, 24);

  return `extract-settings:${digest}`;
}

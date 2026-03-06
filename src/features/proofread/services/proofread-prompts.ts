import { MAX_PROOFREAD_CONTENT_TEXT_LENGTH } from "@/features/proofread/types";

export const PROOFREAD_RESULT_JSON_SCHEMA = {
  name: "proofread_result",
  strict: true,
  schema: {
    type: "object",
    additionalProperties: false,
    properties: {
      corrections: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          properties: {
            id: { type: "string" },
            type: {
              type: "string",
              enum: ["spelling", "spacing", "homophone", "redundant", "style"],
            },
            severity: {
              type: "string",
              enum: ["error", "suggestion", "style"],
            },
            location: {
              type: "object",
              additionalProperties: false,
              properties: {
                paragraphIndex: { type: "integer", minimum: 0 },
                startOffset: { type: "integer", minimum: 0 },
                endOffset: { type: "integer", minimum: 0 },
              },
              required: ["paragraphIndex", "startOffset", "endOffset"],
            },
            original: { type: "string" },
            suggestion: { type: "string" },
            reason: { type: "string" },
            canAutoFix: { type: "boolean" },
          },
          required: [
            "id",
            "type",
            "severity",
            "location",
            "original",
            "suggestion",
            "reason",
            "canAutoFix",
          ],
        },
      },
      skipped: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          properties: {
            text: { type: "string" },
            reason: {
              type: "string",
              enum: [
                "intentional_exclamation",
                "onomatopoeia",
                "mimetic_word",
                "ellipsis_fragment",
                "intentional_short_sentence",
                "dialogue_style",
                "sound_effect",
              ],
            },
            paragraphIndex: { type: "integer", minimum: 0 },
          },
          required: ["text", "reason", "paragraphIndex"],
        },
      },
      stats: {
        type: "object",
        additionalProperties: false,
        properties: {
          totalErrors: { type: "integer", minimum: 0 },
          totalSuggestions: { type: "integer", minimum: 0 },
          totalSkipped: { type: "integer", minimum: 0 },
        },
        required: ["totalErrors", "totalSuggestions", "totalSkipped"],
      },
    },
    required: ["corrections", "skipped", "stats"],
  },
} as const;

export function buildProofreadSystemPrompt(): string {
  return [
    "당신은 한국어 웹소설 교정 전문가입니다.",
    "반드시 JSON만 출력하세요.",
    "교정 대상은 맞춤법, 띄어쓰기, 동음이의어, 중복 표현입니다.",
    "문단별 좌표는 paragraphIndex, startOffset, endOffset으로 반환하세요.",
    "입력 문단에 segmentStartOffset이 표시되면, startOffset과 endOffset은 세그먼트 내부가 아니라 원래 문단 전체 기준 절대 오프셋으로 반환하세요.",
    "각 correction.original은 반드시 해당 paragraph의 startOffset:endOffset 부분 문자열과 정확히 일치해야 합니다.",
    "웹소설 문체 예외는 자동 수정하지 말고 skipped에 기록하세요.",
    "예외 규칙:",
    "- 감탄사/의성어/의태어 반복은 skipped 처리",
    "- 말줄임표로 끝나는 파편 문장은 skipped 처리",
    "- 효과음 표현은 skipped 처리",
    "- 따옴표 내부의 의도적 비문은 correction이 필요해도 severity를 style로 낮추기",
    "- 10자 이하 짧은 문장이 연속되는 경우 의도적 호흡일 수 있으니 skipped 우선 검토",
    `입력은 최대 ${MAX_PROOFREAD_CONTENT_TEXT_LENGTH.toLocaleString()}자입니다.`,
  ].join("\n");
}

export function buildProofreadUserPrompt(input: {
  workId: string;
  episodeId: string;
  paragraphs: Array<{ paragraphIndex: number; startOffset: number; text: string }>;
}): string {
  const paragraphPayload = input.paragraphs
    .map(
      (paragraph) =>
        `[${paragraph.paragraphIndex} | segmentStartOffset=${paragraph.startOffset}] ${paragraph.text}`,
    )
    .join("\n");

  return [
    "다음 회차를 교정하세요.",
    `work_id=${input.workId}`,
    `episode_id=${input.episodeId}`,
    "각 correction.location은 해당 문단 문자열 기준 오프셋이어야 합니다.",
    "좌표가 애매하면 correction을 만들지 말고 skipped 또는 빈 배열을 선택하세요.",
    "교정이 불필요한 경우 corrections는 빈 배열이어야 합니다.",
    "문단 목록:",
    paragraphPayload,
  ].join("\n");
}

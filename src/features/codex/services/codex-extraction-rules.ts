import type {
  CodexCategory,
  ExtractSettingsSuggestionSourceParagraph,
} from "@/core/types/codex";
import type {
  ExtractSettingsCandidate,
  ExtractSettingsParagraph,
} from "./codex-extraction-types";

const ENTITY_PARTICLE_PATTERN =
  /([가-힣A-Za-z][가-힣A-Za-z0-9]{1,19})(은|는|이|가|을|를|와|과|도|의|에|에서|으로|로|에게|한테|께)/g;

const ENTITY_STOPWORDS = new Set([
  "그리고",
  "그러나",
  "하지만",
  "정말",
  "이번",
  "그녀",
  "그들",
  "우리",
  "너희",
  "마치",
  "바로",
  "성문",
  "문장",
  "평이한",
]);

const CATEGORY_HINTS: Array<{ category: CodexCategory; hints: string[] }> = [
  {
    category: "skill",
    hints: ["스킬", "기술", "마법", "오의", "능력", "주문", "비급"],
  },
  {
    category: "place",
    hints: ["왕국", "제국", "도시", "마을", "궁전", "성채", "탑", "던전", "숲"],
  },
  {
    category: "organization",
    hints: ["길드", "기사단", "가문", "협회", "교단", "연합"],
  },
  {
    category: "item",
    hints: ["무기", "반지", "갑옷", "포션", "아티팩트", "보검", "유물"],
  },
];

const SHORT_HANGUL_CATEGORY_HINTS = new Set(
  CATEGORY_HINTS.flatMap(({ hints }) =>
    hints
      .map((hint) => normalizeCandidateName(hint))
      .filter((hint) => /^[가-힣]{2}$/u.test(hint)),
  ),
);

const SHORT_HANGUL_COMMON_NOUNS = new Set(["기사", "자신"]);

function normalizeCandidateName(name: string) {
  return name.replace(/[^\p{L}\p{N}]+/gu, "").toLowerCase();
}

function isPlausibleEntityToken(token: string) {
  if (token.length < 2) {
    return false;
  }

  const normalized = normalizeCandidateName(token);
  if (normalized.length === 0) {
    return false;
  }

  if (/^\d+$/u.test(normalized)) {
    return false;
  }

  if (/^[가-힣]+$/u.test(normalized)) {
    if (normalized.length < 2) {
      return false;
    }

    if (
      normalized.length === 2 &&
      (SHORT_HANGUL_CATEGORY_HINTS.has(normalized) ||
        SHORT_HANGUL_COMMON_NOUNS.has(normalized))
    ) {
      return false;
    }
  }

  return !ENTITY_STOPWORDS.has(token);
}

function inferCategoryFromContext(name: string, contextText: string): CodexCategory {
  for (const { category, hints } of CATEGORY_HINTS) {
    if (
      hints.some(
        (hint) =>
          contextText.includes(`${name}${hint}`) ||
          contextText.includes(`${hint} ${name}`) ||
          contextText.includes(hint),
      )
    ) {
      return category;
    }
  }

  if (name.endsWith("성") || name.endsWith("궁") || name.endsWith("탑")) {
    return "place";
  }

  if (name.endsWith("길드") || name.endsWith("기사단")) {
    return "organization";
  }

  return "character";
}

/**
 * Splits episode text into stable non-empty paragraphs.
 */
export function splitEpisodeIntoParagraphs(contentText: string): ExtractSettingsParagraph[] {
  return contentText
    .split(/\r?\n/u)
    .map((paragraph, paragraphIndex) => ({
      paragraphIndex,
      text: paragraph.trim(),
    }))
    .filter((paragraph) => paragraph.text.length > 0);
}

/**
 * Extracts heuristic entity candidates from paragraphs and merges duplicate mentions.
 */
export function extractSettingsCandidates(
  paragraphs: ExtractSettingsParagraph[],
): ExtractSettingsCandidate[] {
  const candidatesByName = new Map<
    string,
    {
      name: string;
      inferredCategory: CodexCategory;
      sourceParagraphs: ExtractSettingsSuggestionSourceParagraph[];
    }
  >();

  for (const paragraph of paragraphs) {
    const seenInParagraph = new Set<string>();

    for (const match of paragraph.text.matchAll(ENTITY_PARTICLE_PATTERN)) {
      const candidateName = match[1]?.trim();
      if (!candidateName || !isPlausibleEntityToken(candidateName)) {
        continue;
      }

      const normalizedName = normalizeCandidateName(candidateName);
      if (normalizedName.length === 0 || seenInParagraph.has(normalizedName)) {
        continue;
      }

      seenInParagraph.add(normalizedName);

      const existing = candidatesByName.get(normalizedName);
      const sourceParagraph = {
        paragraphIndex: paragraph.paragraphIndex,
        excerpt: paragraph.text.slice(0, 500),
      };

      if (existing) {
        if (existing.sourceParagraphs.length < 10) {
          existing.sourceParagraphs.push(sourceParagraph);
        }
        continue;
      }

      const matchIndex = match.index ?? 0;
      const contextStart = Math.max(0, matchIndex - 18);
      const contextEnd = Math.min(
        paragraph.text.length,
        matchIndex + candidateName.length + 18,
      );
      const contextWindow = paragraph.text.slice(contextStart, contextEnd);

      candidatesByName.set(normalizedName, {
        name: candidateName,
        inferredCategory: inferCategoryFromContext(candidateName, contextWindow),
        sourceParagraphs: [sourceParagraph],
      });
    }
  }

  return Array.from(candidatesByName.entries()).map(([normalizedName, candidate]) => ({
    name: candidate.name,
    normalizedName,
    inferredCategory: candidate.inferredCategory,
    sourceParagraphs: candidate.sourceParagraphs,
  }));
}

export function normalizeExtractSettingsCandidateName(name: string) {
  return normalizeCandidateName(name);
}

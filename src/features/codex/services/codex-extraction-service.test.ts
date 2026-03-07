import { describe, expect, it, vi } from "vitest";
import { ExtractSettingsLlmResponseInvalidError } from "@/core/ai/extract-settings-client";
import type { CodexEntry, CodexSearchResult } from "@/core/types/codex";
import { extractSettingsSuggestionsFromEpisode } from "./codex-extraction-service";

const WORK_ID = "ecafba6f-f6a4-412c-a507-9de05804d6dc";
const EPISODE_ID = "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef";

function createCodexEntry(overrides: Partial<CodexEntry>): CodexEntry {
  return {
    id: "8d7d7c52-ae97-4c73-9d3a-7759ed600b31",
    workId: WORK_ID,
    category: "character",
    name: "김도현",
    description: "주인공",
    attributes: {},
    speechSamples: [],
    status: "confirmed",
    firstEpisode: 1,
    lastEpisode: 10,
    createdAt: "2026-03-07T00:00:00.000Z",
    updatedAt: "2026-03-07T00:00:00.000Z",
    ...overrides,
  };
}

function createCodexSearchResult(
  overrides: Partial<CodexSearchResult>,
): CodexSearchResult {
  return {
    ...createCodexEntry({}),
    relevanceScore: 0.91,
    matchSource: "both",
    ...overrides,
  };
}

describe("extractSettingsSuggestionsFromEpisode", () => {
  it("dedupes repeated candidates and classifies exact matches as update suggestions", async () => {
    const assistCandidate = vi.fn();
    const lookupCandidate = vi.fn(async ({ candidateName }: { candidateName: string }) => {
      if (candidateName === "김도현") {
        return {
          exactMatches: [
            createCodexEntry({
              id: "11111111-1111-4111-8111-111111111111",
              name: "김도현",
              lastEpisode: 10,
            }),
          ],
          hybridMatches: [],
        };
      }

      if (candidateName === "그림자보행") {
        return {
          exactMatches: [],
          hybridMatches: [],
        };
      }

      return {
        exactMatches: [],
        hybridMatches: [],
      };
    });

    const result = await extractSettingsSuggestionsFromEpisode(
      {
        jobId: "0f92a7cf-665d-4b36-b737-6df4c7199b6e",
        workId: WORK_ID,
        episodeId: EPISODE_ID,
        episodeNumber: 12,
        contentText: [
          "김도현은 검을 뽑았다.",
          "",
          "김도현은 새 스킬 그림자보행을 펼쳤다.",
        ].join("\n"),
      },
      { lookupCandidate, assistCandidate },
    );

    expect(lookupCandidate).toHaveBeenCalledTimes(2);
    expect(assistCandidate).not.toHaveBeenCalled();
    expect(result.suggestions).toHaveLength(2);
    expect(result.suggestions[0]).toMatchObject({
      suggestionType: "update_entry",
      category: "character",
      targetEntryId: "11111111-1111-4111-8111-111111111111",
      payload: {
        lastEpisode: 12,
        sourceParagraphs: [
          { paragraphIndex: 0, excerpt: "김도현은 검을 뽑았다." },
          { paragraphIndex: 2, excerpt: "김도현은 새 스킬 그림자보행을 펼쳤다." },
        ],
      },
    });
    expect(result.suggestions[1]).toMatchObject({
      suggestionType: "new_entry",
      category: "skill",
      targetEntryId: null,
      payload: {
        name: "그림자보행",
        firstEpisode: 12,
        lastEpisode: 12,
      },
    });
    expect(result.skippedCount).toBe(0);
    expect(result.tokenUsage).toBeNull();
    expect(result.model).toBeNull();
  });

  it("promotes strong hybrid matches to update suggestions", async () => {
    const lookupCandidate = vi.fn(async () => ({
      exactMatches: [],
      hybridMatches: [
        createCodexSearchResult({
          id: "22222222-2222-4222-8222-222222222222",
          name: "흑요성",
          category: "place",
          lastEpisode: 4,
          relevanceScore: 0.95,
        }),
      ],
    }));

    const result = await extractSettingsSuggestionsFromEpisode(
      {
        jobId: "0f92a7cf-665d-4b36-b737-6df4c7199b6e",
        workId: WORK_ID,
        episodeId: EPISODE_ID,
        episodeNumber: 8,
        contentText: "흑요성은 무너진 성채였다.",
      },
      { lookupCandidate },
    );

    expect(result.suggestions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          suggestionType: "update_entry",
          category: "place",
          targetEntryId: "22222222-2222-4222-8222-222222222222",
        }),
      ]),
    );
  });

  it("uses llm assist to choose among narrowed hybrid matches", async () => {
    const assistCandidate = vi.fn().mockResolvedValue({
      decision: "update_entry",
      matchedEntryId: "33333333-3333-4333-8333-333333333333",
      normalizedName: null,
      reasoning: "후보 중 두 번째 장소와 더 가깝습니다.",
      model: "gpt-5-nano",
      tokenUsage: {
        promptTokens: 140,
        completionTokens: 18,
        cachedTokens: 40,
        totalTokens: 158,
      },
    });

    const result = await extractSettingsSuggestionsFromEpisode(
      {
        jobId: "0f92a7cf-665d-4b36-b737-6df4c7199b6e",
        workId: WORK_ID,
        episodeId: EPISODE_ID,
        episodeNumber: 9,
        contentText: "흑요성은 오래된 성채였다.",
      },
      {
        lookupCandidate: vi.fn(async () => ({
          exactMatches: [],
          hybridMatches: [
            createCodexSearchResult({
              id: "22222222-2222-4222-8222-222222222222",
              name: "흑요성",
              category: "place",
              relevanceScore: 0.61,
            }),
            createCodexSearchResult({
              id: "33333333-3333-4333-8333-333333333333",
              name: "검은 첨탑",
              category: "place",
              lastEpisode: 4,
              relevanceScore: 0.58,
            }),
          ],
        })),
        assistCandidate,
      },
    );

    expect(assistCandidate).toHaveBeenCalledTimes(1);
    expect(result.suggestions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          suggestionType: "update_entry",
          category: "place",
          targetEntryId: "33333333-3333-4333-8333-333333333333",
        }),
      ]),
    );
    expect(result.model).toBe("gpt-5-nano");
    expect(result.tokenUsage).toEqual({
      promptTokens: 140,
      completionTokens: 18,
      cachedTokens: 40,
      totalTokens: 158,
    });
  });

  it("preserves unknown token usage fields when merging multiple llm assist results", async () => {
    const assistCandidate = vi
      .fn()
      .mockResolvedValueOnce({
        decision: "update_entry",
        matchedEntryId: "22222222-2222-4222-8222-222222222222",
        normalizedName: null,
        reasoning: "첫 번째 후보와 정확히 대응합니다.",
        model: "gpt-5-nano",
        tokenUsage: {
          promptTokens: 100,
          completionTokens: 10,
        },
      })
      .mockResolvedValueOnce({
        decision: "update_entry",
        matchedEntryId: "33333333-3333-4333-8333-333333333333",
        normalizedName: null,
        reasoning: "두 번째 후보와 정확히 대응합니다.",
        model: "gpt-5-nano",
        tokenUsage: {
          promptTokens: 90,
          completionTokens: 12,
        },
      });

    const lookupCandidate = vi
      .fn()
      .mockResolvedValueOnce({
        exactMatches: [],
        hybridMatches: [
          createCodexSearchResult({
            id: "22222222-2222-4222-8222-222222222222",
            name: "흑요성",
            category: "place",
            relevanceScore: 0.61,
          }),
        ],
      })
      .mockResolvedValueOnce({
        exactMatches: [],
        hybridMatches: [
          createCodexSearchResult({
            id: "33333333-3333-4333-8333-333333333333",
            name: "검은 첨탑",
            category: "place",
            relevanceScore: 0.62,
          }),
        ],
      });

    const result = await extractSettingsSuggestionsFromEpisode(
      {
        jobId: "0f92a7cf-665d-4b36-b737-6df4c7199b6e",
        workId: WORK_ID,
        episodeId: EPISODE_ID,
        episodeNumber: 9,
        contentText: "흑요성은 오래된 성채였다.\n검은 첨탑은 무너지지 않았다.",
      },
      { lookupCandidate, assistCandidate },
    );

    expect(result.tokenUsage).toEqual({
      promptTokens: 190,
      completionTokens: 22,
      cachedTokens: undefined,
      totalTokens: undefined,
    });
  });

  it("skips the candidate when llm assist returns an invalid structured response", async () => {
    const result = await extractSettingsSuggestionsFromEpisode(
      {
        jobId: "0f92a7cf-665d-4b36-b737-6df4c7199b6e",
        workId: WORK_ID,
        episodeId: EPISODE_ID,
        episodeNumber: 9,
        contentText: "흑요성은 오래된 성채였다.",
      },
      {
        lookupCandidate: vi.fn(async () => ({
          exactMatches: [],
          hybridMatches: [
            createCodexSearchResult({
              id: "22222222-2222-4222-8222-222222222222",
              name: "흑요성",
              category: "place",
              relevanceScore: 0.61,
            }),
          ],
        })),
        assistCandidate: vi
          .fn()
          .mockRejectedValue(
            new ExtractSettingsLlmResponseInvalidError(
              "EXTRACT_SETTINGS_LLM_RESPONSE_INVALID",
            ),
          ),
      },
    );

    expect(result.suggestions).toEqual([]);
    expect(result.skippedCount).toBe(1);
  });

  it("allows two-syllable Korean character names as extraction candidates", async () => {
    const result = await extractSettingsSuggestionsFromEpisode(
      {
        jobId: "0f92a7cf-665d-4b36-b737-6df4c7199b6e",
        workId: WORK_ID,
        episodeId: EPISODE_ID,
        episodeNumber: 3,
        contentText: "민수는 조용히 검을 거뒀다.",
      },
      {
        lookupCandidate: vi.fn(async () => ({
          exactMatches: [],
          hybridMatches: [],
        })),
      },
    );

    expect(result.suggestions).toContainEqual(
      expect.objectContaining({
        suggestionType: "new_entry",
        category: "character",
        payload: expect.objectContaining({
          name: "민수",
        }),
      }),
    );
  });

  it("keeps common two-syllable nouns blocked while allowing Korean names", async () => {
    const lookupCandidate = vi.fn(async () => ({
      exactMatches: [],
      hybridMatches: [],
    }));

    const result = await extractSettingsSuggestionsFromEpisode(
      {
        jobId: "0f92a7cf-665d-4b36-b737-6df4c7199b6e",
        workId: WORK_ID,
        episodeId: EPISODE_ID,
        episodeNumber: 3,
        contentText: "왕국은 흔들렸고 민수는 버텼다. 기사는 침묵했고 자신은 끝내 입을 열지 않았다.",
      },
      { lookupCandidate },
    );

    expect(lookupCandidate).toHaveBeenCalledTimes(1);
    expect(lookupCandidate).toHaveBeenCalledWith(
      expect.objectContaining({
        candidateName: "민수",
      }),
    );
    expect(result.suggestions).toContainEqual(
      expect.objectContaining({
        suggestionType: "new_entry",
        category: "character",
        payload: expect.objectContaining({
          name: "민수",
        }),
      }),
    );
  });

  it("does not infer place category from unrelated nearby hint nouns", async () => {
    const result = await extractSettingsSuggestionsFromEpisode(
      {
        jobId: "0f92a7cf-665d-4b36-b737-6df4c7199b6e",
        workId: WORK_ID,
        episodeId: EPISODE_ID,
        episodeNumber: 3,
        contentText: "민수는 왕국으로 향했다.",
      },
      {
        lookupCandidate: vi.fn(async () => ({
          exactMatches: [],
          hybridMatches: [],
        })),
      },
    );

    expect(result.suggestions).toContainEqual(
      expect.objectContaining({
        suggestionType: "new_entry",
        category: "character",
        payload: expect.objectContaining({
          name: "민수",
        }),
      }),
    );
  });

  it("caps merged source paragraphs at the payload schema limit", async () => {
    const contentText = Array.from({ length: 12 }, (_, index) => `김도현은 ${index}번째로 웃었다.`).join(
      "\n",
    );
    const lookupCandidate = vi.fn(async () => ({
      exactMatches: [
        createCodexEntry({
          id: "11111111-1111-4111-8111-111111111111",
          name: "김도현",
          lastEpisode: 1,
        }),
      ],
      hybridMatches: [],
    }));

    const result = await extractSettingsSuggestionsFromEpisode(
      {
        jobId: "0f92a7cf-665d-4b36-b737-6df4c7199b6e",
        workId: WORK_ID,
        episodeId: EPISODE_ID,
        episodeNumber: 12,
        contentText,
      },
      { lookupCandidate },
    );

    expect(result.suggestions[0]).toMatchObject({
      suggestionType: "update_entry",
      payload: expect.objectContaining({
        sourceParagraphs: expect.arrayContaining([
          { paragraphIndex: 0, excerpt: "김도현은 0번째로 웃었다." },
        ]),
      }),
    });
    expect(
      (result.suggestions[0] as Extract<Awaited<typeof result>["suggestions"][number], { suggestionType: "update_entry" }>).payload.sourceParagraphs,
    ).toHaveLength(10);
  });

  it("updates firstEpisode when rerun finds an earlier appearance", async () => {
    const lookupCandidate = vi.fn(async () => ({
      exactMatches: [
        createCodexEntry({
          id: "11111111-1111-4111-8111-111111111111",
          name: "김도현",
          firstEpisode: 10,
          lastEpisode: 15,
        }),
      ],
      hybridMatches: [],
    }));

    const result = await extractSettingsSuggestionsFromEpisode(
      {
        jobId: "0f92a7cf-665d-4b36-b737-6df4c7199b6e",
        workId: WORK_ID,
        episodeId: EPISODE_ID,
        episodeNumber: 8,
        contentText: "김도현은 돌아왔다.",
      },
      { lookupCandidate },
    );

    expect(result.suggestions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          suggestionType: "update_entry",
          payload: expect.objectContaining({
            firstEpisode: 8,
          }),
        }),
      ]),
    );
  });

  it("skips exact matches when the episode is already within the stored range", async () => {
    const lookupCandidate = vi.fn(async () => ({
      exactMatches: [
        createCodexEntry({
          id: "11111111-1111-4111-8111-111111111111",
          name: "김도현",
          firstEpisode: 1,
          lastEpisode: 10,
        }),
      ],
      hybridMatches: [],
    }));

    const result = await extractSettingsSuggestionsFromEpisode(
      {
        jobId: "0f92a7cf-665d-4b36-b737-6df4c7199b6e",
        workId: WORK_ID,
        episodeId: EPISODE_ID,
        episodeNumber: 5,
        contentText: "김도현은 다시 걸었다.",
      },
      { lookupCandidate },
    );

    expect(result.suggestions).toEqual([]);
    expect(result.skippedCount).toBe(1);
  });

  it("uses llm assist instead of auto-selecting when exact-name matches are ambiguous", async () => {
    const assistCandidate = vi.fn().mockResolvedValue({
      decision: "update_entry",
      matchedEntryId: "33333333-3333-4333-8333-333333333333",
      normalizedName: null,
      reasoning: "문맥상 기사단장이 아닌 주인공입니다.",
      model: "gpt-5-nano",
      tokenUsage: null,
    });
    const lookupCandidate = vi.fn(async () => ({
      exactMatches: [
        createCodexEntry({
          id: "22222222-2222-4222-8222-222222222222",
          name: "민수",
          description: "기사단장",
        }),
        createCodexEntry({
          id: "33333333-3333-4333-8333-333333333333",
          name: "민수",
          description: "주인공",
          lastEpisode: 1,
        }),
      ],
      hybridMatches: [],
    }));

    const result = await extractSettingsSuggestionsFromEpisode(
      {
        jobId: "0f92a7cf-665d-4b36-b737-6df4c7199b6e",
        workId: WORK_ID,
        episodeId: EPISODE_ID,
        episodeNumber: 3,
        contentText: "민수는 다시 검을 뽑았다.",
      },
      { lookupCandidate, assistCandidate },
    );

    expect(assistCandidate).toHaveBeenCalledTimes(1);
    expect(result.suggestions).toEqual([
      expect.objectContaining({
        suggestionType: "update_entry",
        targetEntryId: "33333333-3333-4333-8333-333333333333",
      }),
    ]);
  });

  it("stops starting new candidate lookups once the per-job time budget is exhausted", async () => {
    let nowMs = 0;
    const lookupCandidate = vi.fn(async ({ candidateName }: { candidateName: string }) => {
      if (candidateName === "김도현") {
        nowMs = 115_001;
        return {
          exactMatches: [
            createCodexEntry({
              id: "11111111-1111-4111-8111-111111111111",
              name: "김도현",
              lastEpisode: 10,
            }),
          ],
          hybridMatches: [],
        };
      }

      return {
        exactMatches: [],
        hybridMatches: [],
      };
    });

    const result = await extractSettingsSuggestionsFromEpisode(
      {
        jobId: "0f92a7cf-665d-4b36-b737-6df4c7199b6e",
        workId: WORK_ID,
        episodeId: EPISODE_ID,
        episodeNumber: 12,
        contentText: "김도현은 검을 뽑았다.\n그림자보행은 어둠을 갈랐다.",
      },
      {
        lookupCandidate,
        getCurrentTimeMs: () => nowMs,
      },
    );

    expect(lookupCandidate).toHaveBeenCalledTimes(1);
    expect(result.suggestions).toEqual([
      expect.objectContaining({
        suggestionType: "update_entry",
        targetEntryId: "11111111-1111-4111-8111-111111111111",
      }),
    ]);
    expect(result.skippedCount).toBeGreaterThanOrEqual(1);
  });
});

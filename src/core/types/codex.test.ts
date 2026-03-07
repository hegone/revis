import { describe, expect, it } from "vitest";
import {
  codexCategorySchema,
  codexEntryRecordSchema,
  codexEntryLinkRecordSchema,
  createCodexEntryInputSchema,
  extractSettingsNewEntrySuggestionPayloadSchema,
  extractSettingsUpdateEntrySuggestionPayloadSchema,
  createEntryLinkInputSchema,
  getCodexChangelogInputSchema,
  getRecentCodexChangesInputSchema,
  keyMomentSchema,
  linkSuggestionPayloadSchema,
  relationPropertyFieldSchema,
  semanticSearchParamsSchema,
  searchCodexEntriesInputSchema,
  updateCodexEntryInputSchema,
  updateEntryLinkInputSchema,
} from "@/core/types/codex";

const WORK_ID = "3f8608dc-17ce-4219-974f-d5cb74e6f55e";
const ENTRY_ID = "8d7d7c52-ae97-4c73-9d3a-7759ed600b31";
const RELATION_ID = "5c5b4cbb-bd15-4e09-9f12-c9c68b758b9d";

describe("codex schemas", () => {
  it("rejects unknown codex categories", () => {
    const parsed = codexCategorySchema.safeParse("unknown_category");
    expect(parsed.success).toBe(false);
  });

  it("accepts valid createCodexEntryInputSchema payload", () => {
    const parsed = createCodexEntryInputSchema.safeParse({
      workId: WORK_ID,
      category: "character",
      name: "주인공",
      attributes: {
        appearance: "검은 머리",
      },
    });

    expect(parsed.success).toBe(true);
  });

  it("accepts prologue episode range in createCodexEntryInputSchema", () => {
    const parsed = createCodexEntryInputSchema.safeParse({
      workId: WORK_ID,
      category: "character",
      name: "프롤로그 등장인물",
      firstEpisode: 0,
      lastEpisode: 0,
    });

    expect(parsed.success).toBe(true);
  });

  it("rejects missing required fields for createCodexEntryInputSchema", () => {
    const parsed = createCodexEntryInputSchema.safeParse({
      workId: WORK_ID,
      category: "character",
      name: "",
    });

    expect(parsed.success).toBe(false);
  });

  it("rejects negative episode range in createCodexEntryInputSchema", () => {
    const parsed = createCodexEntryInputSchema.safeParse({
      workId: WORK_ID,
      category: "character",
      name: "테스트",
      firstEpisode: -1,
    });

    expect(parsed.success).toBe(false);
  });

  it("rejects createCodexEntryInputSchema when speechSamples count exceeds limit", () => {
    const parsed = createCodexEntryInputSchema.safeParse({
      workId: WORK_ID,
      category: "character",
      name: "주인공",
      speechSamples: Array.from({ length: 51 }, (_, index) => `샘플-${index}`),
    });

    expect(parsed.success).toBe(false);
  });

  it("rejects createCodexEntryInputSchema when one speech sample is too long", () => {
    const parsed = createCodexEntryInputSchema.safeParse({
      workId: WORK_ID,
      category: "character",
      name: "주인공",
      speechSamples: ["가".repeat(501)],
    });

    expect(parsed.success).toBe(false);
  });

  it("validates category-specific attributes for createCodexEntryInputSchema", () => {
    const parsed = createCodexEntryInputSchema.safeParse({
      workId: WORK_ID,
      category: "character",
      name: "주인공",
      attributes: {
        appearance: 123,
      },
    });

    expect(parsed.success).toBe(false);
  });

  it("rejects inverted first/last episodes for createCodexEntryInputSchema", () => {
    const parsed = createCodexEntryInputSchema.safeParse({
      workId: WORK_ID,
      category: "character",
      name: "주인공",
      firstEpisode: 20,
      lastEpisode: 3,
    });

    expect(parsed.success).toBe(false);
  });

  it("requires at least one field for updateCodexEntryInputSchema", () => {
    const parsed = updateCodexEntryInputSchema.safeParse({
      workId: WORK_ID,
      entryId: ENTRY_ID,
    });

    expect(parsed.success).toBe(false);
  });

  it("accepts valid updateCodexEntryInputSchema payload", () => {
    const parsed = updateCodexEntryInputSchema.safeParse({
      workId: WORK_ID,
      entryId: ENTRY_ID,
      description: "새 설명",
      firstEpisode: 1,
    });

    expect(parsed.success).toBe(true);
  });

  it("accepts episode 0 in updateCodexEntryInputSchema", () => {
    const parsed = updateCodexEntryInputSchema.safeParse({
      workId: WORK_ID,
      entryId: ENTRY_ID,
      firstEpisode: 0,
      lastEpisode: 3,
    });

    expect(parsed.success).toBe(true);
  });

  it("allows clearing episode bounds in updateCodexEntryInputSchema", () => {
    const parsed = updateCodexEntryInputSchema.safeParse({
      workId: WORK_ID,
      entryId: ENTRY_ID,
      firstEpisode: null,
      lastEpisode: null,
    });

    expect(parsed.success).toBe(true);
  });

  it("rejects inverted first/last episodes for updateCodexEntryInputSchema", () => {
    const parsed = updateCodexEntryInputSchema.safeParse({
      workId: WORK_ID,
      entryId: ENTRY_ID,
      firstEpisode: 10,
      lastEpisode: 2,
    });

    expect(parsed.success).toBe(false);
  });

  it("requires query for searchCodexEntriesInputSchema", () => {
    const parsed = searchCodexEntriesInputSchema.safeParse({
      workId: WORK_ID,
      query: "   ",
    });

    expect(parsed.success).toBe(false);
  });

  it("accepts valid changelog query schemas", () => {
    const changelogParsed = getCodexChangelogInputSchema.safeParse({
      workId: WORK_ID,
      entryId: ENTRY_ID,
    });
    const recentParsed = getRecentCodexChangesInputSchema.safeParse({
      workId: WORK_ID,
      limit: 50,
    });

    expect(changelogParsed.success).toBe(true);
    expect(recentParsed.success).toBe(true);
  });

  it("applies default limit and threshold for semanticSearchParamsSchema", () => {
    const parsed = semanticSearchParamsSchema.parse({
      workId: WORK_ID,
      query: "주인공의 말버릇",
    });

    expect(parsed.limit).toBe(20);
    expect(parsed.threshold).toBe(0.3);
  });

  it("rejects invalid threshold for semanticSearchParamsSchema", () => {
    const parsed = semanticSearchParamsSchema.safeParse({
      workId: WORK_ID,
      query: "주인공",
      threshold: 1.2,
    });

    expect(parsed.success).toBe(false);
  });

  it("accepts extract_settings new-entry suggestion payloads with source paragraphs", () => {
    const parsed = extractSettingsNewEntrySuggestionPayloadSchema.safeParse({
      name: "그림자보행",
      description: "김도현이 새로 습득한 이동 스킬이다.",
      attributes: {
        origin: "마탑 비급",
      },
      firstEpisode: 12,
      lastEpisode: 12,
      sourceParagraphs: [
        {
          paragraphIndex: 3,
          excerpt: "김도현은 새 스킬 그림자보행을 펼쳤다.",
        },
      ],
    });

    expect(parsed.success).toBe(true);
  });

  it("rejects extract_settings update-entry suggestion payloads without proposed changes", () => {
    const parsed = extractSettingsUpdateEntrySuggestionPayloadSchema.safeParse({
      sourceParagraphs: [
        {
          paragraphIndex: 3,
          excerpt: "김도현은 다시 검을 쥐었다.",
        },
      ],
    });

    expect(parsed.success).toBe(false);
  });
});

describe("relation property field schema", () => {
  it("accepts valid text field", () => {
    const parsed = relationPropertyFieldSchema.safeParse({
      key: "role",
      label: "직책",
      type: "text",
    });
    expect(parsed.success).toBe(true);
  });

  it("accepts valid select field with options", () => {
    const parsed = relationPropertyFieldSchema.safeParse({
      key: "proficiency",
      label: "숙련도",
      type: "select",
      options: ["입문", "초급", "중급"],
    });
    expect(parsed.success).toBe(true);
  });

  it("accepts valid boolean field", () => {
    const parsed = relationPropertyFieldSchema.safeParse({
      key: "confirmed",
      label: "확정",
      type: "boolean",
    });
    expect(parsed.success).toBe(true);
  });

  it("rejects unknown field type", () => {
    const parsed = relationPropertyFieldSchema.safeParse({
      key: "foo",
      label: "Foo",
      type: "date",
    });
    expect(parsed.success).toBe(false);
  });

  it("rejects negative episode in keyMomentSchema", () => {
    const parsed = keyMomentSchema.safeParse({
      ep: -1,
      label: "각성",
    });

    expect(parsed.success).toBe(false);
  });
});

describe("modified codex entry link schemas", () => {
  it("accepts codex entry record with episode 0 bounds", () => {
    const parsed = codexEntryRecordSchema.safeParse({
      id: ENTRY_ID,
      work_id: WORK_ID,
      category: "character",
      name: "프롤로그 인물",
      description: null,
      attributes: {},
      speech_samples: [],
      status: "confirmed",
      first_episode: 0,
      last_episode: 0,
      created_at: "2026-03-02T00:00:00Z",
      updated_at: "2026-03-02T00:00:00Z",
    });

    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    expect(parsed.data.first_episode).toBe(0);
    expect(parsed.data.last_episode).toBe(0);
  });

  it("accepts entry link record with preset_key + properties", () => {
    const parsed = codexEntryLinkRecordSchema.safeParse({
      id: ENTRY_ID,
      work_id: WORK_ID,
      preset_key: "belongs_to",
      from_entry_id: ENTRY_ID,
      to_entry_id: RELATION_ID,
      properties: { role: "두목" },
      description: null,
      start_episode: 1,
      end_episode: 50,
      source: "author",
      suggestion_id: null,
      created_at: "2026-03-02T00:00:00Z",
      updated_at: "2026-03-02T00:00:00Z",
    });
    expect(parsed.success).toBe(true);
  });

  it("accepts entry link record with episode 0 range", () => {
    const parsed = codexEntryLinkRecordSchema.safeParse({
      id: ENTRY_ID,
      work_id: WORK_ID,
      preset_key: "belongs_to",
      from_entry_id: ENTRY_ID,
      to_entry_id: RELATION_ID,
      properties: {},
      description: null,
      start_episode: 0,
      end_episode: 3,
      source: "author",
      suggestion_id: null,
      created_at: "2026-03-02T00:00:00Z",
      updated_at: "2026-03-02T00:00:00Z",
    });

    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    expect(parsed.data.start_episode).toBe(0);
    expect(parsed.data.end_episode).toBe(3);
  });

  it("rejects entry link record missing preset_key", () => {
    const parsed = codexEntryLinkRecordSchema.safeParse({
      id: ENTRY_ID,
      work_id: WORK_ID,
      from_entry_id: ENTRY_ID,
      to_entry_id: RELATION_ID,
      properties: {},
      source: "author",
      suggestion_id: null,
      created_at: "2026-03-02T00:00:00Z",
      updated_at: "2026-03-02T00:00:00Z",
    });
    expect(parsed.success).toBe(false);
  });

  it("accepts createEntryLinkInput with presetKey and properties", () => {
    const parsed = createEntryLinkInputSchema.safeParse({
      workId: WORK_ID,
      fromEntryId: ENTRY_ID,
      toEntryId: RELATION_ID,
      presetKey: "belongs_to",
      properties: { role: "두목" },
    });
    expect(parsed.success).toBe(true);
  });

  it("accepts createEntryLinkInput with prologue start episode", () => {
    const parsed = createEntryLinkInputSchema.safeParse({
      workId: WORK_ID,
      fromEntryId: ENTRY_ID,
      toEntryId: RELATION_ID,
      presetKey: "belongs_to",
      startEpisode: 0,
      endEpisode: 2,
    });
    expect(parsed.success).toBe(true);
  });

  it("rejects createEntryLinkInput with same from/to entries", () => {
    const parsed = createEntryLinkInputSchema.safeParse({
      workId: WORK_ID,
      fromEntryId: ENTRY_ID,
      toEntryId: ENTRY_ID,
      presetKey: "belongs_to",
    });
    expect(parsed.success).toBe(false);
  });

  it("accepts updateEntryLinkInput with presetKey and properties", () => {
    const parsed = updateEntryLinkInputSchema.safeParse({
      workId: WORK_ID,
      linkId: RELATION_ID,
      presetKey: "belongs_to",
      properties: { role: "부두목" },
    });
    expect(parsed.success).toBe(true);
  });

  it("accepts updateEntryLinkInput with episode 0", () => {
    const parsed = updateEntryLinkInputSchema.safeParse({
      workId: WORK_ID,
      linkId: RELATION_ID,
      startEpisode: 0,
      endEpisode: 5,
    });
    expect(parsed.success).toBe(true);
  });
});

describe("modified link suggestion payload", () => {
  it("accepts payload with presetKey", () => {
    const parsed = linkSuggestionPayloadSchema.safeParse({
      toEntryId: RELATION_ID,
      presetKey: "belongs_to",
      properties: { role: "두목" },
    });
    expect(parsed.success).toBe(true);
  });

  it("accepts payload with episode 0 range", () => {
    const parsed = linkSuggestionPayloadSchema.safeParse({
      toEntryId: RELATION_ID,
      presetKey: "belongs_to",
      startEpisode: 0,
      endEpisode: 12,
    });
    expect(parsed.success).toBe(true);
  });

  it("accepts legacy payload with presetSlug/meta/note", () => {
    const parsed = linkSuggestionPayloadSchema.safeParse({
      toEntryId: RELATION_ID,
      presetSlug: "belongs_to",
      meta: { role: "두목" },
      note: "테스트 노트",
    });

    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    expect(parsed.data.toEntryId).toBe(RELATION_ID);
    expect(parsed.data.presetKey).toBe("belongs_to");
    expect(parsed.data.properties).toEqual({ role: "두목" });
    expect(parsed.data.description).toBe("테스트 노트");
  });

  it("accepts legacy payload with episode 0 range", () => {
    const parsed = linkSuggestionPayloadSchema.safeParse({
      toEntryId: RELATION_ID,
      presetSlug: "belongs_to",
      startEpisode: 0,
      endEpisode: 3,
    });

    expect(parsed.success).toBe(true);
  });

  it("maps legacy slugs to current presetKey", () => {
    const parsed = linkSuggestionPayloadSchema.safeParse({
      toEntryId: RELATION_ID,
      presetSlug: "has_title",
      meta: { any: "value" },
    });

    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    expect(parsed.data.presetKey).toBe("holds_title");
  });
});

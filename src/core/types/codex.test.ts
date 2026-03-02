import { describe, expect, it } from "vitest";
import {
  codexCategorySchema,
  codexEntryLinkRecordSchema,
  createCharacterRelationInputSchema,
  createCodexEntryInputSchema,
  createEntryLinkInputSchema,
  getCodexChangelogInputSchema,
  getRecentCodexChangesInputSchema,
  linkSuggestionPayloadSchema,
  listCharacterRelationsInputSchema,
  metaFieldDefinitionSchema,
  relationshipPresetRecordSchema,
  semanticSearchParamsSchema,
  searchCodexEntriesInputSchema,
  updateCharacterRelationInputSchema,
  updateCodexEntryInputSchema,
  updateEntryLinkInputSchema,
} from "@/core/types/codex";

const WORK_ID = "3f8608dc-17ce-4219-974f-d5cb74e6f55e";
const ENTRY_ID = "8d7d7c52-ae97-4c73-9d3a-7759ed600b31";
const RELATION_ID = "5c5b4cbb-bd15-4e09-9f12-c9c68b758b9d";
const PRESET_ID = "a1b2c3d4-e5f6-7890-abcd-ef1234567890";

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

  it("rejects missing required fields for createCodexEntryInputSchema", () => {
    const parsed = createCodexEntryInputSchema.safeParse({
      workId: WORK_ID,
      category: "character",
      name: "",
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

  it("accepts valid createCharacterRelationInputSchema payload", () => {
    const parsed = createCharacterRelationInputSchema.safeParse({
      workId: WORK_ID,
      characterAId: ENTRY_ID,
      characterBId: "8eaaf090-f0e8-4538-9f0f-7bb95d6f5588",
      relationType: "동료",
      startEpisode: 1,
    });

    expect(parsed.success).toBe(true);
  });

  it("rejects invalid createCharacterRelationInputSchema payload", () => {
    const parsed = createCharacterRelationInputSchema.safeParse({
      workId: WORK_ID,
      characterAId: ENTRY_ID,
      characterBId: "not-uuid",
      relationType: "",
    });

    expect(parsed.success).toBe(false);
  });

  it("rejects inverted start/end episodes for createCharacterRelationInputSchema", () => {
    const parsed = createCharacterRelationInputSchema.safeParse({
      workId: WORK_ID,
      characterAId: ENTRY_ID,
      characterBId: "8eaaf090-f0e8-4538-9f0f-7bb95d6f5588",
      relationType: "동료",
      startEpisode: 15,
      endEpisode: 4,
    });

    expect(parsed.success).toBe(false);
  });

  it("requires at least one field for updateCharacterRelationInputSchema", () => {
    const parsed = updateCharacterRelationInputSchema.safeParse({
      workId: WORK_ID,
      relationId: RELATION_ID,
    });

    expect(parsed.success).toBe(false);
  });

  it("allows clearing episode bounds in updateCharacterRelationInputSchema", () => {
    const parsed = updateCharacterRelationInputSchema.safeParse({
      workId: WORK_ID,
      relationId: RELATION_ID,
      startEpisode: null,
    });

    expect(parsed.success).toBe(true);
  });

  it("rejects inverted start/end episodes for updateCharacterRelationInputSchema", () => {
    const parsed = updateCharacterRelationInputSchema.safeParse({
      workId: WORK_ID,
      relationId: RELATION_ID,
      startEpisode: 9,
      endEpisode: 5,
    });

    expect(parsed.success).toBe(false);
  });

  it("accepts valid changelog and relation query schemas", () => {
    const changelogParsed = getCodexChangelogInputSchema.safeParse({
      workId: WORK_ID,
      entryId: ENTRY_ID,
    });
    const recentParsed = getRecentCodexChangesInputSchema.safeParse({
      workId: WORK_ID,
      limit: 50,
    });
    const relationListParsed = listCharacterRelationsInputSchema.safeParse({
      workId: WORK_ID,
      characterId: ENTRY_ID,
    });

    expect(changelogParsed.success).toBe(true);
    expect(recentParsed.success).toBe(true);
    expect(relationListParsed.success).toBe(true);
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
});

describe("relationship preset schemas", () => {
  it("accepts valid MetaFieldDefinition with text type", () => {
    const parsed = metaFieldDefinitionSchema.safeParse({
      key: "position",
      label: "직책",
      type: "text",
    });
    expect(parsed.success).toBe(true);
  });

  it("accepts valid MetaFieldDefinition with select type and options", () => {
    const parsed = metaFieldDefinitionSchema.safeParse({
      key: "proficiency",
      label: "숙련도",
      type: "select",
      options: ["하", "중", "상", "최상"],
    });
    expect(parsed.success).toBe(true);
  });

  it("rejects MetaFieldDefinition with unknown type", () => {
    const parsed = metaFieldDefinitionSchema.safeParse({
      key: "foo",
      label: "Foo",
      type: "date",
    });
    expect(parsed.success).toBe(false);
  });

  it("accepts valid relationship preset record", () => {
    const parsed = relationshipPresetRecordSchema.safeParse({
      id: PRESET_ID,
      slug: "belongs_to",
      source_category: "character",
      target_category: "organization",
      label: "소속",
      reverse_label: "구성원",
      meta_schema: [{ key: "position", label: "직책", type: "text" }],
      sort_order: 1,
      is_active: true,
      created_at: "2026-03-02T00:00:00Z",
    });
    expect(parsed.success).toBe(true);
  });
});

describe("modified codex entry link schemas", () => {
  it("accepts entry link record with preset_id and meta", () => {
    const parsed = codexEntryLinkRecordSchema.safeParse({
      id: ENTRY_ID,
      work_id: WORK_ID,
      preset_id: PRESET_ID,
      from_entry_id: ENTRY_ID,
      to_entry_id: RELATION_ID,
      meta: { position: "두목" },
      note: null,
      start_episode: 1,
      end_episode: 50,
      source: "author",
      suggestion_id: null,
      created_at: "2026-03-02T00:00:00Z",
      updated_at: "2026-03-02T00:00:00Z",
    });
    expect(parsed.success).toBe(true);
  });

  it("rejects entry link record missing preset_id", () => {
    const parsed = codexEntryLinkRecordSchema.safeParse({
      id: ENTRY_ID,
      work_id: WORK_ID,
      from_entry_id: ENTRY_ID,
      to_entry_id: RELATION_ID,
      meta: {},
      source: "author",
      suggestion_id: null,
      created_at: "2026-03-02T00:00:00Z",
      updated_at: "2026-03-02T00:00:00Z",
    });
    expect(parsed.success).toBe(false);
  });

  it("accepts createEntryLinkInput with presetId and meta", () => {
    const parsed = createEntryLinkInputSchema.safeParse({
      workId: WORK_ID,
      fromEntryId: ENTRY_ID,
      toEntryId: RELATION_ID,
      presetId: PRESET_ID,
      meta: { position: "두목" },
    });
    expect(parsed.success).toBe(true);
  });

  it("rejects createEntryLinkInput with same from/to entries", () => {
    const parsed = createEntryLinkInputSchema.safeParse({
      workId: WORK_ID,
      fromEntryId: ENTRY_ID,
      toEntryId: ENTRY_ID,
      presetId: PRESET_ID,
    });
    expect(parsed.success).toBe(false);
  });

  it("accepts updateEntryLinkInput with presetId and meta", () => {
    const parsed = updateEntryLinkInputSchema.safeParse({
      workId: WORK_ID,
      linkId: RELATION_ID,
      presetId: PRESET_ID,
      meta: { position: "부두목" },
    });
    expect(parsed.success).toBe(true);
  });
});

describe("modified link suggestion payload", () => {
  it("accepts payload with presetSlug", () => {
    const parsed = linkSuggestionPayloadSchema.safeParse({
      toEntryId: RELATION_ID,
      presetSlug: "belongs_to",
      meta: { position: "두목" },
    });
    expect(parsed.success).toBe(true);
  });
});

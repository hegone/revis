import { describe, expect, it } from "vitest";
import {
  codexCategorySchema,
  createCharacterRelationInputSchema,
  createCodexEntryInputSchema,
  getCodexChangelogInputSchema,
  getRecentCodexChangesInputSchema,
  listCharacterRelationsInputSchema,
  semanticSearchParamsSchema,
  searchCodexEntriesInputSchema,
  updateCharacterRelationInputSchema,
  updateCodexEntryInputSchema,
} from "@/core/types/codex";

const WORK_ID = "3f8608dc-17ce-4219-974f-d5cb74e6f55e";
const ENTRY_ID = "8d7d7c52-ae97-4c73-9d3a-7759ed600b31";
const RELATION_ID = "5c5b4cbb-bd15-4e09-9f12-c9c68b758b9d";

describe("codex schemas", () => {
  it("rejects unknown codex categories", () => {
    const parsed = codexCategorySchema.safeParse("faction");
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

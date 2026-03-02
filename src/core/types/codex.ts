import { z } from "zod";

/**
 * Defines the supported Codex categories.
 */
export const codexCategorySchema = z.enum([
  "character",
  "place",
  "item",
  "skill",
  "organization",
  "event",
  "faction",
  "race",
  "rule",
  "timeline",
  "quest",
  "title",
]);

/**
 * Defines the supported Codex entry lifecycle status values.
 */
export const codexStatusSchema = z.enum(["confirmed", "draft"]);

/**
 * Defines the supported Codex changelog change types.
 */
export const codexChangeTypeSchema = z.enum(["created", "updated", "archived"]);

/**
 * Represents a Codex category value.
 */
export type CodexCategory = z.infer<typeof codexCategorySchema>;

/**
 * Represents a Codex entry status value.
 */
export type CodexStatus = z.infer<typeof codexStatusSchema>;

/**
 * Represents a Codex changelog change type value.
 */
export type CodexChangeType = z.infer<typeof codexChangeTypeSchema>;

const episodeRangeSchema = z
  .number()
  .int("회차 번호는 정수여야 합니다.")
  .min(1, "회차 번호는 1 이상이어야 합니다.");
const nullableEpisodeRangeSchema = episodeRangeSchema.nullable();
const MAX_CODEX_SPEECH_SAMPLES = 50;
const MAX_CODEX_SPEECH_SAMPLE_LENGTH = 500;

export const keyMomentSchema = z.object({
  ep: z.number().int(),
  label: z.string().trim().max(200),
});

export const characterAttributesSchema = z
  .object({
    appearance: z.union([
      z.string().trim().max(500),
      z.array(z.string().trim().max(200)),
    ]).optional(),
    age: z.string().trim().max(100).optional(),
    personality: z.union([
      z.string().trim().max(500),
      z.array(z.string().trim().max(200)),
    ]).optional(),
    grade: z.string().trim().max(200).optional(),
    gradeHistory: z.array(z.string().trim().max(200)).optional(),
    traits: z.array(z.string().trim().max(200)).optional(),
    keyMoments: z.array(keyMomentSchema).optional(),
  })
  .passthrough();

export const placeAttributesSchema = z
  .object({
    location: z.string().trim().max(500).optional(),
    feature: z.string().trim().max(500).optional(),
    atmosphere: z.string().trim().max(500).optional(),
  })
  .passthrough();

export const itemAttributesSchema = z
  .object({
    grade: z.string().trim().max(200).optional(),
    ability: z.string().trim().max(500).optional(),
    origin: z.string().trim().max(500).optional(),
    sideEffect: z.string().trim().max(500).optional(),
  })
  .passthrough();

export const skillAttributesSchema = z
  .object({
    effect: z.string().trim().max(500).optional(),
    condition: z.string().trim().max(500).optional(),
    cooldown: z.string().trim().max(200).optional(),
    traits: z.array(z.string().trim().max(200)).optional(),
  })
  .passthrough();

export const organizationAttributesSchema = z
  .object({
    scale: z.string().trim().max(200).optional(),
    feature: z.string().trim().max(500).optional(),
    base: z.string().trim().max(500).optional(),
    traits: z.array(z.string().trim().max(200)).optional(),
  })
  .passthrough();

export const eventAttributesSchema = z.record(z.string(), z.unknown());

export const factionAttributesSchema = z
  .object({
    territory: z.string().trim().max(500).optional(),
    scale: z.string().trim().max(200).optional(),
    ideology: z.string().trim().max(500).optional(),
    traits: z.array(z.string().trim().max(200)).optional(),
  })
  .passthrough();

export const raceAttributesSchema = z
  .object({
    lifespan: z.string().trim().max(200).optional(),
    habitat: z.string().trim().max(500).optional(),
    ability: z.string().trim().max(500).optional(),
  })
  .passthrough();

export const ruleAttributesSchema = z
  .object({
    scope: z.string().trim().max(500).optional(),
    condition: z.string().trim().max(500).optional(),
    exception: z.string().trim().max(500).optional(),
  })
  .passthrough();

export const timelineAttributesSchema = z
  .object({
    period: z.string().trim().max(500).optional(),
    keyEvent: z.string().trim().max(500).optional(),
  })
  .passthrough();

export const questAttributesSchema = z
  .object({
    objective: z.string().trim().max(500).optional(),
    reward: z.string().trim().max(500).optional(),
    condition: z.string().trim().max(500).optional(),
  })
  .passthrough();

export const titleAttributesSchema = z
  .object({
    rank: z.string().trim().max(200).optional(),
    requirement: z.string().trim().max(500).optional(),
    traits: z.array(z.string().trim().max(200)).optional(),
  })
  .passthrough();

const attributesSchemasByCategory: Record<CodexCategory, z.ZodTypeAny> = {
  character: characterAttributesSchema,
  place: placeAttributesSchema,
  item: itemAttributesSchema,
  skill: skillAttributesSchema,
  organization: organizationAttributesSchema,
  event: eventAttributesSchema,
  faction: factionAttributesSchema,
  race: raceAttributesSchema,
  rule: ruleAttributesSchema,
  timeline: timelineAttributesSchema,
  quest: questAttributesSchema,
  title: titleAttributesSchema,
};

/**
 * Validates attributes JSON for the given category.
 */
export function safeParseCodexAttributes(category: CodexCategory, attributes: unknown) {
  return attributesSchemasByCategory[category].safeParse(attributes ?? {});
}

/**
 * Parses `codex_entries` table records.
 */
export const codexEntryRecordSchema = z.object({
  id: z.string().uuid(),
  work_id: z.string().uuid(),
  category: codexCategorySchema,
  name: z.string().min(1),
  description: z.string().nullable(),
  attributes: z.record(z.string(), z.unknown()),
  speech_samples: z.array(z.string()),
  status: codexStatusSchema,
  first_episode: z.number().int().nullable(),
  last_episode: z.number().int().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
});

/**
 * Represents a domain codex entry model.
 */
export interface CodexEntry {
  id: string;
  workId: string;
  category: CodexCategory;
  name: string;
  description: string | null;
  attributes: Record<string, unknown>;
  speechSamples: string[];
  status: CodexStatus;
  firstEpisode: number | null;
  lastEpisode: number | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * Parses `character_relations` table records.
 * @deprecated Use `codexEntryLinkRecordSchema` and `CodexEntryLink` instead.
 * Will be removed after `character_relations` table is dropped.
 */
export const characterRelationRecordSchema = z.object({
  id: z.string().uuid(),
  work_id: z.string().uuid(),
  character_a_id: z.string().uuid(),
  character_b_id: z.string().uuid(),
  relation_type: z.string().min(1),
  description: z.string().nullable(),
  start_episode: z.number().int().nullable(),
  end_episode: z.number().int().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
});

/**
 * Represents a domain character relation model.
 * @deprecated Use `CodexEntryLink` instead. Will be removed after
 * `character_relations` table is dropped.
 */
export interface CharacterRelation {
  id: string;
  workId: string;
  characterAId: string;
  characterBId: string;
  relationType: string;
  description: string | null;
  startEpisode: number | null;
  endEpisode: number | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * Parses `codex_changelog` table records.
 */
export const codexChangelogRecordSchema = z.object({
  id: z.string().uuid(),
  codex_entry_id: z.string().uuid(),
  episode_id: z.string().uuid().nullable(),
  change_type: codexChangeTypeSchema,
  field_name: z.string().nullable(),
  old_value: z.unknown().nullable(),
  new_value: z.unknown().nullable(),
  confirmed_by_author: z.boolean(),
  created_at: z.string(),
});

/**
 * Represents a domain codex changelog entry model.
 */
export interface CodexChangelog {
  id: string;
  codexEntryId: string;
  episodeId: string | null;
  changeType: CodexChangeType;
  fieldName: string | null;
  oldValue: unknown | null;
  newValue: unknown | null;
  confirmedByAuthor: boolean;
  createdAt: string;
}

/**
 * Parses `codex_embeddings` table records.
 */
export const codexEmbeddingRecordSchema = z.object({
  id: z.string().uuid(),
  codex_entry_id: z.string().uuid(),
  work_id: z.string().uuid(),
  text_chunk: z.string().min(1),
  embedding: z.string().min(1),
  created_at: z.string(),
});

/**
 * Represents a domain codex embedding model.
 */
export interface CodexEmbedding {
  id: string;
  codexEntryId: string;
  workId: string;
  textChunk: string;
  embedding: string;
  createdAt: string;
}

// ---------------------------------------------------------------------------
// Meta Field Schema Types (for relationship presets)
// ---------------------------------------------------------------------------

export const metaFieldTypeSchema = z.enum(["text", "number", "select"]);
export type MetaFieldType = z.infer<typeof metaFieldTypeSchema>;

export const metaFieldDefinitionSchema = z.object({
  key: z.string().min(1),
  label: z.string().min(1),
  type: metaFieldTypeSchema,
  options: z.array(z.string()).optional(),
});
export type MetaFieldDefinition = z.infer<typeof metaFieldDefinitionSchema>;

// ---------------------------------------------------------------------------
// Relationship Presets
// ---------------------------------------------------------------------------

export const relationshipPresetRecordSchema = z.object({
  id: z.string().uuid(),
  slug: z.string().min(1),
  source_category: z.string().min(1),
  target_category: z.string().min(1),
  label: z.string().min(1),
  reverse_label: z.string().min(1),
  meta_schema: z.array(metaFieldDefinitionSchema),
  sort_order: z.number().int(),
  is_active: z.boolean(),
  created_at: z.string(),
});

export interface RelationshipPreset {
  id: string;
  slug: string;
  sourceCategory: string;
  targetCategory: string;
  label: string;
  reverseLabel: string;
  metaSchema: MetaFieldDefinition[];
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
}

// ---------------------------------------------------------------------------
// Entry Links (unified cross-category link model — REV-43)
// ---------------------------------------------------------------------------

export const entryLinkSourceSchema = z.enum(["author", "ai"]);
export type EntryLinkSource = z.infer<typeof entryLinkSourceSchema>;

export const codexEntryLinkRecordSchema = z.object({
  id: z.string().uuid(),
  work_id: z.string().uuid(),
  preset_id: z.string().uuid(),
  from_entry_id: z.string().uuid(),
  to_entry_id: z.string().uuid(),
  meta: z.record(z.string(), z.unknown()).default({}),
  note: z.string().nullable(),
  start_episode: z.number().int().nullable(),
  end_episode: z.number().int().nullable(),
  source: entryLinkSourceSchema,
  suggestion_id: z.string().uuid().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
});

export interface CodexEntryLink {
  id: string;
  workId: string;
  presetId: string;
  fromEntryId: string;
  toEntryId: string;
  meta: Record<string, unknown>;
  note: string | null;
  startEpisode: number | null;
  endEpisode: number | null;
  source: EntryLinkSource;
  suggestionId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CodexEntryLinkWithDetails extends CodexEntryLink {
  preset: RelationshipPreset;
  fromEntry: { id: string; name: string; category: CodexCategory };
  toEntry: { id: string; name: string; category: CodexCategory };
}

// ---------------------------------------------------------------------------
// Codex Suggestions (existing DB table — first TypeScript layer)
// ---------------------------------------------------------------------------

export const suggestionTypeSchema = z.enum(["new_entry", "update_entry", "new_relation"]);
export type SuggestionType = z.infer<typeof suggestionTypeSchema>;

export const suggestionStatusSchema = z.enum(["pending", "approved", "rejected", "modified"]);
export type SuggestionStatus = z.infer<typeof suggestionStatusSchema>;

/**
 * Parses `codex_suggestions` table records.
 */
export const codexSuggestionRecordSchema = z.object({
  id: z.string().uuid(),
  work_id: z.string().uuid(),
  job_id: z.string().uuid().nullable(),
  episode_id: z.string().uuid().nullable(),
  suggestion_type: suggestionTypeSchema,
  category: z.string().nullable(),
  target_entry_id: z.string().uuid().nullable(),
  suggested_data: z.record(z.string(), z.unknown()),
  reasoning: z.string().nullable(),
  status: suggestionStatusSchema,
  resolved_at: z.string().nullable(),
  created_at: z.string(),
});

/**
 * Domain model for a codex suggestion.
 */
export interface CodexSuggestion {
  id: string;
  workId: string;
  jobId: string | null;
  episodeId: string | null;
  suggestionType: SuggestionType;
  category: string | null;
  targetEntryId: string | null;
  suggestedData: Record<string, unknown>;
  reasoning: string | null;
  status: SuggestionStatus;
  resolvedAt: string | null;
  createdAt: string;
}

/**
 * Validates the `suggested_data` JSON for `new_relation` suggestions.
 */
export const linkSuggestionPayloadSchema = z.object({
  toEntryId: z.string().uuid(),
  presetSlug: z.string().min(1).max(100),
  meta: z.record(z.string(), z.unknown()).optional(),
  note: z.string().max(2000).optional(),
  startEpisode: z.number().int().min(1).optional(),
  endEpisode: z.number().int().min(1).optional(),
});

export type LinkSuggestionPayload = z.infer<typeof linkSuggestionPayloadSchema>;

// ---------------------------------------------------------------------------

/**
 * Defines semantic search match source values.
 */
export const codexSearchMatchSourceSchema = z.enum(["semantic", "keyword", "both"]);

/**
 * Represents one codex semantic-search result.
 */
export type CodexSearchResult = CodexEntry & {
  relevanceScore: number;
  matchSource: z.infer<typeof codexSearchMatchSourceSchema>;
};

const baseCodexEntryInputSchema = z.object({
  workId: z.string().uuid("작품 ID 형식이 올바르지 않습니다."),
  category: codexCategorySchema,
  name: z
    .string()
    .trim()
    .min(1, "설정 이름을 입력해주세요.")
    .max(100, "설정 이름은 100자 이내여야 합니다."),
  description: z
    .string()
    .trim()
    .max(2000, "설명은 2000자 이내여야 합니다.")
    .optional(),
  attributes: z.record(z.string(), z.unknown()).optional(),
  speechSamples: z
    .array(
      z
        .string()
        .trim()
        .max(
          MAX_CODEX_SPEECH_SAMPLE_LENGTH,
          `말투 샘플은 ${MAX_CODEX_SPEECH_SAMPLE_LENGTH}자 이내여야 합니다.`,
        ),
    )
    .max(
      MAX_CODEX_SPEECH_SAMPLES,
      `말투 샘플은 최대 ${MAX_CODEX_SPEECH_SAMPLES}개까지 등록할 수 있습니다.`,
    )
    .optional(),
  status: codexStatusSchema.optional(),
  firstEpisode: episodeRangeSchema.optional(),
  lastEpisode: episodeRangeSchema.optional(),
});

/**
 * Parses create-codex-entry action input payloads.
 */
export const createCodexEntryInputSchema = baseCodexEntryInputSchema.superRefine(
  (value, ctx) => {
    if (value.attributes !== undefined) {
      const parsed = safeParseCodexAttributes(value.category, value.attributes);
      if (!parsed.success) {
        const firstIssue = parsed.error.issues[0];
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["attributes"],
          message: firstIssue?.message ?? "attributes 형식이 올바르지 않습니다.",
        });
      }
    }

    if (
      value.firstEpisode !== undefined &&
      value.lastEpisode !== undefined &&
      value.firstEpisode > value.lastEpisode
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["lastEpisode"],
        message: "첫 등장 회차는 마지막 등장 회차보다 클 수 없습니다.",
      });
    }
  },
);

/**
 * Parses update-codex-entry action input payloads.
 */
export const updateCodexEntryInputSchema = z
  .object({
    workId: z.string().uuid("작품 ID 형식이 올바르지 않습니다."),
    entryId: z.string().uuid("설정 ID 형식이 올바르지 않습니다."),
    name: baseCodexEntryInputSchema.shape.name.optional(),
    description: baseCodexEntryInputSchema.shape.description.optional(),
    attributes: baseCodexEntryInputSchema.shape.attributes.optional(),
    speechSamples: baseCodexEntryInputSchema.shape.speechSamples.optional(),
    status: baseCodexEntryInputSchema.shape.status.optional(),
    firstEpisode: nullableEpisodeRangeSchema.optional(),
    lastEpisode: nullableEpisodeRangeSchema.optional(),
  })
  .refine(
    (value) =>
      value.name !== undefined ||
      value.description !== undefined ||
      value.attributes !== undefined ||
      value.speechSamples !== undefined ||
      value.status !== undefined ||
      value.firstEpisode !== undefined ||
      value.lastEpisode !== undefined,
    {
      message: "수정할 항목을 하나 이상 전달해주세요.",
      path: ["entryId"],
    },
  )
  .superRefine((value, ctx) => {
    if (
      value.firstEpisode !== undefined &&
      value.firstEpisode !== null &&
      value.lastEpisode !== undefined &&
      value.lastEpisode !== null &&
      value.firstEpisode > value.lastEpisode
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["lastEpisode"],
        message: "첫 등장 회차는 마지막 등장 회차보다 클 수 없습니다.",
      });
    }
  });

/**
 * Parses list-codex-entries action input payloads.
 */
export const listCodexEntriesInputSchema = z.object({
  workId: z.string().uuid("작품 ID 형식이 올바르지 않습니다."),
  category: codexCategorySchema.optional(),
  status: codexStatusSchema.optional(),
  sortKey: z.enum(["name", "created_at", "updated_at", "first_episode"]).optional(),
  sortAscending: z.boolean().optional(),
});

/**
 * Parses get-codex-entry action input payloads.
 */
export const getCodexEntryInputSchema = z.object({
  workId: z.string().uuid("작품 ID 형식이 올바르지 않습니다."),
  entryId: z.string().uuid("설정 ID 형식이 올바르지 않습니다."),
});

/**
 * Parses delete-codex-entry action input payloads.
 */
export const deleteCodexEntryInputSchema = getCodexEntryInputSchema;

/**
 * Parses search-codex-entries action input payloads.
 */
export const searchCodexEntriesInputSchema = z.object({
  workId: z.string().uuid("작품 ID 형식이 올바르지 않습니다."),
  query: z.string().trim().min(1, "검색어를 입력해주세요.").max(100, "검색어가 너무 깁니다."),
  category: codexCategorySchema.optional(),
  status: codexStatusSchema.optional(),
  sortKey: z.enum(["name", "created_at", "updated_at", "first_episode"]).optional(),
  sortAscending: z.boolean().optional(),
});

/**
 * Parses semantic-search action input payloads.
 */
export const semanticSearchParamsSchema = z.object({
  workId: z.string().uuid("작품 ID 형식이 올바르지 않습니다."),
  query: z.string().trim().min(1, "검색어를 입력해주세요.").max(200, "검색어가 너무 깁니다."),
  category: codexCategorySchema.optional(),
  status: codexStatusSchema.optional(),
  limit: z.number().int().min(1).max(50).default(20),
  threshold: z.number().min(0).max(1).default(0.3),
});

const characterRelationBaseSchema = z.object({
  workId: z.string().uuid("작품 ID 형식이 올바르지 않습니다."),
  characterAId: z.string().uuid("캐릭터 ID 형식이 올바르지 않습니다."),
  characterBId: z.string().uuid("캐릭터 ID 형식이 올바르지 않습니다."),
  relationType: z
    .string()
    .trim()
    .min(1, "관계 유형을 입력해주세요.")
    .max(100, "관계 유형은 100자 이내여야 합니다."),
  description: z.string().trim().max(2000, "설명은 2000자 이내여야 합니다.").optional(),
  startEpisode: episodeRangeSchema.optional(),
  endEpisode: episodeRangeSchema.optional(),
});

/**
 * Parses create-character-relation action input payloads.
 */
export const createCharacterRelationInputSchema = characterRelationBaseSchema.superRefine(
  (value, ctx) => {
    if (
      value.startEpisode !== undefined &&
      value.endEpisode !== undefined &&
      value.startEpisode > value.endEpisode
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["endEpisode"],
        message: "관계 시작 회차는 종료 회차보다 클 수 없습니다.",
      });
    }
  },
);

/**
 * Parses update-character-relation action input payloads.
 */
export const updateCharacterRelationInputSchema = z
  .object({
    workId: z.string().uuid("작품 ID 형식이 올바르지 않습니다."),
    relationId: z.string().uuid("관계 ID 형식이 올바르지 않습니다."),
    relationType: characterRelationBaseSchema.shape.relationType.optional(),
    description: characterRelationBaseSchema.shape.description.optional(),
    startEpisode: nullableEpisodeRangeSchema.optional(),
    endEpisode: nullableEpisodeRangeSchema.optional(),
  })
  .refine(
    (value) =>
      value.relationType !== undefined ||
      value.description !== undefined ||
      value.startEpisode !== undefined ||
      value.endEpisode !== undefined,
    {
      message: "수정할 항목을 하나 이상 전달해주세요.",
      path: ["relationId"],
    },
  )
  .superRefine((value, ctx) => {
    if (
      value.startEpisode !== undefined &&
      value.startEpisode !== null &&
      value.endEpisode !== undefined &&
      value.endEpisode !== null &&
      value.startEpisode > value.endEpisode
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["endEpisode"],
        message: "관계 시작 회차는 종료 회차보다 클 수 없습니다.",
      });
    }
  });

/**
 * Parses delete-character-relation action input payloads.
 */
export const deleteCharacterRelationInputSchema = z.object({
  workId: z.string().uuid("작품 ID 형식이 올바르지 않습니다."),
  relationId: z.string().uuid("관계 ID 형식이 올바르지 않습니다."),
});

/**
 * Parses list-character-relations action input payloads.
 */
export const listCharacterRelationsInputSchema = z.object({
  workId: z.string().uuid("작품 ID 형식이 올바르지 않습니다."),
  characterId: z.string().uuid("캐릭터 ID 형식이 올바르지 않습니다.").optional(),
});

/**
 * Parses codex changelog action input payloads.
 */
export const getCodexChangelogInputSchema = getCodexEntryInputSchema;

/**
 * Parses recent-changes action input payloads.
 */
export const getRecentCodexChangesInputSchema = z.object({
  workId: z.string().uuid("작품 ID 형식이 올바르지 않습니다."),
  limit: z.number().int().min(1).max(200).optional(),
});

/**
 * Parses refresh-embeddings action input payloads.
 */
export const refreshCodexEmbeddingsInputSchema = z.object({
  workId: z.string().uuid("작품 ID 형식이 올바르지 않습니다."),
});

export type CreateCodexEntryInput = z.infer<typeof createCodexEntryInputSchema>;
export type UpdateCodexEntryInput = z.infer<typeof updateCodexEntryInputSchema>;
export type ListCodexEntriesInput = z.infer<typeof listCodexEntriesInputSchema>;
export type GetCodexEntryInput = z.infer<typeof getCodexEntryInputSchema>;
export type DeleteCodexEntryInput = z.infer<typeof deleteCodexEntryInputSchema>;
export type SearchCodexEntriesInput = z.infer<typeof searchCodexEntriesInputSchema>;
export type SemanticSearchParams = z.infer<typeof semanticSearchParamsSchema>;
export type CreateCharacterRelationInput = z.infer<typeof createCharacterRelationInputSchema>;
export type UpdateCharacterRelationInput = z.infer<typeof updateCharacterRelationInputSchema>;
export type DeleteCharacterRelationInput = z.infer<typeof deleteCharacterRelationInputSchema>;
export type ListCharacterRelationsInput = z.infer<typeof listCharacterRelationsInputSchema>;
export type GetCodexChangelogInput = z.infer<typeof getCodexChangelogInputSchema>;
export type GetRecentCodexChangesInput = z.infer<typeof getRecentCodexChangesInputSchema>;
export type RefreshCodexEmbeddingsInput = z.infer<typeof refreshCodexEmbeddingsInputSchema>;

// ---------------------------------------------------------------------------
// Entry Link action input schemas
// ---------------------------------------------------------------------------

const entryLinkBaseSchema = z.object({
  workId: z.string().uuid("작품 ID 형식이 올바르지 않습니다."),
  fromEntryId: z.string().uuid("시작 항목 ID 형식이 올바르지 않습니다."),
  toEntryId: z.string().uuid("대상 항목 ID 형식이 올바르지 않습니다."),
  presetId: z.string().uuid("프리셋 ID 형식이 올바르지 않습니다."),
  meta: z.record(z.string(), z.unknown()).optional().default({}),
  note: z.string().trim().max(2000, "메모는 2000자 이내여야 합니다.").optional(),
  startEpisode: episodeRangeSchema.optional(),
  endEpisode: episodeRangeSchema.optional(),
});

export const createEntryLinkInputSchema = entryLinkBaseSchema.superRefine((value, ctx) => {
  if (value.fromEntryId === value.toEntryId) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["toEntryId"],
      message: "같은 항목끼리는 연결할 수 없습니다.",
    });
  }
  if (
    value.startEpisode !== undefined &&
    value.endEpisode !== undefined &&
    value.startEpisode > value.endEpisode
  ) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["endEpisode"],
      message: "시작 회차는 종료 회차보다 클 수 없습니다.",
    });
  }
});

export const updateEntryLinkInputSchema = z
  .object({
    workId: z.string().uuid("작품 ID 형식이 올바르지 않습니다."),
    linkId: z.string().uuid("연결 ID 형식이 올바르지 않습니다."),
    presetId: z.string().uuid("프리셋 ID 형식이 올바르지 않습니다.").optional(),
    meta: z.record(z.string(), z.unknown()).optional(),
    note: z.string().trim().max(2000, "메모는 2000자 이내여야 합니다.").nullable().optional(),
    startEpisode: nullableEpisodeRangeSchema.optional(),
    endEpisode: nullableEpisodeRangeSchema.optional(),
  })
  .refine(
    (value) =>
      value.presetId !== undefined ||
      value.meta !== undefined ||
      value.note !== undefined ||
      value.startEpisode !== undefined ||
      value.endEpisode !== undefined,
    {
      message: "수정할 항목을 하나 이상 전달해주세요.",
      path: ["linkId"],
    },
  )
  .superRefine((value, ctx) => {
    if (
      value.startEpisode !== undefined &&
      value.startEpisode !== null &&
      value.endEpisode !== undefined &&
      value.endEpisode !== null &&
      value.startEpisode > value.endEpisode
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["endEpisode"],
        message: "시작 회차는 종료 회차보다 클 수 없습니다.",
      });
    }
  });

export const deleteEntryLinkInputSchema = z.object({
  workId: z.string().uuid("작품 ID 형식이 올바르지 않습니다."),
  linkId: z.string().uuid("연결 ID 형식이 올바르지 않습니다."),
});

export const listEntryLinksInputSchema = z.object({
  workId: z.string().uuid("작품 ID 형식이 올바르지 않습니다."),
  entryId: z.string().uuid("항목 ID 형식이 올바르지 않습니다.").optional(),
});

// Preset-related input schemas
export const listPresetsInputSchema = z.object({
  sourceCategory: codexCategorySchema.optional(),
});

export const quickCreateEntryInputSchema = z.object({
  workId: z.string().uuid("작품 ID 형식이 올바르지 않습니다."),
  name: z.string().trim().min(1, "이름을 입력해주세요.").max(200, "이름은 200자 이내여야 합니다."),
  category: codexCategorySchema,
});

// ---------------------------------------------------------------------------
// Suggestion resolution action input schemas
// ---------------------------------------------------------------------------

export const listPendingSuggestionsInputSchema = z.object({
  workId: z.string().uuid("작품 ID 형식이 올바르지 않습니다."),
  suggestionType: suggestionTypeSchema.optional(),
});

export const resolveSuggestionInputSchema = z.object({
  workId: z.string().uuid("작품 ID 형식이 올바르지 않습니다."),
  suggestionId: z.string().uuid("제안 ID 형식이 올바르지 않습니다."),
  resolution: z.enum(["approved", "rejected", "modified"]),
  modifiedPayload: linkSuggestionPayloadSchema.optional(),
});

export type CreateEntryLinkInput = z.infer<typeof createEntryLinkInputSchema>;
export type UpdateEntryLinkInput = z.infer<typeof updateEntryLinkInputSchema>;
export type DeleteEntryLinkInput = z.infer<typeof deleteEntryLinkInputSchema>;
export type ListEntryLinksInput = z.infer<typeof listEntryLinksInputSchema>;
export type ListPresetsInput = z.infer<typeof listPresetsInputSchema>;
export type QuickCreateEntryInput = z.infer<typeof quickCreateEntryInputSchema>;
export type ListPendingSuggestionsInput = z.infer<typeof listPendingSuggestionsInputSchema>;
export type ResolveSuggestionInput = z.infer<typeof resolveSuggestionInputSchema>;

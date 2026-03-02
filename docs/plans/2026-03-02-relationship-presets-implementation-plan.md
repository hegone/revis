# Relationship Presets Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Replace free-text `link_type` with structured `relationship_presets` (DB table + FK), add dynamic meta fields, inline relationship creation during entry creation, quick-create modal, and relationship-aware semantic search.

**Architecture:** Bottom-up layer approach: DB migration → Types → Repository → Service → Actions → UI. Each layer is independently testable. The `relationship_presets` table stores preset definitions; `codex_entry_links` references them via `preset_id` FK. Meta fields are validated at the service layer against preset's `meta_schema`.

**Tech Stack:** Supabase PostgreSQL, Zod, TypeScript, React, Tailwind CSS, shadcn/ui, Vitest, React Testing Library

**Design Doc:** `docs/plans/2026-03-02-relationship-presets-design.md`

---

## Task 1: Database Migration — Create `relationship_presets` & Modify `codex_entry_links`

**Files:**
- Create: `supabase/migrations/20260302140000_rev43_relationship_presets.sql`

**Step 1: Write the migration SQL**

```sql
-- REV-43: Structured relationship presets
-- Creates relationship_presets table and migrates codex_entry_links
-- from free-text link_type to preset_id FK.

-- 1. Create the relationship_presets table
CREATE TABLE IF NOT EXISTS public.relationship_presets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  source_category TEXT NOT NULL,
  target_category TEXT NOT NULL,
  label TEXT NOT NULL,
  reverse_label TEXT NOT NULL,
  meta_schema JSONB NOT NULL DEFAULT '[]',
  sort_order INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT valid_source_category CHECK (
    source_category IN ('character','place','item','skill','organization',
    'event','faction','race','rule','timeline','quest','title','*')
  ),
  CONSTRAINT valid_target_category CHECK (
    target_category IN ('character','place','item','skill','organization',
    'event','faction','race','rule','timeline','quest','title','*')
  )
);

-- 2. Seed core presets
INSERT INTO public.relationship_presets (slug, source_category, target_category, label, reverse_label, meta_schema, sort_order) VALUES
  ('belongs_to',        'character', 'organization', '소속',           '구성원',           '[{"key":"position","label":"직책","type":"text"},{"key":"joinedEpisode","label":"합류 시점","type":"number"}]', 1),
  ('hostile_to_org',    'character', 'organization', '적대',           '적대 인물',        '[{"key":"reason","label":"이유","type":"text"}]', 2),
  ('allied_with_org',   'character', 'organization', '동맹',           '동맹 인물',        '[]', 3),
  ('has_skill',         'character', 'skill',        '보유 스킬',      '사용자',           '[{"key":"proficiency","label":"숙련도","type":"select","options":["하","중","상","최상"]},{"key":"acquiredEpisode","label":"습득 시점","type":"number"}]', 4),
  ('taught_skill',      'character', 'skill',        '전수',           '전수자',           '[{"key":"taughtEpisode","label":"전수 시점","type":"number"}]', 5),
  ('has_item',          'character', 'item',         '장착/보유 아이템','소유자',           '[{"key":"acquiredEpisode","label":"획득 시점","type":"number"}]', 6),
  ('has_title',         'character', 'title',        '보유 칭호',      '보유자',           '[{"key":"grantedEpisode","label":"수여 시점","type":"number"}]', 7),
  ('participates_in',   'character', 'event',        '참여 이벤트',    '참여자',           '[{"key":"role","label":"역할","type":"text"}]', 8),
  ('caused_event',      'character', 'event',        '유발',           '유발자',           '[]', 9),
  ('witnessed_event',   'character', 'event',        '목격',           '목격자',           '[]', 10),
  ('member_of_faction', 'character', 'faction',      '소속 세력',      '구성원',           '[{"key":"rank","label":"직위","type":"text"}]', 11),
  ('is_race',           'character', 'race',         '종족',           '구성원',           '[]', 12),
  ('rival',             'character', 'character',    '라이벌',         '라이벌',           '[]', 13),
  ('ally',              'character', 'character',    '동맹',           '동맹',             '[]', 14),
  ('mentor',            'character', 'character',    '스승',           '제자',             '[]', 15),
  ('family',            'character', 'character',    '가족',           '가족',             '[{"key":"relation","label":"관계","type":"select","options":["부모","자녀","형제","배우자"]}]', 16),
  ('located_at',        'item',      'place',        '획득 위치',      '획득 가능 아이템', '[]', 17),
  ('skill_location',    'skill',     'place',        '습득 장소',      '습득 가능 스킬',   '[]', 18),
  ('event_location',    'event',     'place',        '발생 장소',      '발생 이벤트',      '[]', 19),
  ('custom',            '*',         '*',            '관련',           '관련',             '[]', 99);

-- 3. Add preset_id column to codex_entry_links
ALTER TABLE public.codex_entry_links
  ADD COLUMN preset_id UUID REFERENCES public.relationship_presets(id);

-- 4. Add meta column (replaces description for structured data)
ALTER TABLE public.codex_entry_links
  ADD COLUMN meta JSONB NOT NULL DEFAULT '{}';

-- 5. Add note column (free-form memo)
ALTER TABLE public.codex_entry_links
  ADD COLUMN note TEXT;

-- 6. Backfill: map existing link_type to custom preset
UPDATE public.codex_entry_links
SET preset_id = (SELECT id FROM public.relationship_presets WHERE slug = 'custom'),
    meta = CASE
      WHEN description IS NOT NULL THEN jsonb_build_object('note', description)
      ELSE '{}'::jsonb
    END
WHERE preset_id IS NULL;

-- 7. Make preset_id NOT NULL after backfill
ALTER TABLE public.codex_entry_links
  ALTER COLUMN preset_id SET NOT NULL;

-- 8. Drop old columns
ALTER TABLE public.codex_entry_links
  DROP COLUMN link_type,
  DROP COLUMN description;

-- 9. Update unique constraint (replace link_type with preset_id)
ALTER TABLE public.codex_entry_links
  DROP CONSTRAINT IF EXISTS codex_entry_links_work_id_from_entry_id_to_entry_id_link_ty_key;

ALTER TABLE public.codex_entry_links
  ADD CONSTRAINT codex_entry_links_work_preset_from_to_unique
  UNIQUE (work_id, from_entry_id, to_entry_id, preset_id);

-- 10. Replace link_type index with preset_id index
DROP INDEX IF EXISTS idx_codex_entry_links_work_type;
CREATE INDEX idx_codex_entry_links_work_preset
  ON public.codex_entry_links(work_id, preset_id);

-- 11. RLS for relationship_presets (read-only for all authenticated users)
ALTER TABLE public.relationship_presets ENABLE ROW LEVEL SECURITY;

CREATE POLICY relationship_presets_read_all
  ON public.relationship_presets
  FOR SELECT
  TO authenticated
  USING (true);
```

**Step 2: Apply the migration**

Run: `pnpm db:migrate`
Expected: Migration applies successfully, no errors.

**Step 3: Verify schema**

Run: `pnpm db:generate`
Expected: Generated types reflect new `relationship_presets` table and modified `codex_entry_links`.

**Step 4: Commit**

```bash
git add supabase/migrations/20260302140000_rev43_relationship_presets.sql
git commit -m "feat(db): add relationship_presets table and migrate codex_entry_links (REV-43)"
```

---

## Task 2: Core Types — `RelationshipPreset` & Modified `CodexEntryLink`

**Files:**
- Modify: `src/core/types/codex.ts` (lines 305-342 for link types, lines 393-401 for suggestion payload, lines 700-806 for input schemas)
- Modify: `src/core/types/codex.test.ts`

**Step 1: Write failing tests for new types**

Add to `src/core/types/codex.test.ts`:

```typescript
import {
  // ... existing imports ...
  relationshipPresetRecordSchema,
  codexEntryLinkRecordSchema,
  createEntryLinkInputSchema,
  updateEntryLinkInputSchema,
  metaFieldDefinitionSchema,
  linkSuggestionPayloadSchema,
} from "@/core/types/codex";

const PRESET_ID = "a1b2c3d4-e5f6-7890-abcd-ef1234567890";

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

  it("accepts createEntryLinkInput with presetId instead of linkType", () => {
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
  it("accepts payload with presetSlug instead of linkType", () => {
    const parsed = linkSuggestionPayloadSchema.safeParse({
      toEntryId: RELATION_ID,
      presetSlug: "belongs_to",
      meta: { position: "두목" },
    });
    expect(parsed.success).toBe(true);
  });
});
```

**Step 2: Run tests to verify they fail**

Run: `pnpm test src/core/types/codex.test.ts`
Expected: FAIL — new schemas don't exist yet.

**Step 3: Implement type changes in `src/core/types/codex.ts`**

Replace the Entry Links section (lines 301-342) with:

```typescript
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
  meta: z.record(z.unknown()).default({}),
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
```

Replace `linkSuggestionPayloadSchema` (lines 393-401) with:

```typescript
export const linkSuggestionPayloadSchema = z.object({
  toEntryId: z.string().uuid(),
  presetSlug: z.string().min(1).max(100),
  meta: z.record(z.unknown()).optional(),
  note: z.string().max(2000).optional(),
  startEpisode: z.number().int().min(1).optional(),
  endEpisode: z.number().int().min(1).optional(),
});

export type LinkSuggestionPayload = z.infer<typeof linkSuggestionPayloadSchema>;
```

Replace entry link input schemas (lines 700-806) with:

```typescript
// ---------------------------------------------------------------------------
// Entry Link action input schemas
// ---------------------------------------------------------------------------

const entryLinkBaseSchema = z.object({
  workId: z.string().uuid("작품 ID 형식이 올바르지 않습니다."),
  fromEntryId: z.string().uuid("시작 항목 ID 형식이 올바르지 않습니다."),
  toEntryId: z.string().uuid("대상 항목 ID 형식이 올바르지 않습니다."),
  presetId: z.string().uuid("프리셋 ID 형식이 올바르지 않습니다."),
  meta: z.record(z.unknown()).optional().default({}),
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
    meta: z.record(z.unknown()).optional(),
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

// ... keep existing suggestion input schemas but update resolveSuggestionInputSchema
// to reference new linkSuggestionPayloadSchema ...

export type CreateEntryLinkInput = z.infer<typeof createEntryLinkInputSchema>;
export type UpdateEntryLinkInput = z.infer<typeof updateEntryLinkInputSchema>;
export type DeleteEntryLinkInput = z.infer<typeof deleteEntryLinkInputSchema>;
export type ListEntryLinksInput = z.infer<typeof listEntryLinksInputSchema>;
export type ListPresetsInput = z.infer<typeof listPresetsInputSchema>;
export type QuickCreateEntryInput = z.infer<typeof quickCreateEntryInputSchema>;
// ... keep other existing type exports ...
```

Also remove the old `LINK_TYPE_PRESETS` import/export references and `linkType` from any remaining type exports.

**Step 4: Run tests to verify they pass**

Run: `pnpm test src/core/types/codex.test.ts`
Expected: All new and existing tests PASS.

**Step 5: Run typecheck**

Run: `pnpm typecheck`
Expected: Will show errors in files that reference old `linkType` / `description` fields — these get fixed in subsequent tasks.

**Step 6: Commit**

```bash
git add src/core/types/codex.ts src/core/types/codex.test.ts
git commit -m "feat(types): add RelationshipPreset types, migrate CodexEntryLink to preset_id (REV-43)"
```

---

## Task 3: Repository — `relationship-presets-repository.ts`

**Files:**
- Create: `src/features/codex/data/relationship-presets-repository.ts`

**Step 1: Write the repository**

```typescript
import { z } from "zod";
import type { RelationshipPreset, CodexCategory } from "@/core/types/codex";
import { relationshipPresetRecordSchema } from "@/core/types/codex";
import { createRepositoryError } from "@/core/db/create-repository-error";

type ServerSupabaseClient = Awaited<
  ReturnType<typeof import("@/core/db/supabase/server").createServerSupabaseClient>
>;

function mapPresetRecord(
  record: z.infer<typeof relationshipPresetRecordSchema>,
): RelationshipPreset {
  return {
    id: record.id,
    slug: record.slug,
    sourceCategory: record.source_category,
    targetCategory: record.target_category,
    label: record.label,
    reverseLabel: record.reverse_label,
    metaSchema: record.meta_schema,
    sortOrder: record.sort_order,
    isActive: record.is_active,
    createdAt: record.created_at,
  };
}

export interface RelationshipPresetsRepository {
  listAll: (supabaseClient: ServerSupabaseClient) => Promise<RelationshipPreset[]>;
  listBySourceCategory: (
    supabaseClient: ServerSupabaseClient,
    category: CodexCategory,
  ) => Promise<RelationshipPreset[]>;
  getBySlug: (
    supabaseClient: ServerSupabaseClient,
    slug: string,
  ) => Promise<RelationshipPreset | null>;
  getById: (
    supabaseClient: ServerSupabaseClient,
    id: string,
  ) => Promise<RelationshipPreset | null>;
}

export const relationshipPresetsRepository: RelationshipPresetsRepository = {
  async listAll(supabaseClient) {
    const { data, error } = await supabaseClient
      .from("relationship_presets")
      .select("*")
      .eq("is_active", true)
      .order("sort_order", { ascending: true });

    if (error) {
      throw createRepositoryError("QUERY_FAILED", "Failed to list relationship presets", error);
    }

    return (data ?? []).map((row) => {
      const parsed = relationshipPresetRecordSchema.safeParse(row);
      if (!parsed.success) {
        throw createRepositoryError("PARSE_FAILED", "Invalid preset record", parsed.error);
      }
      return mapPresetRecord(parsed.data);
    });
  },

  async listBySourceCategory(supabaseClient, category) {
    const { data, error } = await supabaseClient
      .from("relationship_presets")
      .select("*")
      .eq("is_active", true)
      .or(`source_category.eq.${category},source_category.eq.*`)
      .order("sort_order", { ascending: true });

    if (error) {
      throw createRepositoryError("QUERY_FAILED", "Failed to list presets by category", error);
    }

    return (data ?? []).map((row) => {
      const parsed = relationshipPresetRecordSchema.safeParse(row);
      if (!parsed.success) {
        throw createRepositoryError("PARSE_FAILED", "Invalid preset record", parsed.error);
      }
      return mapPresetRecord(parsed.data);
    });
  },

  async getBySlug(supabaseClient, slug) {
    const { data, error } = await supabaseClient
      .from("relationship_presets")
      .select("*")
      .eq("slug", slug)
      .maybeSingle();

    if (error) {
      throw createRepositoryError("QUERY_FAILED", "Failed to get preset by slug", error);
    }
    if (!data) return null;

    const parsed = relationshipPresetRecordSchema.safeParse(data);
    if (!parsed.success) {
      throw createRepositoryError("PARSE_FAILED", "Invalid preset record", parsed.error);
    }
    return mapPresetRecord(parsed.data);
  },

  async getById(supabaseClient, id) {
    const { data, error } = await supabaseClient
      .from("relationship_presets")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (error) {
      throw createRepositoryError("QUERY_FAILED", "Failed to get preset by id", error);
    }
    if (!data) return null;

    const parsed = relationshipPresetRecordSchema.safeParse(data);
    if (!parsed.success) {
      throw createRepositoryError("PARSE_FAILED", "Invalid preset record", parsed.error);
    }
    return mapPresetRecord(parsed.data);
  },
};
```

**Step 2: Commit**

```bash
git add src/features/codex/data/relationship-presets-repository.ts
git commit -m "feat(data): add relationship-presets-repository (REV-43)"
```

---

## Task 4: Repository — Modify `codex-entry-links-repository.ts`

**Files:**
- Modify: `src/features/codex/data/codex-entry-links-repository.ts` (252 lines)

**Step 1: Update the repository**

Key changes throughout the file:

1. **`mapEntryLinkRecord`** (lines 11-28): Replace `linkType` → `presetId`, `description` → `meta` + `note`
2. **`CodexEntryLinksRepository` interface** (lines 30-75): Update `createForWork` and `updateForWork` input types
3. **All query methods**: Replace `link_type` → `preset_id` column references
4. **`listForEntry`**: Add join to `relationship_presets` and entry tables for `CodexEntryLinkWithDetails` return type
5. **`createForWork`**: Change `linkType`/`description` → `presetId`/`meta`/`note` in insert payload
6. **`updateForWork`**: Change update fields accordingly

The mapper becomes:
```typescript
function mapEntryLinkRecord(
  record: z.infer<typeof codexEntryLinkRecordSchema>,
): CodexEntryLink {
  return {
    id: record.id,
    workId: record.work_id,
    presetId: record.preset_id,
    fromEntryId: record.from_entry_id,
    toEntryId: record.to_entry_id,
    meta: record.meta,
    note: record.note,
    startEpisode: record.start_episode,
    endEpisode: record.end_episode,
    source: record.source,
    suggestionId: record.suggestion_id,
    createdAt: record.created_at,
    updatedAt: record.updated_at,
  };
}
```

The `createForWork` input changes from `{ fromEntryId, toEntryId, linkType, description?, ... }` to `{ fromEntryId, toEntryId, presetId, meta?, note?, ... }`.

The `updateForWork` input changes from `{ linkType?, description?, ... }` to `{ presetId?, meta?, note?, ... }`.

Add a new method `listForEntryWithDetails` that joins preset + entry data:
```typescript
listForEntryWithDetails: async (supabaseClient, workId, entryId) => {
  // Query links where entry is from or to, join with preset and entry names
  const { data, error } = await supabaseClient
    .from("codex_entry_links")
    .select(`
      *,
      preset:relationship_presets(*),
      from_entry:codex_entries!from_entry_id(id, name, category),
      to_entry:codex_entries!to_entry_id(id, name, category)
    `)
    .eq("work_id", workId)
    .or(`from_entry_id.eq.${entryId},to_entry_id.eq.${entryId}`);
  // ... parse and map to CodexEntryLinkWithDetails[]
}
```

**Step 2: Run typecheck**

Run: `pnpm typecheck`
Expected: Repository compiles. Downstream consumers (service, actions) may still have errors — fixed in subsequent tasks.

**Step 3: Commit**

```bash
git add src/features/codex/data/codex-entry-links-repository.ts
git commit -m "feat(data): migrate codex-entry-links-repository to preset_id (REV-43)"
```

---

## Task 5: Service — `relationship-presets-service.ts`

**Files:**
- Create: `src/features/codex/services/relationship-presets-service.ts`

**Step 1: Write the service**

Simple service that wraps the repository with auth context:

```typescript
import type { RelationshipPreset, CodexCategory } from "@/core/types/codex";
import type { RelationshipPresetsRepository } from "../data/relationship-presets-repository";

type ServerSupabaseClient = Awaited<
  ReturnType<typeof import("@/core/db/supabase/server").createServerSupabaseClient>
>;

interface PresetsServiceContext {
  supabaseClient: ServerSupabaseClient;
  presetsRepository: RelationshipPresetsRepository;
}

export async function listAllPresetsForUser(
  context: PresetsServiceContext,
): Promise<{ success: true; data: { presets: RelationshipPreset[] } }> {
  const presets = await context.presetsRepository.listAll(context.supabaseClient);
  return { success: true, data: { presets } };
}

export async function listPresetsForCategoryForUser(
  input: { sourceCategory: CodexCategory },
  context: PresetsServiceContext,
): Promise<{ success: true; data: { presets: RelationshipPreset[] } }> {
  const presets = await context.presetsRepository.listBySourceCategory(
    context.supabaseClient,
    input.sourceCategory,
  );
  return { success: true, data: { presets } };
}
```

**Step 2: Commit**

```bash
git add src/features/codex/services/relationship-presets-service.ts
git commit -m "feat(services): add relationship-presets-service (REV-43)"
```

---

## Task 6: Service — Modify `codex-link-service.ts`

**Files:**
- Modify: `src/features/codex/services/codex-link-service.ts` (435 lines)

**Step 1: Update the service context**

Add `presetsRepository` to `CodexLinkServiceContext`:
```typescript
interface CodexLinkServiceContext {
  supabaseClient: ServerSupabaseClient;
  user: AuthenticatedUser;
  codexRepository: CodexEntryReadRepository;
  entryLinksRepository: CodexEntryLinksRepository;
  suggestionsRepository: CodexSuggestionsRepository;
  presetsRepository: RelationshipPresetsRepository;  // NEW
}
```

**Step 2: Update `createEntryLinkForWorkForUser`**

Replace `linkType`/`description` handling with:
1. Validate preset exists: `presetsRepository.getById(presetId)`
2. Validate category match:
   - `preset.sourceCategory === '*' || preset.sourceCategory === fromEntry.category`
   - `preset.targetCategory === '*' || preset.targetCategory === toEntry.category`
3. Validate meta fields against `preset.metaSchema` (check types, allowed keys)
4. Pass `presetId`, `meta`, `note` to repository's `createForWork`

**Step 3: Add meta validation helper**

```typescript
function validateMetaAgainstSchema(
  meta: Record<string, unknown>,
  schema: MetaFieldDefinition[],
): { valid: boolean; error?: string } {
  const allowedKeys = new Set(schema.map((f) => f.key));
  for (const key of Object.keys(meta)) {
    if (!allowedKeys.has(key)) {
      return { valid: false, error: `허용되지 않는 메타 필드: ${key}` };
    }
  }
  for (const field of schema) {
    const value = meta[field.key];
    if (value === undefined || value === null) continue;
    if (field.type === "text" && typeof value !== "string") {
      return { valid: false, error: `${field.label}은(는) 문자열이어야 합니다.` };
    }
    if (field.type === "number" && typeof value !== "number") {
      return { valid: false, error: `${field.label}은(는) 숫자여야 합니다.` };
    }
    if (field.type === "select") {
      if (typeof value !== "string" || !field.options?.includes(value)) {
        return { valid: false, error: `${field.label}은(는) 유효한 선택지여야 합니다.` };
      }
    }
  }
  return { valid: true };
}
```

**Step 4: Update `resolveLinkSuggestionForWorkForUser`**

Change suggestion payload handling:
- `linkType` → look up `presetSlug` via `presetsRepository.getBySlug()`
- `description` → `meta` + `note`
- Validate category match before creating link

**Step 5: Update `updateEntryLinkForWorkForUser`**

Replace `linkType`/`description` → `presetId`/`meta`/`note` in update payload.

**Step 6: Run typecheck**

Run: `pnpm typecheck`
Expected: Service compiles (actions may still have errors).

**Step 7: Commit**

```bash
git add src/features/codex/services/codex-link-service.ts
git commit -m "feat(services): migrate codex-link-service to preset_id with meta validation (REV-43)"
```

---

## Task 7: Server Actions — Update `actions.ts`

**Files:**
- Modify: `src/features/codex/actions.ts` (lines 521-614 for link actions)

**Step 1: Update existing link actions**

1. Update `buildLinkServiceContext` to include `presetsRepository`
2. Update `createEntryLinkAction` input to use new `createEntryLinkInputSchema`
3. Update `updateEntryLinkAction` input to use new `updateEntryLinkInputSchema`
4. All other link actions stay similar (just pass through to service)

**Step 2: Add new actions**

```typescript
export async function listPresetsAction(
  rawInput: unknown,
): Promise<ActionResult<{ presets: RelationshipPreset[] }>> {
  const parsed = listPresetsInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { success: false, error: { code: "VALIDATION_ERROR", message: parsed.error.message } };
  }
  const ctx = await buildServiceContext();
  const presetsContext = {
    supabaseClient: ctx.supabaseClient,
    presetsRepository: relationshipPresetsRepository,
  };
  if (parsed.data.sourceCategory) {
    return listPresetsForCategoryForUser(
      { sourceCategory: parsed.data.sourceCategory },
      presetsContext,
    );
  }
  return listAllPresetsForUser(presetsContext);
}

export async function quickCreateEntryAction(
  rawInput: unknown,
): Promise<ActionResult<{ entry: CodexEntry }>> {
  const parsed = quickCreateEntryInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { success: false, error: { code: "VALIDATION_ERROR", message: parsed.error.message } };
  }
  const ctx = await buildServiceContext();
  // Delegate to existing codex service createCodexEntryForWorkForUser
  // with minimal fields: name, category, empty attributes
  return createCodexEntryForWorkForUser(
    {
      workId: parsed.data.workId,
      category: parsed.data.category,
      name: parsed.data.name,
      attributes: {},
    },
    buildCodexServiceContext(ctx),
  );
}
```

**Step 3: Run typecheck and lint**

Run: `pnpm typecheck && pnpm lint`
Expected: PASS — all actions compile.

**Step 4: Commit**

```bash
git add src/features/codex/actions.ts
git commit -m "feat(actions): add listPresetsAction, quickCreateEntryAction, migrate link actions (REV-43)"
```

---

## Task 8: Server Component — Update Entry Page Data Fetching

**Files:**
- Modify: `app/(auth)/codex/[workId]/[entryId]/page.tsx` (51 lines)

**Step 1: Add preset data fetching**

Add `relationshipPresetsRepository` to imports and fetch presets in the `Promise.all`:

```typescript
const [entry, changelog, entryLinks, allEntries, presets] = await Promise.all([
  codexRepository.getCodexEntryByIdForWork(supabase, workId, entryId),
  codexChangelogRepository.listChangelogForEntry(supabase, workId, entryId),
  codexEntryLinksRepository.listForEntryWithDetails(supabase, workId, entryId),
  codexRepository.listCodexEntriesForWork(supabase, workId),
  relationshipPresetsRepository.listAll(supabase),
]);
```

Pass `presets` as a new prop to `CodexEntryPageContent`.

**Step 2: Commit**

```bash
git add app/(auth)/codex/[workId]/[entryId]/page.tsx
git commit -m "feat(page): pass relationship presets to entry detail page (REV-43)"
```

---

## Task 9: UI Component — `PresetMetaFields`

**Files:**
- Create: `src/features/codex/ui/components/preset-meta-fields.tsx`

**Step 1: Write the dynamic meta field renderer**

```typescript
"use client";

import type { MetaFieldDefinition } from "@/core/types/codex";

interface PresetMetaFieldsProps {
  schema: MetaFieldDefinition[];
  values: Record<string, unknown>;
  onChange: (values: Record<string, unknown>) => void;
  disabled?: boolean;
}

export function PresetMetaFields({ schema, values, onChange, disabled }: PresetMetaFieldsProps) {
  const handleChange = (key: string, value: unknown) => {
    onChange({ ...values, [key]: value });
  };

  if (schema.length === 0) return null;

  return (
    <div className="space-y-3">
      {schema.map((field) => (
        <div key={field.key}>
          <label className="text-muted-foreground mb-1 block text-sm">{field.label}</label>
          {field.type === "text" && (
            <input
              type="text"
              className="border-border bg-background w-full rounded-md border px-3 py-1.5 text-sm"
              value={(values[field.key] as string) ?? ""}
              onChange={(e) => handleChange(field.key, e.target.value)}
              disabled={disabled}
            />
          )}
          {field.type === "number" && (
            <input
              type="number"
              className="border-border bg-background w-full rounded-md border px-3 py-1.5 text-sm"
              value={(values[field.key] as number) ?? ""}
              onChange={(e) =>
                handleChange(field.key, e.target.value ? Number(e.target.value) : undefined)
              }
              disabled={disabled}
            />
          )}
          {field.type === "select" && field.options && (
            <select
              className="border-border bg-background w-full rounded-md border px-3 py-1.5 text-sm"
              value={(values[field.key] as string) ?? ""}
              onChange={(e) => handleChange(field.key, e.target.value || undefined)}
              disabled={disabled}
            >
              <option value="">선택...</option>
              {field.options.map((opt) => (
                <option key={opt} value={opt}>{opt}</option>
              ))}
            </select>
          )}
        </div>
      ))}
    </div>
  );
}
```

**Step 2: Commit**

```bash
git add src/features/codex/ui/components/preset-meta-fields.tsx
git commit -m "feat(ui): add PresetMetaFields dynamic form renderer (REV-43)"
```

---

## Task 10: UI Component — Rewrite `EntryLinkForm`

**Files:**
- Modify: `src/features/codex/ui/components/entry-link-form.tsx` (260 lines)

**Step 1: Rewrite for preset-based flow**

The form needs a step-based approach:
1. **Select preset** — dropdown/button group filtered by entry's category
2. **Search/select target entry** — filtered by preset's `targetCategory`
   - Include "새로 만들기" option that triggers `onQuickCreate` callback
3. **Meta fields** — rendered dynamically via `PresetMetaFields` based on selected preset
4. **Episode range + note** — optional fields

Key prop changes:
```typescript
interface EntryLinkFormProps {
  mode: "create" | "edit";
  currentEntryCategory: CodexCategory;
  presets: RelationshipPreset[];
  availableEntries: Array<{ id: string; name: string; category: CodexCategory }>;
  initialData?: Partial<CodexEntryLink & { preset: RelationshipPreset }>;
  onSubmit: (data: {
    presetId: string;
    toEntryId: string;
    meta: Record<string, unknown>;
    note?: string;
    startEpisode?: number;
    endEpisode?: number;
  }) => void;
  onCancel: () => void;
  onQuickCreate?: (targetCategory: CodexCategory) => void;
}
```

In create mode:
- Filter `presets` where `sourceCategory === currentEntryCategory` or `sourceCategory === '*'`
- After preset selection, filter `availableEntries` where `category === preset.targetCategory` or `preset.targetCategory === '*'`
- Show "새로 만들기" button → calls `onQuickCreate(preset.targetCategory)`

In edit mode:
- Preset and target are pre-filled, only meta/note/episode editable

**Step 2: Remove old `LINK_TYPE_PRESETS` constant from file**

Delete lines 12-16 (the hardcoded preset array).

**Step 3: Commit**

```bash
git add src/features/codex/ui/components/entry-link-form.tsx
git commit -m "feat(ui): rewrite EntryLinkForm for preset-based flow with meta fields (REV-43)"
```

---

## Task 11: UI Component — Rewrite `EntryLinksSection`

**Files:**
- Modify: `src/features/codex/ui/components/entry-links-section.tsx` (252 lines)

**Step 1: Update props**

```typescript
interface EntryLinksSectionProps {
  entry: CodexEntry;
  links: CodexEntryLinkWithDetails[];
  presets: RelationshipPreset[];
  allEntries: Array<{ id: string; name: string; category: CodexCategory }>;
  workId: string;
  onLinksChange: (links: CodexEntryLinkWithDetails[]) => void;
  onEntryClick: (entryId: string) => void;
  onQuickCreate: (targetCategory: CodexCategory) => void;
}
```

**Step 2: Group links by preset**

Instead of showing flat outgoing/incoming lists, group by preset:

```typescript
const groupedLinks = useMemo(() => {
  const groups = new Map<string, { preset: RelationshipPreset; links: CodexEntryLinkWithDetails[] }>();
  for (const link of links) {
    const existing = groups.get(link.presetId);
    if (existing) {
      existing.links.push(link);
    } else {
      groups.set(link.presetId, { preset: link.preset, links: [link] });
    }
  }
  return Array.from(groups.values());
}, [links]);
```

**Step 3: Render grouped with direction-aware labels**

For each group:
- If link.fromEntryId === entry.id → show preset.label + toEntry.name
- If link.toEntryId === entry.id → show preset.reverseLabel + fromEntry.name
- Show meta values inline (e.g., "직책: 두목")

**Step 4: Update CRUD handlers to use preset-based payloads**

- `handleCreate`: pass `presetId` + `meta` instead of `linkType` + `description`
- `handleUpdate`: pass `presetId` + `meta` instead of `linkType` + `description`
- Pass `onQuickCreate` through to `EntryLinkForm`

**Step 5: Commit**

```bash
git add src/features/codex/ui/components/entry-links-section.tsx
git commit -m "feat(ui): rewrite EntryLinksSection with grouped preset display (REV-43)"
```

---

## Task 12: UI Component — Integrate `QuickCreateModal`

**Files:**
- Modify: `src/features/codex/ui/components/quick-create-modal.tsx` (216 lines)
- Modify: `src/features/codex/ui/components/codex-entry-page-content.tsx` (422 lines)

**Step 1: Update `QuickCreateModal` props**

Add optional `defaultCategory` prop so the modal can pre-select the target category:

```typescript
interface QuickCreateModalProps {
  open: boolean;
  onClose: () => void;
  workId: string;
  defaultCategory?: CodexCategory;
  onCreated: (entry: CodexEntry) => void;
}
```

When `defaultCategory` is set, skip step 1 (category selection) and go directly to name input.

**Step 2: Wire up in `CodexEntryPageContent`**

1. Add state: `quickCreateOpen`, `quickCreateCategory`
2. Pass `presets` prop (from page) to `EntryLinksSection`
3. Handle `onQuickCreate` callback from `EntryLinksSection`:
   ```typescript
   const handleQuickCreate = (targetCategory: CodexCategory) => {
     setQuickCreateCategory(targetCategory);
     setQuickCreateOpen(true);
   };
   ```
4. When modal's `onCreated` fires, add the entry to `allEntries` state and resume link form

**Step 3: Update `CodexEntryPageContentProps`**

Add `presets: RelationshipPreset[]` to the interface.

**Step 4: Commit**

```bash
git add src/features/codex/ui/components/quick-create-modal.tsx \
        src/features/codex/ui/components/codex-entry-page-content.tsx
git commit -m "feat(ui): integrate QuickCreateModal with preset-based link flow (REV-43)"
```

---

## Task 13: UI — Add Relationship Section to New Entry Page

**Files:**
- Modify: `app/(auth)/codex/[workId]/new/page.tsx` (228 lines)

**Step 1: Add preset fetching**

The page is a server component. Add presets to data fetching:
```typescript
const presets = await relationshipPresetsRepository.listAll(supabase);
```

**Step 2: Add client-side relationship state**

Since the entry doesn't exist yet, relationships are stored in local state:
```typescript
const [pendingLinks, setPendingLinks] = useState<Array<{
  presetId: string;
  toEntryId: string;
  meta: Record<string, unknown>;
  note?: string;
  startEpisode?: number;
  endEpisode?: number;
}>>([]);
```

**Step 3: Add "관계 추가" section after step 2 (name input)**

After the name/template form and before the submit button, add an optional section:
- Show `EntryLinkForm` in create mode
- Show list of already-added pending links
- Allow removing pending links

**Step 4: Update `handleSubmit`**

After entry creation succeeds:
1. Create entry via `createCodexEntryAction`
2. For each pending link, call `createEntryLinkAction` with the new entry's ID
3. Navigate to entry page

**Step 5: Commit**

```bash
git add app/(auth)/codex/[workId]/new/page.tsx
git commit -m "feat(ui): add inline relationship creation to new entry page (REV-43)"
```

---

## Task 14: UI Component — Update `LinkSuggestionsSection`

**Files:**
- Modify: `src/features/codex/ui/components/link-suggestions-section.tsx` (240 lines)

**Step 1: Update for preset-based suggestions**

1. Change suggestion payload parsing to use new `linkSuggestionPayloadSchema` (which has `presetSlug` instead of `linkType`)
2. Look up preset by slug for display
3. Update the modify form to use `EntryLinkForm` in edit mode with preset info
4. Props need `presets: RelationshipPreset[]` added

**Step 2: Update display**

Instead of showing raw `linkType` string, show `preset.label` from the matched preset.

**Step 3: Commit**

```bash
git add src/features/codex/ui/components/link-suggestions-section.tsx
git commit -m "feat(ui): update LinkSuggestionsSection for preset-based suggestions (REV-43)"
```

---

## Task 15: Search Service — Relationship Sentence Embedding

**Files:**
- Modify: `src/features/codex/services/codex-search-service.ts` (lines 93-169 for text chunk, lines 174-219 for embedding generation)

**Step 1: Update `prepareTextChunkForEmbedding` signature**

Add optional `links` parameter:
```typescript
export function prepareTextChunkForEmbedding(
  entry: CodexEntry,
  links?: CodexEntryLinkWithDetails[],
): string {
```

**Step 2: Add relationship sentence generation**

After existing attribute/speech sample lines, append relationship sentences:

```typescript
if (links && links.length > 0) {
  for (const link of links) {
    const isOutgoing = link.fromEntryId === entry.id;
    const targetName = isOutgoing ? link.toEntry.name : link.fromEntry.name;
    const label = isOutgoing ? link.preset.label : link.preset.reverseLabel;

    let sentence = `${entry.name}의 ${label}: ${targetName}`;

    // Append meta values
    const metaParts: string[] = [];
    for (const field of link.preset.metaSchema) {
      const value = link.meta[field.key];
      if (value !== undefined && value !== null) {
        metaParts.push(`${field.label}: ${String(value)}`);
      }
    }
    if (metaParts.length > 0) {
      sentence += ` (${metaParts.join(", ")})`;
    }

    if (!appendLine(sentence)) break;
  }
}
```

**Step 3: Update `generateAndStoreEmbeddingForEntry`**

Fetch links for the entry and pass them to `prepareTextChunkForEmbedding`:

```typescript
const entryLinks = await context.entryLinksRepository.listForEntryWithDetails(
  context.supabaseClient,
  input.workId,
  input.entryId,
);
const textChunk = prepareTextChunkForEmbedding(entrySnapshot, entryLinks);
```

Update the function's context type to include `entryLinksRepository`.

**Step 4: Update callers**

All callers of `generateAndStoreEmbeddingForEntry` and `triggerEmbeddingRefreshForEntryInBackground` need to pass the `entryLinksRepository` in context.

**Step 5: Trigger embedding refresh on link CUD**

In `codex-link-service.ts`, after each `createEntryLinkForWorkForUser`, `updateEntryLinkForWorkForUser`, and `deleteEntryLinkForWorkForUser`, call `triggerEmbeddingRefreshForEntryInBackground` for both the `fromEntryId` and `toEntryId`.

**Step 6: Commit**

```bash
git add src/features/codex/services/codex-search-service.ts \
        src/features/codex/services/codex-link-service.ts
git commit -m "feat(search): add relationship sentence embedding on link CUD (REV-43)"
```

---

## Task 16: Update Constants — Remove Old Presets

**Files:**
- Modify: `src/features/codex/ui/codex-constants.ts` (113 lines)

**Step 1: Remove `LINK_TYPE_PRESETS`**

If `LINK_TYPE_PRESETS` exists in this file (or only in `entry-link-form.tsx`), remove it. Presets now come from the DB.

**Step 2: Verify no other files reference the old constant**

Search for `LINK_TYPE_PRESETS` across the codebase and remove all references.

**Step 3: Commit**

```bash
git add src/features/codex/ui/codex-constants.ts
git commit -m "chore: remove LINK_TYPE_PRESETS constant, presets now from DB (REV-43)"
```

---

## Task 17: Update Tests

**Files:**
- Modify: `src/features/codex/ui/components/__tests__/codex-entry-page-content.test.tsx`
- Modify: `src/features/codex/ui/components/__tests__/codex-table-view.test.tsx`
- Modify: `src/features/codex/ui/components/__tests__/character-card.test.tsx`

**Step 1: Update test fixtures**

All test data that uses `linkType` and `description` must be updated to `presetId`, `meta`, and `note`. Add mock `RelationshipPreset` fixtures.

```typescript
const MOCK_PRESET: RelationshipPreset = {
  id: "preset-1",
  slug: "belongs_to",
  sourceCategory: "character",
  targetCategory: "organization",
  label: "소속",
  reverseLabel: "구성원",
  metaSchema: [{ key: "position", label: "직책", type: "text" }],
  sortOrder: 1,
  isActive: true,
  createdAt: "2026-03-02T00:00:00Z",
};

const MOCK_LINK: CodexEntryLink = {
  id: "link-1",
  workId: WORK_ID,
  presetId: MOCK_PRESET.id,
  fromEntryId: ENTRY_ID,
  toEntryId: "target-entry-id",
  meta: { position: "두목" },
  note: null,
  startEpisode: 1,
  endEpisode: 50,
  source: "author",
  suggestionId: null,
  createdAt: "2026-03-02T00:00:00Z",
  updatedAt: "2026-03-02T00:00:00Z",
};
```

**Step 2: Update component test props**

Components that receive `entryLinks` and now also receive `presets` need updated test renders.

**Step 3: Run all tests**

Run: `pnpm test`
Expected: All tests PASS.

**Step 4: Commit**

```bash
git add src/features/codex/ui/components/__tests__/
git commit -m "test: update codex component tests for preset-based links (REV-43)"
```

---

## Task 18: Final Verification

**Step 1: Full typecheck**

Run: `pnpm typecheck`
Expected: PASS — zero errors.

**Step 2: Full lint**

Run: `pnpm lint`
Expected: PASS — zero warnings (fix any import order issues).

**Step 3: Full test suite**

Run: `pnpm test`
Expected: PASS — all tests green.

**Step 4: Manual smoke test**

Run: `pnpm dev`
1. Navigate to `/codex/[workId]` — verify entry list loads
2. Click an entry — verify detail page loads with preset-grouped links
3. Click "연결 추가" — verify preset selector appears filtered by entry category
4. Select a preset — verify target entries are filtered by target category
5. Click "새로 만들기" in entry search — verify QuickCreateModal opens
6. Create a new entry in modal — verify it returns to link form with entry selected
7. Fill meta fields — verify dynamic fields render correctly
8. Save link — verify it appears grouped correctly in links section
9. Navigate to `/codex/[workId]/new` — verify relationship section appears
10. Add pending relationships before saving — verify they're created with the entry

**Step 5: Commit any remaining fixes**

```bash
git add -A
git commit -m "fix: address smoke test issues for relationship presets (REV-43)"
```

---

## Dependency Graph

```
Task 1 (Migration) ──────────────────────────────────────────┐
Task 2 (Types) ──────┐                                       │
                     ├─→ Task 3 (Presets Repo) ─┐            │
                     │                           ├─→ Task 5 (Presets Service) ──┐
                     │                           │                              │
                     ├─→ Task 4 (Links Repo) ────┤                              │
                     │                           │                              │
                     │                           ├─→ Task 6 (Link Service) ─────┤
                     │                                                          │
                     │                           ┌─→ Task 7 (Actions) ──────────┤
                     │                           │                              │
                     └───────────────────────────┤                              │
                                                 │   Task 8 (Page Data) ────────┤
                                                 │                              │
                                                 ├─→ Task 9 (PresetMetaFields) ─┤
                                                 │                              │
                                                 ├─→ Task 10 (EntryLinkForm) ───┤
                                                 │                              │
                                                 ├─→ Task 11 (EntryLinksSection)│
                                                 │                              │
                                                 ├─→ Task 12 (QuickCreateModal) │
                                                 │                              │
                                                 ├─→ Task 13 (New Entry Page) ──┤
                                                 │                              │
                                                 ├─→ Task 14 (Suggestions UI) ──┤
                                                 │                              │
                                                 ├─→ Task 15 (Search Embedding) │
                                                 │                              │
                                                 ├─→ Task 16 (Constants) ───────┤
                                                 │                              │
                                                 └─→ Task 17 (Tests) ──────────→ Task 18 (Verify)
```

Tasks 1-2 are sequential foundations. Tasks 3-7 are data/service layer (mostly sequential). Tasks 8-16 are UI layer (can be partially parallelized). Tasks 17-18 are final verification.

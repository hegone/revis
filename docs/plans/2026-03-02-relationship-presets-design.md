# Design: Relationship-Centered Codex System

> Date: 2026-03-02
> Status: Approved
> Scope: Phase 1 — Relationship presets + UI + search expansion (no graph visualization)

---

## Problem

The current codex stores relationships via free-text `link_type` in `codex_entry_links`.
This prevents structured filtering, category-aware linking, typed metadata per relationship,
reverse-label display, and future graph visualization. Entry creation and relationship
creation are disconnected workflows, causing input friction and data gaps.

## Goals

1. Replace free-text `link_type` with structured `relationship_presets` (DB table)
2. Each preset defines: source/target categories, labels, reverse labels, meta field schema
3. Inline relationship creation during entry creation (new page + detail page)
4. Quick-create modal for missing target entries (name + category only)
5. Relationship data sentence generation → embedding → enhanced semantic search
6. Graph visualization deferred to Phase 2

## Decisions

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Preset storage | DB table (`relationship_presets`) | Extensible, queryable, future admin UI ready |
| Migration strategy | Full replacement (link_type → preset_id) | Dev environment only, test data |
| Architecture | preset_id NOT NULL, link_type removed | Clean structure, no dual-path code |
| Meta field types | text, number, select (3 types) | Covers most use cases, simple UI |
| Quick-create scope | Name + category only | Keeps popup lightweight, no flow disruption |
| Embedding timing | Immediate on link CUD | Consistent with existing refreshEmbedding pattern |
| Phase 1 scope | Structure + UI + search (no graph viz) | Manageable scope, graph needs stable data first |
| Preset count | ~20 core presets + 1 "custom" wildcard | Covers main novel worldbuilding relationships |

---

## Section 1: Database Schema

### New Table: `relationship_presets`

```sql
CREATE TABLE relationship_presets (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug        TEXT UNIQUE NOT NULL,
  source_category codex_category NOT NULL,
  target_category codex_category NOT NULL,
  label       TEXT NOT NULL,
  reverse_label TEXT NOT NULL,
  meta_schema JSONB NOT NULL DEFAULT '[]',
  sort_order  INT NOT NULL DEFAULT 0,
  is_active   BOOLEAN NOT NULL DEFAULT true,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

- `slug`: Code-safe identifier (e.g., `belongs_to`, `has_skill`)
- `meta_schema`: Array of `{key, label, type, options?}` where type ∈ {text, number, select}
- `is_active`: Soft-disable presets without deletion

### Modified Table: `codex_entry_links`

```
Remove:  link_type (TEXT)
Add:     preset_id (UUID FK → relationship_presets NOT NULL)
Replace: description (TEXT) → meta (JSONB DEFAULT '{}')
Add:     note (TEXT, nullable) — free-form memo
Keep:    id, work_id, from_entry_id, to_entry_id, start_episode, end_episode,
         source, suggestion_id, created_at, updated_at
```

UNIQUE constraint: `(work_id, from_entry_id, to_entry_id, preset_id)`

### Seed Presets (~20)

| slug | source → target | label | reverse_label | meta fields |
|------|----------------|-------|---------------|-------------|
| `belongs_to` | character → organization | 소속 | 구성원 | 직책(text), 합류시점(number) |
| `hostile_to_org` | character → organization | 적대 | 적대 인물 | 이유(text) |
| `allied_with_org` | character → organization | 동맹 | 동맹 인물 | — |
| `has_skill` | character → skill | 보유 스킬 | 사용자 | 숙련도(select:하/중/상/최상), 습득시점(number) |
| `taught_skill` | character → skill | 전수 | 전수자 | 전수시점(number) |
| `has_item` | character → item | 장착/보유 아이템 | 소유자 | 획득시점(number) |
| `has_title` | character → title | 보유 칭호 | 보유자 | 수여시점(number) |
| `participates_in` | character → event | 참여 이벤트 | 참여자 | 역할(text) |
| `caused_event` | character → event | 유발 | 유발자 | — |
| `witnessed_event` | character → event | 목격 | 목격자 | — |
| `member_of_faction` | character → faction | 소속 세력 | 구성원 | 직위(text) |
| `is_race` | character → race | 종족 | 구성원 | — |
| `rival` | character → character | 라이벌 | 라이벌 | — |
| `ally` | character → character | 동맹 | 동맹 | — |
| `mentor` | character → character | 스승 | 제자 | — |
| `family` | character → character | 가족 | 가족 | 관계(select:부모/자녀/형제/배우자) |
| `located_at` | item → place | 획득 위치 | 획득 가능 아이템 | — |
| `skill_location` | skill → place | 습득 장소 | 습득 가능 스킬 | — |
| `event_location` | event → place | 발생 장소 | 발생 이벤트 | — |
| `custom` | * → * | 관련 | 관련 | — |

Note: `custom` preset allows any source/target category combination (validated at service layer).

---

## Section 2: Type System & Domain Models

### New Types (src/core/types/codex.ts)

```typescript
// Meta Field Schema
type MetaFieldType = "text" | "number" | "select";

interface MetaFieldDefinition {
  key: string;
  label: string;
  type: MetaFieldType;
  options?: string[];  // select type only
}

// Relationship Preset
interface RelationshipPreset {
  id: string;
  slug: string;
  sourceCategory: CodexCategory;
  targetCategory: CodexCategory;
  label: string;
  reverseLabel: string;
  metaSchema: MetaFieldDefinition[];
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
}

// Modified CodexEntryLink
interface CodexEntryLink {
  id: string;
  workId: string;
  presetId: string;          // replaces linkType
  fromEntryId: string;
  toEntryId: string;
  meta: Record<string, unknown>;  // replaces description
  note: string | null;
  startEpisode: number | null;
  endEpisode: number | null;
  source: EntryLinkSource;
  suggestionId: string | null;
  createdAt: string;
  updatedAt: string;
}

// Joined view for UI
interface CodexEntryLinkWithDetails extends CodexEntryLink {
  preset: RelationshipPreset;
  fromEntry: Pick<CodexEntry, "id" | "name" | "category">;
  toEntry: Pick<CodexEntry, "id" | "name" | "category">;
}
```

### Removed

- `LINK_TYPE_PRESETS` constant array (presets now come from DB)
- All `linkType: string` references → replaced with `presetId: string`

---

## Section 3: Data & Service Layer

### New Repository: `relationship-presets-repository.ts`

- `listAll(supabase)` → `RelationshipPreset[]`
- `listBySourceCategory(supabase, category)` → `RelationshipPreset[]`
- `getBySlug(supabase, slug)` → `RelationshipPreset | null`
- `getById(supabase, id)` → `RelationshipPreset | null`

### Modified: `codex-entry-links-repository.ts`

- All queries: `link_type` → `preset_id`
- `listForEntry()`: Join preset + from_entry + to_entry → return `CodexEntryLinkWithDetails[]`
- Create/update inputs: `linkType` → `presetId`, `description` → `meta`

### Modified: `codex-link-service.ts`

- `createEntryLinkForWorkForUser()`:
  - Validate preset exists
  - Validate from_entry.category === preset.sourceCategory (or preset.slug === 'custom')
  - Validate to_entry.category === preset.targetCategory (or preset.slug === 'custom')
  - Validate meta fields against preset.metaSchema
- `resolveLinkSuggestionForWorkForUser()`: payload linkType → presetId/presetSlug lookup

### Modified: `codex-search-service.ts`

- Embedding text generation now includes relationship sentences:
  - `"[이름]은(는) [대상이름]의 [프리셋라벨]이다. [메타필드들]"`
  - Example: `"홍길동은 활빈당의 소속이다. 직책: 두목, 합류시점: 3화"`
- `refreshEmbedding()`: Query all links for entry, generate sentences, append to text

### New Service: `relationship-presets-service.ts`

- `listPresetsForCategory(sourceCategory)` → filtered preset list
- `listAllPresets()` → all presets (cacheable)

### Server Actions

- Modified: `createEntryLinkAction`, `updateEntryLinkAction` (linkType → presetId)
- New: `listPresetsAction(input: { sourceCategory? })` — preset list query
- New: `quickCreateEntryAction(input: { workId, name, category })` — minimal entry creation

---

## Section 4: UI Components

### Modified: `EntryLinksSection`

- Group links by preset category (소속 조직, 보유 스킬, ...)
- Display preset label + meta field values inline
- Use reverse_label for incoming links

### Modified: `EntryLinkForm`

- Step 1: Select preset (filtered by current entry's category)
- Step 2: Search/select target entry (filtered by preset's target_category)
  - "새로 만들기" option → opens QuickCreateModal
- Step 3: Dynamic meta field inputs (from preset's metaSchema)
  - text → text input, number → number input, select → dropdown
- Step 4: Episode range + note (optional)

### New: `QuickCreateModal`

- Name (required) + Category (required, pre-selected from preset's targetCategory)
- Creates entry via `quickCreateEntryAction`
- Returns created entry to EntryLinkForm automatically
- Closes modal, resumes link creation flow

### New: `PresetMetaFields`

- Renders dynamic form fields from `MetaFieldDefinition[]`
- Used by EntryLinkForm for meta input

### New Entry Page (`/codex/[workId]/new`) Changes

- Add "관계 추가" section below basic info form
- Relationships stored in local state until entry is saved
- On save: create entry first → create links sequentially
- On link failure: entry persists, failed links show error

### Search Results Enhancement

- Each entry result shows key relationships as subtext
  - "홍길동 (character) — 활빈당 소속, 비월참 보유"
- Relationship-based search results as secondary section (Phase 1 low priority)

---

## Out of Scope (Phase 2)

- Graph visualization (node-edge view)
- User-defined custom categories
- User-defined custom relationship presets
- Organization chart / relationship map pages
- Bulk relationship import/export

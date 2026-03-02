# Codex Entry Links + AI Suggestions (Unified Graph) — Design

**Date:** 2026-03-02  
**Linear:** REV-38  

## Goal

Unify all Codex "connections" (character-to-character roles like protagonist/heroine/rival, and cross-category links like character→skill/item/organization) into a single, extensible link system, with an author-confirmed trust loop for AI-suggested links.

## Problem Statement

Current Codex supports:

- `codex_entries` for entities (character/place/item/skill/organization/event/custom)
- `character_relations` for character↔character only
- `codex_suggestions` includes `new_relation` but there is no unified link model + no author approval UI wired

This blocks:

- Cross-category links (character→skill, character→item, etc.)
- Future expandable link types (organization networks, custom user semantics)
- A consistent AI proposal → author approval loop for connections

## Key Decisions (Locked)

1. **One unified model:** use a single table for all Codex entry links (no parallel per-category relation tables).
2. **Unlimited roles:** do not enforce "only 1 protagonist/heroine/rival" limits; allow multiple links of each type.
3. **Directed links, symmetric visibility:** links are stored directed (`from` → `to`) but the UI shows links on both ends. The link type label is shown identically on both panels.
4. **AI suggestions are not applied automatically:** AI produces link suggestions; the author approves/rejects/modifies; the system records resolution.

## Data Model

### New Table: `public.codex_entry_links`

Fields:

- `id uuid primary key default gen_random_uuid()`
- `work_id uuid not null references public.works(id) on delete cascade`
- `from_entry_id uuid not null references public.codex_entries(id) on delete cascade`
- `to_entry_id uuid not null references public.codex_entries(id) on delete cascade`
- `link_type text not null` (examples: `주인공`, `히로인`, `라이벌`, `동생`, `스킬`, `장비`, `소속`, plus user custom)
- `description text null`
- `start_episode int null`
- `end_episode int null`
- `source text not null` (`author` | `ai`)
- `suggestion_id uuid null references public.codex_suggestions(id) on delete set null`
- `created_at timestamptz not null default now()`
- `updated_at timestamptz not null default now()`

Constraints / indexes:

- `check (from_entry_id <> to_entry_id)`
- `unique (work_id, from_entry_id, to_entry_id, link_type)` to prevent duplicates (updates change range/description)
- indexes:
  - `(work_id, from_entry_id)`
  - `(work_id, to_entry_id)`
  - `(work_id, link_type)`

RLS:

- Enabled on the table.
- Access policy follows the existing ownership chain:
  - `codex_entry_links.work_id` must belong to a work owned by `auth.uid()`.

### Migration & Compatibility

- Backfill existing `public.character_relations` into `public.codex_entry_links`:
  - `from_entry_id = character_a_id`
  - `to_entry_id = character_b_id`
  - `link_type = relation_type`
  - `description/start_episode/end_episode` mapped 1:1
  - `source = 'author'`
- Keep `character_relations` temporarily for compatibility; migrate reads/writes to the unified table in feature code.
  - A later cleanup step can retire `character_relations` once no code depends on it.

## AI Suggestions Integration

We will reuse the existing `public.codex_suggestions` table:

- For link proposals: `suggestion_type = 'new_relation'`
- Proposed standard payload format:
  - `target_entry_id = <from_entry_id>`
  - `category` may be null (or optionally set to `character` when applicable)
  - `suggested_data` JSON:
    - `toEntryId: string`
    - `linkType: string`
    - `description?: string`
    - `startEpisode?: number`
    - `endEpisode?: number`

Resolution:

- Approve:
  - Insert into `codex_entry_links` with `source = 'ai'` and `suggestion_id = codex_suggestions.id`
  - Update suggestion `status = 'approved'`, set `resolved_at`
- Reject:
  - Update suggestion `status = 'rejected'`, set `resolved_at`
- Modify:
  - Author edits the suggested payload in UI, then approves.
  - Persist suggestion `status = 'modified'`, set `resolved_at` (and store final payload in `suggested_data`)

## UI/UX Design (High Level)

### Detail Panel: Links Section

For the currently selected entry:

- Show **Outgoing**: links where `from_entry_id = selected`
- Show **Incoming**: links where `to_entry_id = selected`
- Display:
  - other entry name + category icon
  - `link_type` label (same label for incoming/outgoing)
  - optional `description` and episode range
- Interactions:
  - click other entry opens that entry detail panel
  - Add link: search/select other entry + link_type + optional fields
  - Edit/Delete existing links (author-created or AI-approved)

### Codex Page: AI Suggestions Section (Links)

- A section for pending `new_relation` suggestions:
  - Group by episode/job when present (optional)
  - Actions:
    - Approve (creates link)
    - Reject
    - Modify (opens prefilled edit form, then approve)

## API / Actions / Services (Layering)

Add a new feature slice under `features/codex/` following the repo layering rules:

- Types: Zod schemas for link CRUD + suggestion payload validation
- Data: `codex-entry-links-repository.ts` (Supabase queries)
- Services: link orchestration + suggestion approval flows (transactions where needed)
- Actions: server actions for list/create/update/delete links and list/resolve suggestions
- UI: client components call server actions only (no data/services imports)

## Risks

- Category mismatch between product/UX taxonomy and DB constraints must stay aligned (avoid adding ad-hoc categories in UI only).
- Link-type free text can lead to noisy semantics; mitigate with default presets + lightweight suggestions/autocomplete, but do not enforce hard limits.
- Migration/compat needs careful rollout to avoid double-writing (choose one write path).

## Acceptance Criteria

- Author can create, edit, delete links between any Codex entries (any categories).
- Detail panel shows both outgoing and incoming links, and navigating across linked entries is smooth.
- Pending AI `new_relation` suggestions are visible and can be approved/rejected/modified.
- Approved suggestion creates a persisted link and records resolution in `codex_suggestions`.
- `pnpm typecheck`, `pnpm lint`, `pnpm test` pass.

# Codex Entry Links + AI Link Suggestions Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Authors can create/edit/delete directed links between any codex entries, and can approve/reject/modify AI link suggestions (codex_suggestions `new_relation`) with full UI wiring.

**Architecture:** Add a unified data model (`codex_entry_links`) and keep feature layering intact (Types → Data → Services → Actions → UI). Links are stored directed but displayed on both endpoints in the detail panel.

**Tech Stack:** Next.js App Router, Server Actions, Supabase Postgres (RLS), TypeScript + Zod, Vitest + React Testing Library.

---

## Task 0: Create A Clean Worktree (Recommended)

**Files:**
- None

**Step 1: Create worktree**

Run:
```bash
git worktree add ../revis-rev38-links -b feature/rev-38-codex-entry-links
```

Expected: New worktree created at `../revis-rev38-links`.

**Step 2: Install deps**

Run:
```bash
cd ../revis-rev38-links
pnpm install
```

Expected: Install succeeds.

**Step 3: Sanity check**

Run:
```bash
pnpm typecheck && pnpm lint && pnpm test
```

Expected: All pass.

**Step 4: Commit**

Skip (no code changes).

---

## Task 1: Add DB Migration For `codex_entry_links` + RLS + Trigger + Backfill

**Files:**
- Create: `supabase/migrations/20260302130000_rev38_codex_entry_links.sql`

**Step 1: Write the migration SQL**

Create `supabase/migrations/20260302130000_rev38_codex_entry_links.sql`:
```sql
-- REV-38: Unified codex entry links (directed graph) + RLS + backfill from character_relations

CREATE TABLE IF NOT EXISTS public.codex_entry_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  work_id UUID NOT NULL REFERENCES public.works(id) ON DELETE CASCADE,
  from_entry_id UUID NOT NULL REFERENCES public.codex_entries(id) ON DELETE CASCADE,
  to_entry_id UUID NOT NULL REFERENCES public.codex_entries(id) ON DELETE CASCADE,
  link_type TEXT NOT NULL,
  description TEXT,
  start_episode INT,
  end_episode INT,
  source TEXT NOT NULL DEFAULT 'author' CHECK (source IN ('author', 'ai')),
  suggestion_id UUID REFERENCES public.codex_suggestions(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (from_entry_id <> to_entry_id),
  UNIQUE (work_id, from_entry_id, to_entry_id, link_type)
);

CREATE INDEX IF NOT EXISTS idx_codex_entry_links_work_from
  ON public.codex_entry_links(work_id, from_entry_id);
CREATE INDEX IF NOT EXISTS idx_codex_entry_links_work_to
  ON public.codex_entry_links(work_id, to_entry_id);
CREATE INDEX IF NOT EXISTS idx_codex_entry_links_work_type
  ON public.codex_entry_links(work_id, link_type);

DROP TRIGGER IF EXISTS codex_entry_links_set_updated_at ON public.codex_entry_links;
CREATE TRIGGER codex_entry_links_set_updated_at
  BEFORE UPDATE ON public.codex_entry_links
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at_timestamp();

ALTER TABLE public.codex_entry_links ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS codex_entry_links_access_owned_works ON public.codex_entry_links;
CREATE POLICY codex_entry_links_access_owned_works
  ON public.codex_entry_links
  FOR ALL
  USING (
    EXISTS (
      SELECT 1
      FROM public.works
      WHERE works.id = codex_entry_links.work_id
        AND works.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.works
      WHERE works.id = codex_entry_links.work_id
        AND works.user_id = auth.uid()
    )
  );

-- Backfill existing character_relations into unified links (best-effort; idempotent via UNIQUE)
INSERT INTO public.codex_entry_links (
  work_id,
  from_entry_id,
  to_entry_id,
  link_type,
  description,
  start_episode,
  end_episode,
  source
)
SELECT
  work_id,
  character_a_id,
  character_b_id,
  relation_type,
  description,
  start_episode,
  end_episode,
  'author'
FROM public.character_relations
ON CONFLICT (work_id, from_entry_id, to_entry_id, link_type) DO NOTHING;
```

**Step 2: Apply migration**

Run:
```bash
pnpm db:migrate
```

Expected: Migration applies successfully.

**Step 3: Generate updated Supabase types**

Run:
```bash
pnpm db:generate
```

Expected: `src/core/types/supabase.generated.ts` includes `codex_entry_links`.

**Step 4: Commit**

Run:
```bash
git add supabase/migrations/20260302130000_rev38_codex_entry_links.sql src/core/types/supabase.generated.ts
git commit -m "db(codex): add codex_entry_links with RLS and backfill"
```

---

## Task 2: Add Core Types + Zod Schemas For Links + AI Suggestion Payload

**Files:**
- Modify: `src/core/types/codex.ts`
- Test: `src/core/types/codex.test.ts`

**Step 1: Write failing tests**

Add tests in `src/core/types/codex.test.ts`:
- parsing a `codex_entry_links` record schema
- validating input schemas for create/update/list/delete
- validating `new_relation` suggestion payload format (from/to/linkType/optional range)

Expected: FAIL (schemas/types do not exist yet).

**Step 2: Run tests**

Run:
```bash
pnpm test src/core/types/codex.test.ts
```

Expected: FAIL with missing exports.

**Step 3: Implement schemas/types**

In `src/core/types/codex.ts`, add:
- `codexEntryLinkRecordSchema`
- `CodexEntryLink` interface
- Input schemas:
  - `listCodexEntryLinksInputSchema` (by `workId`, optional `entryId`, optional `direction`)
  - `createCodexEntryLinkInputSchema`
  - `updateCodexEntryLinkInputSchema`
  - `deleteCodexEntryLinkInputSchema`
- Suggestion payload schema:
  - `codexNewRelationSuggestionDataSchema` (toEntryId, linkType, description?, startEpisode?, endEpisode?)

**Step 4: Re-run tests**

Run:
```bash
pnpm test src/core/types/codex.test.ts
```

Expected: PASS.

**Step 5: Commit**

Run:
```bash
git add src/core/types/codex.ts src/core/types/codex.test.ts
git commit -m "feat(codex): add entry link types and suggestion payload schemas"
```

---

## Task 3: Add Data Repository For `codex_entry_links`

**Files:**
- Create: `src/features/codex/data/codex-entry-links-repository.ts`
- Test: `src/features/codex/data/codex-entry-links-repository.test.ts`

**Step 1: Write failing repository tests**

Create `src/features/codex/data/codex-entry-links-repository.test.ts` focusing on:
- mapping/parsing behavior via Zod (invalid record should throw `RepositoryError`)
- `listLinksForWork` ordering and filters (mock Supabase client)

Expected: FAIL (repo missing).

**Step 2: Run test**

Run:
```bash
pnpm test src/features/codex/data/codex-entry-links-repository.test.ts
```

Expected: FAIL.

**Step 3: Implement repository**

Create `src/features/codex/data/codex-entry-links-repository.ts` mirroring patterns in:
- `src/features/codex/data/character-relations-repository.ts`

Repository API (initial):
- `listLinksForWork(supabaseClient, workId, filters?: { entryId?: string; direction?: 'outgoing'|'incoming'|'both' })`
- `createLinkForWork(supabaseClient, workId, input)`
- `updateLinkForWork(supabaseClient, workId, linkId, input)`
- `deleteLinkForWork(supabaseClient, workId, linkId)`

**Step 4: Re-run tests**

Run:
```bash
pnpm test src/features/codex/data/codex-entry-links-repository.test.ts
```

Expected: PASS.

**Step 5: Commit**

Run:
```bash
git add src/features/codex/data/codex-entry-links-repository.ts src/features/codex/data/codex-entry-links-repository.test.ts
git commit -m "feat(codex): add codex entry links repository"
```

---

## Task 4: Add Services For Links CRUD (New Service File)

**Files:**
- Create: `src/features/codex/services/codex-links-service.ts`
- Test: `src/features/codex/services/codex-links-service.test.ts`

**Step 1: Write failing service tests**

Create `src/features/codex/services/codex-links-service.test.ts` (fake repositories via `vi.fn()`):
- create link rejects `from == to`
- create link validates both entries exist and belong to work (via `codexRepository.getCodexEntryByIdForWork`)
- create link allows cross-category (no character-only restriction)
- update validates episode range (start <= end when both present)
- list returns outgoing/incoming/both for entry

Expected: FAIL (service missing).

**Step 2: Run tests**

Run:
```bash
pnpm test src/features/codex/services/codex-links-service.test.ts
```

Expected: FAIL.

**Step 3: Implement service**

Create `src/features/codex/services/codex-links-service.ts` returning `ActionResult<...>` like `codex-service.ts`, and use `logger` on failures.

Exports (initial):
- `listCodexEntryLinksForWorkForUser`
- `createCodexEntryLinkForWorkForUser`
- `updateCodexEntryLinkForWorkForUser`
- `deleteCodexEntryLinkForWorkForUser`

**Step 4: Re-run tests**

Run:
```bash
pnpm test src/features/codex/services/codex-links-service.test.ts
```

Expected: PASS.

**Step 5: Commit**

Run:
```bash
git add src/features/codex/services/codex-links-service.ts src/features/codex/services/codex-links-service.test.ts
git commit -m "feat(codex): add codex links service"
```

---

## Task 5: Add Data + Service For `codex_suggestions` (Link Suggestions)

**Files:**
- Create: `src/features/codex/data/codex-suggestions-repository.ts`
- Create: `src/features/codex/services/codex-suggestions-service.ts`
- Test: `src/features/codex/services/codex-suggestions-service.test.ts`

**Step 1: Write failing tests**

In `src/features/codex/services/codex-suggestions-service.test.ts`:
- list pending `new_relation` suggestions for work
- approve suggestion:
  - validates suggestion exists + pending
  - validates `suggested_data` parses via `codexNewRelationSuggestionDataSchema`
  - creates link with `source='ai'` and `suggestion_id`
  - marks suggestion approved/resolved_at
- reject suggestion marks rejected/resolved_at
- modify suggestion updates `suggested_data` + marks modified/resolved_at (or pending until approve; choose one and keep consistent)

Expected: FAIL (service missing).

**Step 2: Run tests**

Run:
```bash
pnpm test src/features/codex/services/codex-suggestions-service.test.ts
```

Expected: FAIL.

**Step 3: Implement repository + service**

Repository responsibilities:
- list suggestions by work/status/type
- get suggestion by id
- update status/resolved_at/suggested_data

Service responsibilities:
- orchestrate list/approve/reject/modify flows
- enforce idempotency (if a suggestion is already resolved, return a typed NOT_FOUND/CONFLICT style error)

**Step 4: Re-run tests**

Run:
```bash
pnpm test src/features/codex/services/codex-suggestions-service.test.ts
```

Expected: PASS.

**Step 5: Commit**

Run:
```bash
git add src/features/codex/data/codex-suggestions-repository.ts src/features/codex/services/codex-suggestions-service.ts src/features/codex/services/codex-suggestions-service.test.ts
git commit -m "feat(codex): add link suggestion list/resolve service"
```

---

## Task 6: Wire Server Actions For Links + Suggestions

**Files:**
- Modify: `src/features/codex/actions.ts`
- Test: `src/features/codex/actions.test.ts`

**Step 1: Write failing actions tests**

Extend `src/features/codex/actions.test.ts`:
- new actions reject invalid input (Zod)
- new actions call the correct service functions

Expected: FAIL (new exports missing).

**Step 2: Run tests**

Run:
```bash
pnpm test src/features/codex/actions.test.ts
```

Expected: FAIL.

**Step 3: Implement actions**

In `src/features/codex/actions.ts`, add:
- `listCodexEntryLinksAction`
- `createCodexEntryLinkAction`
- `updateCodexEntryLinkAction`
- `deleteCodexEntryLinkAction`
- `listCodexLinkSuggestionsAction`
- `approveCodexLinkSuggestionAction`
- `rejectCodexLinkSuggestionAction`
- `modifyCodexLinkSuggestionAction`

Each action:
- validates input via new Zod schemas
- uses `createContextOrActionError()`
- returns standard `{ success, data } | { success:false, error:{code,message} }`

**Step 4: Re-run tests**

Run:
```bash
pnpm test src/features/codex/actions.test.ts
```

Expected: PASS.

**Step 5: Commit**

Run:
```bash
git add src/features/codex/actions.ts src/features/codex/actions.test.ts
git commit -m "feat(codex): add actions for links and link suggestions"
```

---

## Task 7: UI — Detail Panel Links Section + Link CRUD Modal

**Files:**
- Create: `src/features/codex/ui/components/codex-links-section.tsx`
- Create: `src/features/codex/ui/components/codex-link-modal.tsx`
- Modify: `src/features/codex/ui/components/character-detail-view.tsx`
- Modify: `src/features/codex/ui/components/world-detail-view.tsx`
- Modify: `src/features/codex/ui/components/codex-page-content.tsx`
- Test: `src/features/codex/ui/components/__tests__/codex-links-section.test.tsx`

**Step 1: Write failing UI tests**

Create `codex-links-section.test.tsx`:
- renders outgoing/incoming links with the same `link_type` label
- clicking a linked entry calls `onSelectEntry`
- add link flow calls server action and refreshes UI (mock actions module)

Expected: FAIL.

**Step 2: Run test**

Run:
```bash
pnpm test src/features/codex/ui/components/__tests__/codex-links-section.test.tsx
```

Expected: FAIL.

**Step 3: Implement components**

Implement:
- `CodexLinksSection`:
  - receives `entryId`, `workId`, `entries` (for name/category lookup), and fetched links data
  - shows outgoing/incoming lists
  - opens modal for create/edit
- `CodexLinkModal`:
  - search/select `toEntry` from existing entries
  - `link_type` is preset + free-input
  - optional description + episode range
  - calls `create/update/delete` actions

In `codex-page-content.tsx`:
- fetch links for selected entry when detail panel opens (similar to changelog fetching)
- pass links to detail view via `CodexLinksSection`

**Step 4: Re-run test**

Run:
```bash
pnpm test src/features/codex/ui/components/__tests__/codex-links-section.test.tsx
```

Expected: PASS.

**Step 5: Commit**

Run:
```bash
git add src/features/codex/ui/components/codex-links-section.tsx src/features/codex/ui/components/codex-link-modal.tsx src/features/codex/ui/components/character-detail-view.tsx src/features/codex/ui/components/world-detail-view.tsx src/features/codex/ui/components/codex-page-content.tsx src/features/codex/ui/components/__tests__/codex-links-section.test.tsx
git commit -m "feat(codex): show and manage entry links in detail panel"
```

---

## Task 8: UI — AI Link Suggestions Section + Approve/Reject/Modify

**Files:**
- Create: `src/features/codex/ui/components/codex-link-suggestions.tsx`
- Modify: `src/features/codex/ui/components/codex-page-content.tsx`
- Test: `src/features/codex/ui/components/__tests__/codex-link-suggestions.test.tsx`

**Step 1: Write failing tests**

Create `codex-link-suggestions.test.tsx`:
- renders pending suggestions list
- approve calls `approveCodexLinkSuggestionAction` and removes item from list
- reject calls `rejectCodexLinkSuggestionAction`
- modify opens modal prefilled with suggested_data, then approve

Expected: FAIL.

**Step 2: Run tests**

Run:
```bash
pnpm test src/features/codex/ui/components/__tests__/codex-link-suggestions.test.tsx
```

Expected: FAIL.

**Step 3: Implement UI**

In `codex-page-content.tsx`:
- fetch pending link suggestions on mount (or when `workId` changes)
- render `CodexLinkSuggestions` section above main content

In `codex-link-suggestions.tsx`:
- use existing Toast patterns
- ensure errors are shown and pending items are not silently dropped

**Step 4: Re-run tests**

Run:
```bash
pnpm test src/features/codex/ui/components/__tests__/codex-link-suggestions.test.tsx
```

Expected: PASS.

**Step 5: Commit**

Run:
```bash
git add src/features/codex/ui/components/codex-link-suggestions.tsx src/features/codex/ui/components/codex-page-content.tsx src/features/codex/ui/components/__tests__/codex-link-suggestions.test.tsx
git commit -m "feat(codex): add AI link suggestions approve/reject/modify UI"
```

---

## Task 9: Final Verification + Guardrails

**Files:**
- Modify (optional): `docs/plans/features/plan-rev-38-codex-card-ui-and-modals-frontend.md` (note scope expansion + link design pointer)

**Step 1: Run full verification**

Run:
```bash
pnpm typecheck && pnpm lint && pnpm test
```

Expected: All pass.

**Step 2: Manual smoke**

1) `/codex` → select work  
2) Select an entry → detail panel opens  
3) Add link (entry → entry) and confirm it shows on both sides (incoming/outgoing)  
4) Approve/reject an AI link suggestion and confirm status updates + link created on approve  

**Step 3: Commit plan doc update (if any)**

Run:
```bash
git add docs/plans/features/plan-rev-38-codex-card-ui-and-modals-frontend.md
git commit -m "docs(rev-38): note unified entry links scope and design doc"
```

**Step 4: Completion note in Linear**

Post a Done comment with commands + results + notable edge cases.

---

## Open Questions (Must Resolve Before/While Implementing)

1. Protagonist “wide card” UX: once links exist, do we keep the current heuristic, or introduce a dedicated “pin main character” concept? (Not required for link CRUD itself.)
2. Suggestion modify semantics: `modified` is “resolved” immediately or only after an approve step? (Recommend: modify opens edit, then approve; final state becomes `approved` with modified payload stored for audit.)

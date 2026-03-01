# Performance Fix Plan

> Status: **Draft**
> Priority: HIGH — Findings 1-3 directly impact editor typing responsiveness and database write load

---

## Summary

Seven performance findings were investigated and validated against the codebase. All are confirmed valid.
This plan addresses each with targeted, minimal fixes ordered by impact.

---

## Finding 1 — Timer Hooks Re-render Entire Editor (HIGH)

**Root cause:** `useWritingTimer` (`use-writing-timer.ts:51`) and `usePomodoro` (`use-pomodoro.ts:151`) call `setState` every 1 second. Both hooks live in `EditorPageContent` (868-line client component), re-rendering the full tree including Tiptap, sidebars, and DnD list every second.

**Evidence:**
- `use-writing-timer.ts:51-53`: `setElapsedSeconds(prev => prev + 1)` in 1s interval
- `use-pomodoro.ts:151-158`: `setRemainingSeconds(prev => prev - 1)` in 1s interval
- `editor-page-content.tsx:193,198`: Both hooks instantiated at component root

**Fix:**

### 1a. Writing timer: switch to ref-based accumulation
`elapsedSeconds` is never rendered on screen — it's only consumed via `consumeDelta()` for autosave payloads. Replace `useState` with `useRef` for the accumulator so tick updates don't trigger re-renders.

**Files:** `src/features/editor/ui/hooks/use-writing-timer.ts`

```
Before: const [elapsedSeconds, setElapsedSeconds] = useState(initialSeconds);
         setInterval(() => { setElapsedSeconds(prev => prev + 1); ... }, 1_000);

After:   const elapsedRef = useRef(initialSeconds);
         setInterval(() => { elapsedRef.current += 1; deltaRef.current += 1; }, 1_000);
```

- Remove `elapsedSeconds` from the return type (nothing consumes it).
- `consumeDelta()` already uses a ref; no change needed.

### 1b. Pomodoro timer: isolate into a dedicated component
`remainingSeconds` IS rendered (in EditorFooter). Extract the pomodoro display into a self-contained `<PomodoroTimerDisplay>` component that owns its own `usePomodoro()` call, so the 1s re-renders are scoped to just the footer timer display, not the entire editor tree.

**Files:**
- `src/features/editor/ui/components/editor-footer.tsx` — accept a `renderPomodoro` slot or move pomodoro ownership here
- `src/features/editor/ui/components/editor-page-content.tsx` — remove pomodoro state from root; pass only callbacks/settings to footer

**Approach:** Lift `usePomodoro()` down into `EditorFooter` (or a child wrapper). EditorPageContent only needs the phase-change notification, which can be communicated via a callback ref or event.

---

## Finding 2 — Episode Lists Include Full Content (HIGH)

**Root cause:** `listEpisodesByWorkForUser` uses `.select("*")` (`episodes-repository.ts:183-186`), fetching `content_json` and `content_text` for every episode. These large payloads are serialized from server to client in two places where only metadata is needed.

**Evidence:**
- `episodes-repository.ts:183`: `.select("*")` — no column filtering
- `episode.ts:173-174`: `Episode` type includes `contentJson` and `contentText`
- `app/(auth)/works/[workId]/page.tsx:57`: Full episodes passed to `EpisodesPageContent` (list page)
- `app/(auth-editor)/editor/[workId]/[episodeId]/page.tsx:54`: Full episodes passed to sidebar

**Fix:**

### 2a. Create a lightweight `EpisodeSummary` type
Add a type that excludes content fields — only: `id`, `workId`, `episodeNumber`, `episodeType`, `title`, `charCount`, `charCountWithSpaces`, `status`, `writingTimeSeconds`, `version`, `createdAt`, `updatedAt`.

**File:** `src/core/types/episode.ts`

### 2b. Add a `listEpisodeSummariesByWorkForUser` repository method
Use `.select("id, work_id, episode_number, episode_type, title, char_count, char_count_with_spaces, status, writing_time_seconds, version, last_snapshot_at, created_at, updated_at")` — explicitly exclude `content_json` and `content_text`.

**File:** `src/features/works/data/episodes-repository.ts`

### 2c. Add a corresponding service method and use it in pages
Replace `listEpisodesForWorkForUser` calls with the summary variant in:
- `app/(auth)/works/[workId]/page.tsx`
- `app/(auth-editor)/editor/[workId]/[episodeId]/page.tsx`

Keep the full `listEpisodesByWorkForUser` available for cases that actually need content.

### 2d. Update `EpisodeSidebar` and `EpisodesPageContent` prop types
Change from `Episode[]` to `EpisodeSummary[]`.

**Files:**
- `src/features/editor/ui/components/editor-page-content.tsx`
- `src/features/editor/ui/components/episode-sidebar.tsx`
- `src/features/works/ui/components/episodes-page-content.tsx`

---

## Finding 3 — Autosave at 10s + Snapshot on Autosave (HIGH)

**Root cause:** `AUTOSAVE_DEBOUNCE_MS = 10_000` (10s) contradicts the project policy of 30s. Autosave also passes a snapshot trigger (`"autosave"`), creating version snapshots on every autosave — the policy says autosave should be PATCH-only with no snapshots.

**Evidence:**
- `src/features/editor/types.ts:160`: `AUTOSAVE_DEBOUNCE_MS = 10_000`
- `docs/RELIABILITY.md:50`: Policy says 30-second debounce
- `CLAUDE.md`: "PATCH only — no version snapshot on autosave"
- `use-autosave.ts:131-133`: `executeSave("autosave")` passes snapshot trigger
- `use-autosave.ts:113`: `createSnapshotFnRef.current?.(snapshotTrigger)` executes for "autosave"

**Fix:**

### 3a. Align debounce constant to policy
Change `AUTOSAVE_DEBOUNCE_MS` from `10_000` to `30_000`.

**File:** `src/features/editor/types.ts:160`

### 3b. Stop creating snapshots on autosave
Change `executeSave("autosave")` to `executeSave(null)` in the debounce callback. Only manual saves should trigger snapshots.

**File:** `src/features/editor/ui/hooks/use-autosave.ts:133`

```
Before: void executeSave("autosave");
After:  void executeSave(null);
```

Manual save (`triggerManualSave`) already correctly passes `"manual"` — no change needed there.

---

## Finding 4 — Duplicated Auth Checks (MEDIUM-HIGH)

**Root cause:** Protected requests are auth-checked in 3 places: proxy.ts, route group layout, and page component. Each call creates a new Supabase client and calls `auth.getUser()`.

**Evidence:**
- `proxy.ts:47-50`: `supabaseClient.auth.getUser()` for all `/works`, `/editor`, etc.
- `app/(auth)/layout.tsx:14`: `await requireAuth()`
- `app/(auth-editor)/layout.tsx:14`: `await requireAuth()`
- `app/(auth)/works/page.tsx:13`, `app/(auth-editor)/editor/.../page.tsx:29-31`: `requireAuth()` again

**Fix:**

### 4a. Remove `requireAuth()` from layouts
The proxy already guards all protected routes. Layouts don't use the user object — they only redirect. Since proxy handles the redirect, the layout checks are pure overhead.

**Files:**
- `app/(auth)/layout.tsx` — remove the try/catch `requireAuth()` block
- `app/(auth-editor)/layout.tsx` — remove the try/catch `requireAuth()` block

Pages still call `requireAuth()` because they need the `user` object for data fetching. This is correct and should stay. The result: auth checked in proxy (redirect) + page (user resolution) = 2 calls instead of 3-4.

### 4b. (Optional, future) Cache user resolution per request
Use `React.cache()` or `next/headers`-based dedup to ensure `requireAuth()` returns the same promise within a single request lifecycle. This would make the page-level call essentially free if the proxy already resolved it. Defer to a separate ticket.

---

## Finding 5 — Repeated Work Lookups in Service Composition (MEDIUM)

**Root cause:** Service functions like `listEpisodesForWorkForUser` and `getEpisodeForWorkForUser` each internally call `loadActiveWorkForUser`. When the editor page calls both plus `getWorkForUser` in parallel, the same work is fetched 3 times.

**Evidence:**
- `app/(auth-editor)/editor/.../page.tsx:35-38`: 3 parallel calls
- `works-service.ts:337`: `listEpisodesForWorkForUser` → `loadActiveWorkForUser`
- `works-service.ts:381`: `getEpisodeForWorkForUser` → `loadActiveWorkForUser`

**Fix:**

### 5a. Cache `loadActiveWorkForUser` with `React.cache`
Wrap the work repository call in `React.cache()` so identical queries within the same request are deduplicated automatically.

**File:** `src/features/works/services/works-service.ts`

```typescript
import { cache } from "react";

const cachedLoadActiveWorkForUser = cache(
  async (workId: string, context: WorksServiceContext) => {
    // ... existing loadActiveWorkForUser body
  }
);
```

This is the minimal change — all 3 calls resolve to the same promise/result within a single RSC render pass.

---

## Finding 6 — Marketing Page as Client Component with Inline Fonts (MEDIUM)

**Root cause:** The entire landing page (`app/(marketing)/page.tsx`) is `'use client'` with 843 lines. It uses `dangerouslySetInnerHTML` to inject a `<style>` block containing `@import url(...)` for Google Fonts — duplicating fonts already loaded via `next/font/google` in the root layout.

**Evidence:**
- `app/(marketing)/page.tsx:1`: `'use client'`
- `app/(marketing)/page.tsx:149-150`: Inline `@import url(...)` for fonts
- `app/layout.tsx:4-81`: Same fonts already configured via `next/font/google`

**Fix:**

### 6a. Remove the inline font `@import`
The root layout already loads Noto Sans KR, Noto Serif KR, Libre Bodoni, and JetBrains Mono via `next/font/google`. Delete the `@import` line from the inline style block and use the CSS variables from the root layout instead.

**File:** `app/(marketing)/page.tsx:150`

### 6b. Convert to Server Component (separate follow-up)
The page only uses `useState` for: `mobNav` (mobile nav toggle), `scrolled` (scroll state), `annual` (pricing toggle). These can be extracted into small client islands:
- `<MobileNav>` — client component for hamburger menu
- `<ScrollAwareNav>` — client component for nav backdrop
- `<PricingToggle>` — client component for annual/monthly switch

The rest (hero, features, codex demo, contradictions, genre, footer) is all static content that should be server-rendered. This is a larger refactor — log as a separate ticket.

---

## Finding 7 — Font Loading in Root Layout (MEDIUM)

**Root cause:** Root layout loads 11 Google fonts globally. Most (Nanum Myeongjo, Nanum Gothic, Gowun Batang, Gowun Dodum, IBM Plex Sans KR, Gothic A1, Song Myung) are editor-specific fonts only needed on the editor page.

**Evidence:**
- `app/layout.tsx:4-81`: 11 font imports, all applied as CSS variable classes on `<body>`
- Only 4 are used site-wide: Noto Sans KR, Noto Serif KR, Libre Bodoni, JetBrains Mono

**Fix (defer):**

### 7a. Move editor-only fonts to the editor layout
Move the 7 editor-specific font declarations from `app/layout.tsx` to `app/(auth-editor)/layout.tsx` so they're only loaded when visiting the editor.

**Files:**
- `app/layout.tsx` — keep only 4 core fonts
- `app/(auth-editor)/layout.tsx` — add 7 editor fonts, apply CSS variables to layout wrapper

**Note:** This requires verifying that `next/font/google` works correctly in nested layouts, not just root. Test thoroughly.

---

## Execution Order

| Step | Finding | Effort | Risk |
|------|---------|--------|------|
| 1 | F3: Fix autosave debounce + remove snapshot | XS | Low — constant change + one-line fix |
| 2 | F1a: Writing timer to ref | S | Low — internal hook refactor |
| 3 | F6a: Remove inline font import | XS | Low — delete one line |
| 4 | F2: Episode summary type + select | M | Low — additive change, no behavior change |
| 5 | F4a: Remove layout auth checks | S | Low — proxy already guards routes |
| 6 | F5a: Cache loadActiveWorkForUser | S | Low — React.cache is request-scoped |
| 7 | F1b: Isolate pomodoro into footer | M | Medium — component restructure |
| 8 | F6b: Convert marketing to RSC | L | Medium — needs island extraction |
| 9 | F7a: Move editor fonts to editor layout | M | Medium — needs layout testing |

---

## Decision Log

| Date | Decision | Rationale |
|------|----------|-----------|
| 2026-03-01 | All 7 findings confirmed valid | Code evidence matches each claim |
| 2026-03-01 | Prioritize F3 > F1a > F6a first | Smallest effort, highest certainty, lowest risk |
| 2026-03-01 | Defer F6b and F7 to separate tickets | Larger scope, moderate risk, needs isolated testing |

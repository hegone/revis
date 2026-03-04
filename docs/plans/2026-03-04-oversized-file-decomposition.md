# Oversized File Decomposition Plan

**Status:** Complete  
**Author:** Agent  
**Created:** 2026-03-04  
**Last Updated:** 2026-03-04  
**Linear:** N/A  
**Related Spec:** `docs/ARCHITECTURE.md`, `docs/GOLDEN_PRINCIPLES.md`

## Goal

Decompose four high-friction oversized files into responsibility-based modules while preserving existing behavior, API signatures, route boundaries, and UX.

## Context

The current files combine multiple concerns and have become extension hotspots:
- `src/features/editor/ui/components/editor-page-content.tsx`
- `src/features/works/services/works-service.ts`
- `src/features/codex/services/codex-service.ts`
- `app/(marketing)/page.tsx`

This refactor reduces maintenance risk and duplication pressure by giving each concern a clear owner.

## Non-Goals

- No feature additions
- No route/API contract changes
- No schema/migration changes
- No visual redesign beyond behavior-preserving component extraction

## Approach

- Keep public import surfaces stable (`works-service.ts`, `codex-service.ts`, route page component exports).
- Extract by responsibility (guards/errors/read/write/orchestration/presentational sections), not by arbitrary line blocks.
- Preserve all existing runtime flows and server action boundaries.
- Validate via `pnpm typecheck`, `pnpm lint`, and `pnpm test`.

## Steps

1. [x] **Prepare decomposition map and stable API surfaces**
   - Affected files/packages: `src/features/works/services`, `src/features/codex/services`, `src/features/editor/ui/components`, `app/(marketing)`
   - Acceptance: explicit seam map for each target file and no ambiguous owner names
   - Completed: 2026-03-04

2. [x] **Decompose works service by responsibility**
   - Affected files/packages: `src/features/works/services/*`
   - Acceptance: `works-service.ts` is thin and exports unchanged public service functions
   - Completed: 2026-03-04

3. [x] **Decompose codex service by responsibility**
   - Affected files/packages: `src/features/codex/services/*`
   - Acceptance: `codex-service.ts` is thin and exports unchanged public service functions
   - Completed: 2026-03-04

4. [x] **Decompose editor page content by orchestration vs UI sections**
   - Affected files/packages: `src/features/editor/ui/components/*`
   - Acceptance: extracted modules have focused ownership (dialogs/sections/hooks) and page behavior remains unchanged
   - Completed: 2026-03-04

5. [x] **Decompose marketing landing page sections and static content owners**
   - Affected files/packages: `app/(marketing)/*`
   - Acceptance: repeated static content/style constants are extracted to obvious owners and page output remains unchanged
   - Completed: 2026-03-04

6. [x] **Run verification and slop gate**
   - Affected files/packages: repository-wide checks
   - Acceptance: `pnpm typecheck`, `pnpm lint`, `pnpm test` green; no new duplicate-owner patterns introduced in touched scope
   - Completed: 2026-03-04

## Acceptance Criteria (Overall)

- [x] Public service function signatures remain unchanged
- [x] Route/page exports remain unchanged
- [x] Behavior remains unchanged except explicitly documented bug fixes (if any)
- [x] `pnpm typecheck` passes
- [x] `pnpm lint` passes
- [x] `pnpm test` passes
- [x] No new `docs/GOLDEN_PRINCIPLES.md` violations in changed code

## Decision Log

| Date       | Decision | Rationale |
|------------|----------|-----------|
| 2026-03-04 | Keep top-level service files as compatibility export surfaces | Avoid import churn across actions/routes/tests while splitting internals by responsibility |
| 2026-03-04 | Extract editor and marketing by explicit ownership seams first (dialogs, sections, static content, hook state slices) | Lower behavior risk versus deep control-flow rewrites |

## Risks & Open Questions

- Refactor touches broad UI/service surfaces; mitigation is stable-step extraction + full verification suite.

## Rollback Plan

Revert each decomposition step file-by-file if a regression appears, preserving the old single-file implementation until a safer seam is identified.

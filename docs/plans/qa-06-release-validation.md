# QA-06: Release Validation Checklist

Post-merge quality gate for episodes 01-06 changes (CSP cleanup, editor state management, prologue formatting).

---

## A. Episode 0 Prologue Consistency (9 checkpoints)

All episode 0 instances must display "프롤로그" instead of "0화".

| # | Location | Component | File |
|---|----------|-----------|------|
| 1 | Works episode list (delete dialog) | `EpisodeList` | `works/ui/components/episode-list.tsx` |
| 2 | Works episode row (number column) | `SortableEpisodeRow` | `works/ui/components/sortable-episode-row.tsx` |
| 3 | Works episode row (title fallback) | `SortableEpisodeRow` | `works/ui/components/sortable-episode-row.tsx` |
| 4 | Works drag overlay | `EpisodeRowDragOverlay` | `works/ui/components/episode-row-drag-overlay.tsx` |
| 5 | Editor title bar (episode badge) | `EditorTitleBar` | `editor/ui/components/editor-title-bar.tsx` |
| 6 | Editor title bar (title fallback) | `EditorTitleBar` | `editor/ui/components/editor-title-bar.tsx` |
| 7 | Editor sidebar (delete dialog) | `EpisodeSidebar` | `editor/ui/components/episode-sidebar.tsx` |
| 8 | Editor drag overlay | `EpisodeDragOverlay` | `editor/ui/components/episode-drag-overlay.tsx` |
| 9 | Editor sidebar item (title fallback) | `SortableEpisodeItem` | `editor/ui/components/sortable-episode-item.tsx` |

**Additional:** Download filename (`editor-page-content.tsx`), sort fallback title (`episode-sort.ts`), all codex displays (already handled in prior PR).

**Test:** Create a work with episode 0, verify all 9 locations show "프롤로그".

---

## B. Editor Core Flows (8 scenarios)

| # | Scenario | Expected Behavior |
|---|----------|-------------------|
| 1 | Title rename (success) | Input appears on click, commits on Enter, sidebar updates |
| 2 | Title rename (cancel) | Escape reverts to original title, no server call |
| 3 | Status change | Dropdown selection updates badge, fires server action |
| 4 | Episode delete | Confirmation dialog shows, episode removed from sidebar |
| 5 | Episode reorder (drag) | Drag handle moves episode, numbers update |
| 6 | Autosave | Content saved 30s after last keystroke, save indicator shown |
| 7 | Fire-and-forget exit save | Navigating away triggers save without blocking |
| 8 | Rollback after partial success | If rename succeeds on server but sidebar update fails, sidebar state remains consistent |

---

## C. CSP + Analytics (3 checks)

| # | Check | How to Verify |
|---|-------|---------------|
| 1 | Analytics script loads | Network tab shows `/_vercel/insights/script.js` loading |
| 2 | SpeedInsights beacons fire | Network tab shows `/_vercel/speed-insights/vitals` requests |
| 3 | No CSP console errors | Browser console has no `Content-Security-Policy` violation messages |

---

## Automated Verification

```bash
pnpm typecheck && pnpm lint && pnpm test
```

All formatter tests in `src/core/utils/episode-format.test.ts` must pass.
Regression tests in `editor-title-bar.test.tsx` and `episode-sort.test.ts` must pass.

# Codex UX Overhaul — Notion-Style Inline Editing

> REV-39 · 2026-03-02 · Approach A: Page-Based Architecture

## Problem

The current Codex UI is built as a modal-form CRUD admin panel. Editing any
field requires 4+ steps (click card → wait for sidebar → click edit → fill modal
→ submit). For writers managing 200+ entries, this is unacceptably slow.

Key pain points:
- No inline editing — view and edit are completely separate
- Only grid/list views — no table view for bulk operations
- Relations/links buried deep in detail panel
- No loading states — sidebar content pops in after async fetch
- No templates — blank form every time

## Decision

**Kill all modals. Every entry becomes a full page. Everything is inline-editable.**

Rejected alternatives:
- **Enhanced Sidebar** (Approach B): Makes sidebar editable but 340–560px is too
  cramped for editing long text fields (personality, description, speech samples).
- **Hybrid** (Approach C): Read-only sidebar + full page adds two components to
  maintain and still requires two clicks to edit.

## Architecture

### URL Structure

```
/codex/[workId]                    → Entry list (grid/list/table views)
/codex/[workId]/[entryId]          → Full entry page (inline editable)
/codex/[workId]/new?category=...   → New entry page (blank, auto-focused)
```

### Navigation Flow

**List page** (`/codex/[workId]`):
- Header: tabs (All/Characters/World), search + quick-jump, view mode toggle
  (grid/list/table), filters, "+ 새 설정" button
- Clicking any entry navigates to `/codex/[workId]/[entryId]`
- "+" button opens a small inline category popover → template picker → navigates
  to new entry page

**Entry page** (`/codex/[workId]/[entryId]`):
- Full-width content area
- Back button → returns to list
- Breadcrumb: `코덱스 > [entry name]`
- All sections inline-editable, auto-save with debounce
- Delete: inline confirmation bar (not modal) + 3-second undo toast

### Components Removed

| Component | Replaced By |
|-----------|-------------|
| `CodexCreateModal` | Inline creation: category popover → template picker → new entry page |
| `CodexEditModal` | Inline editing on entry page |
| `CodexDeleteModal` | Inline confirmation bar + undo toast |
| `CodexDetailPanel` | Entry page route (`/codex/[workId]/[entryId]`) |
| `CharacterDetailView` | Unified `CodexEntryPage` (editable) |
| `WorldDetailView` | Unified `CodexEntryPage` (editable) |

### Components Kept / Evolved

| Component | Change |
|-----------|--------|
| `CodexHeader` | Add table view toggle |
| `CharacterCardGrid` | Keep as grid view |
| `WorldEntryList` | Merge into unified list (all categories) |
| `EntryLinksSection` | Move to entry page |
| `LinkSuggestionsSection` | Move to entry page |
| `GradeBadge`, `CategoryIcon` | Keep as-is |

## Entry Page — Inline Editing

### Layout

```
┌─────────────────────────────────────────────────┐
│ ← 코덱스    [상태: 확정 ▾]    [삭제]            │
├─────────────────────────────────────────────────┤
│  [📝] 캐릭터                                     │
│                                                 │
│  강해린                                          │  ← click → input
│  ─────────                                      │
│  등급: [A ▾]     등장: [1]화 ~ [150]화           │  ← inline pickers
│                                                 │
│  ▸ 설명                                          │  ← collapsible
│    "천재 검사로 불리는 주인공의 라이벌..."          │    click → textarea
│                                                 │
│  ▸ 외모                                          │
│  ▸ 성격                                          │
│  ▸ 대사 샘플                                      │
│    [+ 대사 추가]                                  │
│  ▸ 스킬                                          │
│    [검술 S급] [마력 감지] [+ 추가]                 │
│  ▸ 연결 (3)                                      │
│    [+ 연결 추가]                                  │
│  ▸ 등급 변화                                      │  ← read-only timeline
│  ▸ 변경 이력 (12)                                 │
└─────────────────────────────────────────────────┘
```

### Click-to-Edit Behavior

1. All text fields display as plain text by default
2. Click → transforms to input/textarea with subtle border
3. Click away or `Enter` (single-line) / `Cmd+Enter` (multi-line) → auto-saves
4. `Escape` → reverts to original value
5. Saving shows brief checkmark; error shows inline red text

### Field Type Mapping

| Field | Display | Edit Mode |
|-------|---------|-----------|
| Name | `<h1>` text | `<input>` auto-focused |
| Grade | Badge chip | Dropdown picker |
| Status | Badge chip | Toggle (draft/confirmed) |
| Episode range | `1화 ~ 150화` | Two number inputs inline |
| Description / Appearance / Personality | Paragraph text | Auto-resizing `<textarea>` |
| Speech samples | Quoted list | Editable list with add/remove |
| Skills | Pill badges | PillInput component |
| Links | Clickable rows | EntryLinksSection (current) |

### Auto-Save

- Debounced 1 second after last keystroke
- No "Submit" button anywhere
- Status indicator in breadcrumb bar: "저장됨" / "저장 중..." / "오류"
- Optimistic UI: field value updates immediately, reverts on error

### Collapsible Sections

- All sections default open on first visit
- Collapse state saved per-user in `localStorage`
- Toggle with `▸` / `▾` icon click

## Table View

### Layout

```
┌──────┬──────┬────┬──────┬──────┬───────┬────────┬──────┬───────────┐
│  ☐   │ 이름  │ 유형 │ 등급  │ 상태  │ 등장회차 │ 연결 수 │ 스킬  │ 설명 (축약) │
├──────┼──────┼────┼──────┼──────┼───────┼────────┼──────┼───────────┤
│  ☐   │ 강해린│캐릭터│ [A▾] │ 확정● │ 1–150  │ 3      │ [pills]│ 천재 검사...│
│  ☐   │ 검술학원│장소 │ [B▾] │ 초안○ │ 10–80  │ 2      │ —     │ 대륙 최고..│
│  +   │ 새 항목 입력...                                             │
└──────┴──────┴────┴──────┴──────┴───────┴────────┴──────┴───────────┘

Selected: 2    [상태 변경 ▾]  [삭제]     ← bulk action bar (floating bottom)
```

### Editable Cells

| Column | Editable | Edit UX |
|--------|----------|---------|
| Name | Double-click → inline input | Single-click navigates to entry page |
| Category | Read-only | Icon + label |
| Grade | Click → dropdown picker | Instant save |
| Status | Click → toggle | Instant save |
| Episode range | Click → two mini inputs | Blur saves |
| Description | Click → expandable textarea | Cell grows vertically, auto-saves on blur |
| Skills | Click → pill input | Same as entry page |
| Link count | Read-only | Click navigates to entry page links section |

### Bulk Actions

Checkbox selection enables a floating action bar at bottom:
- "상태 변경" — set all selected to draft/confirmed
- "삭제" — delete with confirmation showing count
- Select all with header checkbox

### Inline Create

Last row is always an "add" row. Type a name → press Enter → creates entry as
draft. Category defaults to last-used.

### Sorting

Click column headers to sort ascending/descending. Shift+click for multi-column
sort. Visual indicator (▲/▼) on sorted column.

## Creation Flow (No Modal)

### From Grid/List View

1. Click "+" button → category popover (7 icons in a row)
2. Pick category → template picker appears below:
   - "빈 항목" (blank — always first)
   - Category-specific templates (e.g., "주인공 템플릿", "조연 템플릿")
3. Pick template → navigates to `/codex/[workId]/new?category=character`
4. New entry page loads with pre-filled fields (or blank), name auto-focused
5. Auto-saved as draft on first keystroke

### From Table View

1. Click "+" row at bottom → new row appears
2. Type name, press Tab → move to next cell
3. Category defaults to last-used (or pick from inline dropdown)
4. Entry auto-created as draft on first keystroke

### Built-in Templates (MVP)

**Character:**
- 빈 캐릭터 (blank)
- 주인공 템플릿 (grade: A, status: confirmed, sections pre-labeled)
- 조연 템플릿 (grade: C)

**World (all categories):**
- 빈 항목 (blank)

User-created templates: deferred to future.

## Deletion Flow (No Modal)

1. Click "삭제" on entry page → inline red confirmation bar appears:
   > "정말 삭제하시겠습니까? 변경 이력 12건, 연결 3건이 함께 삭제됩니다."
   > [취소] [삭제]
2. On confirm → entry deleted, navigate to list, 3-second undo toast
3. Table bulk delete: same confirmation bar at bottom with count

## Loading & Performance

### Entry Page

- Server Component fetches entry + changelog + links in parallel on server
- `loading.tsx` skeleton with shimmer for each section
- Next.js `<Link prefetch>` on cards/rows — hover prefetches entry page data

### Auto-Save

- Optimistic UI: field updates immediately
- Server action fires in background (debounced 1s)
- Status indicator: "저장 중..." → "저장됨" ✓ → fades after 2s
- On error: field reverts, red inline error text

### List Page

- Grid/List: Server Component (current pattern)
- Table: initial Server Component, subsequent sorts/filters client-side

## Deferred (Out of Scope)

- Command palette (`Cmd+K` for all actions)
- User-created templates
- Saved/named filter views
- Compound filters (AND/OR groups)
- Peek mode (Alt+click for sidebar preview)
- Mobile-specific UX (swipe, bottom sheets)
- Drag-and-drop reordering
- Board/Timeline/Calendar views
- Real-time collaboration

## Success Criteria

1. Editing any field takes ≤ 2 actions (click + type/select)
2. Creating a new entry takes ≤ 4 actions (click + → category → template → name)
3. Table view supports 200+ entries without performance degradation
4. Zero modals in the codex feature
5. Auto-save reliability: ≥ 99.9% of edits persisted within 3 seconds
6. All existing tests updated or replaced

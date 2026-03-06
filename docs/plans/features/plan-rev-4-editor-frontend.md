# REV-4 에디터 프론트엔드 실행 계획

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Status:** Draft
**Author:** Agent
**Created:** 2026-02-28
**Last Updated:** 2026-02-28
**Linear:** REV-4 (parent), REV-33, REV-34, REV-35
**Related Spec:** `docs/design/revis-editor.jsx`, `docs/DESIGN.md`, `docs/ARCHITECTURE.md`
**Depends On:** `rev-4-editor-autosave-versioning-backend` branch (PR #5) must be merged to main

**Goal:** Implement the Tiptap-based web novel editor frontend with 30-second debounce autosave, real-time character counts, version history UI, 3-panel layout (episode sidebar + editor + assistant sidebar), episode status transitions, and focus mode.

**Architecture:** Server Component page fetches initial episode + episode list data via the service layer, then hands off to a Client Component orchestrator (`EditorPageContent`). All backend communication from the client uses `fetch()` to the Route Handler APIs (not Server Actions) because autosave is high-frequency. The editor lives in a separate route group `(auth-editor)` to avoid the AppShell layout.

**Tech Stack:** Tiptap 2 (ProseMirror), React 19, Tailwind CSS, Zod, Next.js 16 App Router

---

## Context

- Backend APIs (autosave PATCH, episode GET, versions GET/POST, rollback POST) are implemented in the `rev-4-editor-autosave-versioning-backend` branch — see `plan-rev-4-editor-autosave-and-versioning-backend.md`.
- DB schema (`episodes`, `episode_versions`) already exists.
- Works/episodes CRUD frontend (REV-3/REV-30/REV-31) is complete.
- Existing types: `Episode` (`src/core/types/episode.ts`), `EpisodeVersionMetadata` (`src/core/types/episode-version.ts` — on backend branch).
- Design reference: `docs/design/revis-editor.jsx` — comprehensive mockup with inline styles. Real implementation uses Tailwind + design tokens.
- The current editor page at `app/(auth)/editor/[workId]/[episodeId]/page.tsx` is a placeholder.

## Non-Goals

- AI-powered features (codex extraction, contradiction detection, proofreading) — right sidebar panels show **static placeholder data** only.
- Import/export (docx, hwp) — only TXT export is wired (matching design mockup).
- Multi-tab conflict resolution beyond optimistic concurrency check (already handled by `client_version` in backend).
- Dark mode.

## File Structure Overview

```
app/
├── (auth-editor)/                              # NEW route group — editor-specific layout
│   ├── layout.tsx                              # Auth check, no AppShell
│   └── editor/[workId]/[episodeId]/
│       └── page.tsx                            # Server Component — data fetch + render

src/features/editor/                            # NEW feature module
├── types.ts                                    # EditorSaveState, EditorConfig, etc.
├── ui/
│   ├── hooks/
│   │   ├── use-autosave.ts                     # 30s debounce autosave + save state machine
│   │   ├── use-editor-api.ts                   # fetch wrappers for all editor APIs
│   │   ├── use-writing-timer.ts                # Cumulative timer with pause/resume
│   │   └── use-local-backup.ts                 # localStorage crash recovery (60s interval)
│   └── components/
│       ├── editor-page-content.tsx              # Client Component orchestrator
│       ├── tiptap-editor.tsx                    # Tiptap wrapper (content editable area)
│       ├── editor-title-bar.tsx                 # Top bar: logo, panels, title, status, save
│       ├── editor-toolbar.tsx                   # Formatting toolbar
│       ├── editor-footer.tsx                    # Bottom bar: char count, progress, timer
│       ├── episode-sidebar.tsx                  # Left panel: episode navigation
│       ├── assistant-sidebar.tsx                # Right panel: codex/contradictions/foreshadow tabs
│       ├── status-dropdown.tsx                  # Episode status selector
│       ├── version-history-dropdown.tsx         # Version history with rollback
│       └── save-indicator.tsx                   # Save state display (saved/saving/error/dirty)
```

## Backend API Contracts (Reference)

All endpoints require auth. Base path: `/api/works/:workId/episodes/:episodeId`

| Method | Path | Body | Response (success) | Key Errors |
|--------|------|------|--------------------|------------|
| GET | `/` | — | `{ data: { episode } }` | 404 NOT_FOUND |
| PATCH | `/` | `{ content_json, content_text, writing_time_delta_seconds, client_version }` | `{ data: { saved_at, version } }` | 409 CONCURRENT_UPDATE, 404 NOT_FOUND |
| GET | `/versions` | — | `{ data: { versions: EpisodeVersionMetadata[] } }` | 404 NOT_FOUND |
| POST | `/versions` | `{ trigger: "manual" \| "analysis" }` | `{ data: { version } }` (201) | 400 INVALID_EPISODE_CONTENT |
| POST | `/rollback` | `{ target_version_no }` | `{ data: { restored_version_no, new_version } }` | 404 VERSION_NOT_FOUND, 409 CONCURRENT_UPDATE |

Error shape: `{ error: { code, message, details? } }`

---

## Steps

### Prerequisite: Merge Backend Branch

Before starting implementation, ensure `rev-4-editor-autosave-versioning-backend` (PR #5) is merged to main. This provides:
- `src/core/types/episode-version.ts`
- `src/core/utils/text-metrics.ts`
- `app/api/works/[workId]/episodes/[episodeId]/route.ts` (GET, PATCH)
- `app/api/works/[workId]/episodes/[episodeId]/versions/route.ts` (GET, POST)
- `app/api/works/[workId]/episodes/[episodeId]/rollback/route.ts` (POST)
- `src/features/works/services/episode-editor-service.ts`
- `src/features/works/services/episode-version-service.ts`
- `src/features/works/data/episode-versions-repository.ts`

---

### Task 1: Install Tiptap Dependencies (REV-33)

**Files:**
- Modify: `package.json`

**Step 1: Install Tiptap packages**

```bash
pnpm add @tiptap/react@2.12.4 @tiptap/pm@2.12.4 @tiptap/starter-kit@2.12.4 @tiptap/extension-underline@2.12.4 @tiptap/extension-text-align@2.12.4 @tiptap/extension-placeholder@2.12.4 @tiptap/extension-typography@2.12.4
```

Why these exact packages:
- `@tiptap/react` — React bindings for Tiptap
- `@tiptap/pm` — ProseMirror peer dependency
- `@tiptap/starter-kit` — Bundles: Document, Paragraph, Text, Bold, Italic, Strike, HardBreak, Heading, History (undo/redo), HorizontalRule, Blockquote, Code, CodeBlock, BulletList, OrderedList, ListItem, Dropcursor, Gapcursor
- `@tiptap/extension-underline` — Not in starter-kit
- `@tiptap/extension-text-align` — Not in starter-kit
- `@tiptap/extension-placeholder` — Placeholder text ("이야기를 시작하세요...")
- `@tiptap/extension-typography` — Smart quotes, dashes (maps to design's "스마트 따옴표" toggle)

> Use Context7 MCP to verify latest stable Tiptap v2 versions before installing.

**Step 2: Verify install**

```bash
pnpm typecheck
```

**Step 3: Commit**

```bash
git add package.json pnpm-lock.yaml
git commit -m "chore: add tiptap editor dependencies for REV-33"
```

---

### Task 2: Create Editor Feature Module Types (REV-33)

**Files:**
- Create: `src/features/editor/types.ts`

**Step 1: Write the types file**

```typescript
import type { EpisodeStatus } from "@/core/types/episode";

/**
 * Represents the editor's autosave state machine.
 */
export type EditorSaveState = "idle" | "dirty" | "saving" | "saved" | "error";

/**
 * Represents document formatting settings controlled by the settings dropdown.
 */
export interface EditorDocumentSettings {
  lineHeight: number;       // 1.5–3.0, default 2.15
  paragraphSpacing: number; // 0–2em, default 0.5
  textIndent: number;       // 0–40px, default 0
  smartQuotes: boolean;     // default true
  autoIndent: boolean;      // default false
  showParagraphMarks: boolean; // default false
}

/**
 * Represents the available font options in the editor toolbar.
 */
export interface EditorFont {
  id: string;
  label: string;
  css: string;
}

/**
 * Editor font presets matching docs/design/revis-editor.jsx.
 */
export const EDITOR_FONTS: EditorFont[] = [
  { id: "noto-sans", label: "본고딕 (기본)", css: "'Noto Sans KR', sans-serif" },
  { id: "noto-serif", label: "본명조", css: "'Noto Serif KR', serif" },
  { id: "nanummyeongjo", label: "나눔명조", css: "'Nanum Myeongjo', serif" },
];

/**
 * Available font sizes in the editor toolbar.
 */
export const EDITOR_FONT_SIZES = [13, 14, 15, 16, 17, 18, 20, 22] as const;

/**
 * Default document settings matching the design mockup.
 */
export const DEFAULT_DOCUMENT_SETTINGS: EditorDocumentSettings = {
  lineHeight: 2.15,
  paragraphSpacing: 0.5,
  textIndent: 0,
  smartQuotes: true,
  autoIndent: false,
  showParagraphMarks: false,
};

/**
 * Episode status display metadata for the editor title bar dropdown.
 * Matches `STATUSES` in docs/design/revis-editor.jsx.
 */
export const EDITOR_STATUS_DISPLAY: Record<
  EpisodeStatus,
  { label: string; color: string }
> = {
  draft: { label: "초안", color: "var(--ink-muted)" },
  reviewing: { label: "퇴고 중", color: "var(--warning)" },
  proofread: { label: "교정 완료", color: "var(--purple)" },
  ready: { label: "발행 준비", color: "var(--success)" },
  published: { label: "발행 완료", color: "var(--info)" },
};

/**
 * Export format definitions for the export dropdown.
 */
export const EXPORT_FORMATS = [
  { id: "txt", label: "텍스트 (.txt)", icon: "FileText", description: "순수 텍스트", active: true },
  { id: "docx", label: "워드 (.docx)", icon: "FileText", description: "서식 포함", active: false },
  { id: "hwp", label: "한글 (.hwp)", icon: "FileText", description: "한컴오피스", active: false },
] as const;

/**
 * Autosave debounce interval in milliseconds.
 */
export const AUTOSAVE_DEBOUNCE_MS = 30_000;

/**
 * localStorage backup interval in milliseconds.
 */
export const LOCAL_BACKUP_INTERVAL_MS = 60_000;

/**
 * Default character target for the progress bar.
 */
export const DEFAULT_CHAR_TARGET = 6_000;
```

**Step 2: Verify**

```bash
pnpm typecheck
```

**Step 3: Commit**

```bash
git add src/features/editor/types.ts
git commit -m "feat(editor): add editor feature types and constants for REV-33"
```

---

### Task 3: Create Editor Route Group and Page (REV-33)

**Files:**
- Create: `app/(auth-editor)/layout.tsx`
- Create: `app/(auth-editor)/editor/[workId]/[episodeId]/page.tsx`
- Delete: `app/(auth)/editor/[workId]/[episodeId]/page.tsx` (old placeholder)

This creates a separate route group that requires auth but does NOT use AppShell (the editor has its own full-screen layout).

**Step 1: Create the auth-editor layout**

`app/(auth-editor)/layout.tsx`:
```tsx
import { requireAuth } from "@/core/auth/auth-session";

export default async function AuthEditorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireAuth();
  return <>{children}</>;
}
```

No AppShell wrapper. The editor components provide their own chrome.

**Step 2: Create the editor Server Component page**

`app/(auth-editor)/editor/[workId]/[episodeId]/page.tsx`:

```tsx
import { notFound } from "next/navigation";
import { getEpisodeInputSchema, listEpisodesInputSchema } from "@/core/types/episode";
import { getWorkInputSchema } from "@/core/types/work";
import { requireAuth } from "@/core/auth/auth-session";
import { createServerSupabaseClient } from "@/core/db/supabase/server";
import { getEpisodeForWorkForUser, getWorkForUser, listEpisodesForWorkForUser } from "@/features/works/services/works-service";
import { EditorPageContent } from "@/features/editor/ui/components/editor-page-content";

export const metadata = {
  title: "에디터 — Revis",
};

export default async function EditorPage({
  params,
}: {
  params: Promise<{ workId: string; episodeId: string }>;
}) {
  const { workId, episodeId } = await params;

  const parsedEpisodeParams = getEpisodeInputSchema.safeParse({ workId, episodeId });
  if (!parsedEpisodeParams.success) {
    notFound();
  }

  const [supabaseClient, user] = await Promise.all([
    createServerSupabaseClient(),
    requireAuth(),
  ]);
  const context = { supabaseClient, user };

  const [workResult, episodeResult, episodesResult] = await Promise.all([
    getWorkForUser(getWorkInputSchema.parse({ workId }), context),
    getEpisodeForWorkForUser(parsedEpisodeParams.data, context),
    listEpisodesForWorkForUser(listEpisodesInputSchema.parse({ workId }), context),
  ]);

  if (!workResult.success || !episodeResult.success || !episodesResult.success) {
    notFound();
  }

  return (
    <EditorPageContent
      work={workResult.data.work}
      episode={episodeResult.data.episode}
      episodes={episodesResult.data.episodes}
    />
  );
}
```

**Step 3: Delete the old placeholder**

Remove `app/(auth)/editor/[workId]/[episodeId]/page.tsx`.

**Step 4: Create a minimal EditorPageContent stub**

`src/features/editor/ui/components/editor-page-content.tsx`:
```tsx
"use client";

import type { Episode } from "@/core/types/episode";
import type { Work } from "@/core/types/work";

interface EditorPageContentProps {
  work: Work;
  episode: Episode;
  episodes: Episode[];
}

export function EditorPageContent({ work, episode, episodes }: EditorPageContentProps) {
  return (
    <div className="flex h-screen flex-col bg-bg font-sans text-ink">
      <div className="flex flex-1 items-center justify-center">
        <p className="text-ink-muted">
          에디터 로딩 중... ({work.title} — {episode.episodeNumber}화)
        </p>
      </div>
    </div>
  );
}
```

**Step 5: Write a basic smoke test for the page**

`tests/app/(auth-editor)/editor/[workId]/[episodeId]/page.test.tsx`:

Test that the page validates params and calls notFound for invalid UUIDs. Follow the pattern in `tests/app/(marketing)/login/page.test.tsx`.

**Step 6: Verify**

```bash
pnpm typecheck && pnpm lint && pnpm test
```

**Step 7: Commit**

```bash
git add app/(auth-editor)/ src/features/editor/ tests/app/
git rm app/\(auth\)/editor/\[workId\]/\[episodeId\]/page.tsx
git commit -m "feat(editor): create editor route group and page shell for REV-33"
```

---

### Task 4: Tiptap Editor Core Component (REV-33)

**Files:**
- Create: `src/features/editor/ui/components/tiptap-editor.tsx`
- Modify: `src/features/editor/ui/components/editor-page-content.tsx`

**Step 1: Create the Tiptap editor wrapper**

`src/features/editor/ui/components/tiptap-editor.tsx`:

```tsx
"use client";

import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import TextAlign from "@tiptap/extension-text-align";
import Placeholder from "@tiptap/extension-placeholder";
import Typography from "@tiptap/extension-typography";
import type { Editor } from "@tiptap/react";
import type { JSONContent } from "@tiptap/react";
import { useEffect, useRef } from "react";

interface TiptapEditorProps {
  initialContent: JSONContent | null;
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
  textIndent: number;
  textAlign: "left" | "center" | "right";
  placeholder?: string;
  onUpdate: (editor: Editor) => void;
  onEditorReady?: (editor: Editor) => void;
}

export function TiptapEditor({
  initialContent,
  fontFamily,
  fontSize,
  lineHeight,
  textIndent,
  textAlign,
  placeholder = "이야기를 시작하세요...",
  onUpdate,
  onEditorReady,
}: TiptapEditorProps) {
  const onUpdateRef = useRef(onUpdate);
  onUpdateRef.current = onUpdate;

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        // Disable features not needed for web novel writing
        codeBlock: false,
        code: false,
        bulletList: false,
        orderedList: false,
        listItem: false,
      }),
      Underline,
      TextAlign.configure({
        types: ["paragraph", "heading"],
      }),
      Placeholder.configure({
        placeholder,
      }),
      Typography,
    ],
    content: initialContent ?? undefined,
    onUpdate: ({ editor: e }) => {
      onUpdateRef.current(e);
    },
    editorProps: {
      attributes: {
        class: "editor-prose outline-none",
        spellcheck: "false",
      },
    },
    immediatelyRender: false,
  });

  useEffect(() => {
    if (editor && onEditorReady) {
      onEditorReady(editor);
    }
  }, [editor, onEditorReady]);

  return (
    <div
      className="h-full overflow-y-auto"
      style={{
        fontFamily,
        fontSize: `${fontSize}px`,
        lineHeight,
        textIndent: textIndent > 0 ? `${textIndent}px` : undefined,
        textAlign,
      }}
    >
      <EditorContent editor={editor} className="h-full" />
    </div>
  );
}
```

Key decisions:
- `immediatelyRender: false` — prevents SSR hydration mismatch (Next.js requirement)
- Disabled: codeBlock, code, bulletList, orderedList — web novels don't use these
- Kept: bold, italic, strike, heading, blockquote, horizontalRule, hardBreak, history (undo/redo)
- Typography extension handles smart quotes (maps to design's "스마트 따옴표")

**Step 2: Add Tiptap prose styles to globals.css**

Add to `app/globals.css`:
```css
/* Tiptap editor prose */
.editor-prose {
  min-height: 100%;
  word-break: keep-all;
  overflow-wrap: break-word;
  caret-color: var(--coral);
}

.editor-prose p {
  margin-bottom: 0.5em;
}

.editor-prose p.is-editor-empty:first-child::before {
  content: attr(data-placeholder);
  float: left;
  color: var(--ink-muted);
  font-weight: 300;
  pointer-events: none;
  height: 0;
}

.editor-prose blockquote {
  border-left: 3px solid var(--border);
  padding-left: 1rem;
  color: var(--ink-light);
  font-style: italic;
}

.editor-prose hr {
  border: none;
  border-top: 1px solid var(--border);
  margin: 2em 0;
}
```

**Step 3: Update EditorPageContent to render the Tiptap editor**

Wire the Tiptap editor into the page content component with basic state management. At this stage, no autosave — just rendering the editor with initial content.

**Step 4: Write a test for TiptapEditor**

`src/features/editor/ui/components/tiptap-editor.test.tsx`:

Test that:
- Component renders without crashing
- `onUpdate` callback fires on content change
- Placeholder text appears when content is empty

Note: Tiptap in jsdom has limitations. Use `@tiptap/react` test utilities or mock the editor for unit tests. If jsdom doesn't support contentEditable well, these become integration tests run manually.

**Step 5: Verify**

```bash
pnpm typecheck && pnpm lint && pnpm test
```

**Step 6: Commit**

```bash
git add src/features/editor/ app/globals.css
git commit -m "feat(editor): integrate Tiptap core editor component for REV-33"
```

---

### Task 5: Editor API Client Hooks (REV-34)

**Files:**
- Create: `src/features/editor/ui/hooks/use-editor-api.ts`

These hooks wrap `fetch()` calls to the Route Handler APIs. They are used by the autosave hook and version history UI.

**Step 1: Create the API client hook**

```typescript
"use client";

import { useCallback, useRef } from "react";

const BASE = "/api/works";

function episodePath(workId: string, episodeId: string) {
  return `${BASE}/${workId}/episodes/${episodeId}`;
}

interface AutosavePayload {
  contentJson: unknown;
  contentText: string;
  writingTimeDeltaSeconds: number;
  clientVersion: number;
}

interface AutosaveResponse {
  savedAt: string;
  version: number;
}

interface ApiError {
  code: string;
  message: string;
}

type ApiResult<T> =
  | { success: true; data: T }
  | { success: false; error: ApiError };

async function apiFetch<T>(
  url: string,
  options?: RequestInit,
): Promise<ApiResult<T>> {
  const response = await fetch(url, {
    ...options,
    headers: { "Content-Type": "application/json", ...options?.headers },
  });

  const body = await response.json();

  if (!response.ok) {
    return {
      success: false,
      error: body.error ?? { code: "UNKNOWN", message: "알 수 없는 오류가 발생했습니다." },
    };
  }

  return { success: true, data: body.data as T };
}

export function useEditorApi(workId: string, episodeId: string) {
  const workIdRef = useRef(workId);
  const episodeIdRef = useRef(episodeId);
  workIdRef.current = workId;
  episodeIdRef.current = episodeId;

  const autosave = useCallback(
    async (payload: AutosavePayload): Promise<ApiResult<AutosaveResponse>> => {
      return apiFetch<AutosaveResponse>(
        episodePath(workIdRef.current, episodeIdRef.current),
        {
          method: "PATCH",
          body: JSON.stringify({
            content_json: payload.contentJson,
            content_text: payload.contentText,
            writing_time_delta_seconds: payload.writingTimeDeltaSeconds,
            client_version: payload.clientVersion,
          }),
        },
      );
    },
    [],
  );

  const createSnapshot = useCallback(
    async (trigger: "manual" | "analysis") => {
      return apiFetch(
        `${episodePath(workIdRef.current, episodeIdRef.current)}/versions`,
        { method: "POST", body: JSON.stringify({ trigger }) },
      );
    },
    [],
  );

  const listVersions = useCallback(async () => {
    return apiFetch(
      `${episodePath(workIdRef.current, episodeIdRef.current)}/versions`,
    );
  }, []);

  const rollback = useCallback(
    async (targetVersionNo: number) => {
      return apiFetch(
        `${episodePath(workIdRef.current, episodeIdRef.current)}/rollback`,
        { method: "POST", body: JSON.stringify({ target_version_no: targetVersionNo }) },
      );
    },
    [],
  );

  return { autosave, createSnapshot, listVersions, rollback };
}
```

**Step 2: Write tests for apiFetch**

`src/features/editor/ui/hooks/use-editor-api.dom.test.ts`:

Test with `vi.stubGlobal('fetch', ...)`:
- Successful autosave returns `{ success: true, data: { savedAt, version } }`
- 409 CONCURRENT_UPDATE returns `{ success: false, error: { code: "CONCURRENT_UPDATE" } }`
- 404 NOT_FOUND returns proper error
- Network failure returns error

**Step 3: Verify**

```bash
pnpm typecheck && pnpm lint && pnpm test
```

**Step 4: Commit**

```bash
git add src/features/editor/ui/hooks/
git commit -m "feat(editor): add editor API client hooks for REV-34"
```

---

### Task 6: Autosave Hook (REV-34)

**Files:**
- Create: `src/features/editor/ui/hooks/use-autosave.ts`

This is the core autosave logic: 30-second debounce, save state machine, error handling.

**Step 1: Create the autosave hook**

```typescript
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Editor } from "@tiptap/react";
import type { EditorSaveState } from "@/features/editor/types";
import { AUTOSAVE_DEBOUNCE_MS } from "@/features/editor/types";

interface UseAutosaveOptions {
  editor: Editor | null;
  workId: string;
  episodeId: string;
  initialVersion: number;
  autosaveFn: (payload: {
    contentJson: unknown;
    contentText: string;
    writingTimeDeltaSeconds: number;
    clientVersion: number;
  }) => Promise<{ success: true; data: { savedAt: string; version: number } } | { success: false; error: { code: string; message: string } }>;
  onSaveSuccess?: (savedAt: string, version: number) => void;
  onSaveError?: (code: string, message: string) => void;
}

interface UseAutosaveReturn {
  saveState: EditorSaveState;
  lastSavedAt: Date | null;
  currentVersion: number;
  triggerManualSave: () => void;
  retrySave: () => void;
}
```

State machine: `idle → dirty → saving → saved` (or `saving → error`).

Key behaviors:
- On editor `onUpdate`: reset 30s debounce timer, set state to `dirty`
- After 30s idle: fire autosave (PATCH), state → `saving`
- On success: state → `saved`, update `lastSavedAt` and `currentVersion`
- On error: state → `error`, expose `retrySave()`
- Manual save (Cmd+S): cancel debounce, fire immediately, then POST `/versions` with `trigger: "manual"` to create a snapshot
- `writing_time_delta_seconds`: computed from the time elapsed since last save

**Step 2: Write tests**

`src/features/editor/ui/hooks/use-autosave.dom.test.ts`:

Test with `vi.useFakeTimers()`:
- Content change starts 30s timer → fires autosave after debounce
- Rapid changes reset the timer (only one save)
- Save success updates version and state
- Save error transitions to `error` state
- Manual save cancels debounce and fires immediately
- `retrySave` clears error and retries
- Concurrent update error (409) shows appropriate message

**Step 3: Verify**

```bash
pnpm typecheck && pnpm lint && pnpm test
```

**Step 4: Commit**

```bash
git add src/features/editor/ui/hooks/use-autosave.ts src/features/editor/ui/hooks/use-autosave.dom.test.ts
git commit -m "feat(editor): add 30s debounce autosave hook for REV-34"
```

---

### Task 7: Writing Timer Hook (REV-34)

**Files:**
- Create: `src/features/editor/ui/hooks/use-writing-timer.ts`

**Step 1: Create the timer hook**

Tracks cumulative writing time. Timer runs when `isActive` is true (editor is focused and user is typing). Pauses when the user is idle or leaves the page.

```typescript
interface UseWritingTimerReturn {
  elapsedSeconds: number;         // Total seconds (initial + accumulated)
  isRunning: boolean;
  toggle: () => void;
  consumeDelta: () => number;     // Returns seconds since last consume, resets delta
}
```

- `consumeDelta()` is called by the autosave hook to get `writing_time_delta_seconds`
- Timer pauses on `document.visibilitychange` (hidden)
- Timer resumes on visibility visible + editor focus

**Step 2: Write tests**

`src/features/editor/ui/hooks/use-writing-timer.dom.test.ts`:

Test with fake timers:
- Timer increments while running
- `toggle()` pauses/resumes
- `consumeDelta()` returns accumulated delta and resets
- Timer pauses on page hidden

**Step 3: Verify**

```bash
pnpm typecheck && pnpm lint && pnpm test
```

**Step 4: Commit**

```bash
git add src/features/editor/ui/hooks/use-writing-timer.ts src/features/editor/ui/hooks/use-writing-timer.dom.test.ts
git commit -m "feat(editor): add writing timer hook for REV-34"
```

---

### Task 8: localStorage Backup Hook (REV-34)

**Files:**
- Create: `src/features/editor/ui/hooks/use-local-backup.ts`

**Step 1: Create the backup hook**

Saves editor content to localStorage every 60 seconds for crash recovery.

```typescript
interface UseLocalBackupOptions {
  editor: Editor | null;
  episodeId: string;
  enabled: boolean;
}

interface UseLocalBackupReturn {
  hasBackup: boolean;
  restoreBackup: () => JSONContent | null;
  clearBackup: () => void;
}
```

- Key format: `revis:editor:backup:${episodeId}`
- Stores: `{ contentJson, contentText, savedAt, version }`
- On mount: checks for backup newer than the server data → offers restore
- Clears backup on successful server save

**Step 2: Write tests**

Mock `localStorage` (jsdom provides it):
- Backup saves every 60s
- `hasBackup` is true when localStorage has data
- `restoreBackup()` returns content and clears flag
- `clearBackup()` removes from localStorage

**Step 3: Verify & Commit**

```bash
pnpm typecheck && pnpm lint && pnpm test
git add src/features/editor/ui/hooks/use-local-backup.*
git commit -m "feat(editor): add localStorage crash recovery hook for REV-34"
```

---

### Task 9: Toast System (REV-34)

**Files:**
- Create: `src/core/ui/toast.tsx`
- Create: `src/core/ui/toast.test.tsx`

The design shows toast notifications. The codebase doesn't have a toast system yet. Create a minimal one in `core/ui/` since it will be reused across features.

**Step 1: Create the toast component and context**

A minimal toast system with:
- `ToastProvider` context at the layout level
- `useToast()` hook: `addToast(message, type?)` where type = "success" | "error"
- Auto-dismiss after 2.5s (matching design)
- Stack position: fixed, bottom-center (matching design)
- Styling: design tokens (bg-ink for success, bg-error for error, white text)
- Slide-up animation

**Step 2: Write tests**

Test that:
- `addToast` renders a toast message
- Toast auto-dismisses after timeout
- Multiple toasts stack

**Step 3: Verify & Commit**

```bash
pnpm typecheck && pnpm lint && pnpm test
git add src/core/ui/toast.tsx src/core/ui/toast.test.tsx
git commit -m "feat(core): add toast notification system for REV-34"
```

---

### Task 10: Save Indicator Component (REV-34)

**Files:**
- Create: `src/features/editor/ui/components/save-indicator.tsx`

**Step 1: Create the save indicator**

Displays current save state in the title bar. Maps to design lines 496-502:
- `saved`: green checkmark + "저장됐어요" + timestamp
- `saving`: spinning loader + "저장 중..."
- `error`: red alert + "저장 실패" + "재시도" button
- `dirty`: muted edit icon + "변경사항 있음"

Uses `lucide-react` icons (CheckCircle, Loader, AlertCircle, Edit).

**Step 2: Write test**

Test all four states render correctly, retry button fires callback.

**Step 3: Verify & Commit**

```bash
pnpm typecheck && pnpm lint && pnpm test
git add src/features/editor/ui/components/save-indicator.*
git commit -m "feat(editor): add save indicator component for REV-34"
```

---

### Task 11: Editor Title Bar (REV-35)

**Files:**
- Create: `src/features/editor/ui/components/editor-title-bar.tsx`
- Create: `src/features/editor/ui/components/status-dropdown.tsx`
- Create: `src/features/editor/ui/components/version-history-dropdown.tsx`

**Step 1: Create the status dropdown**

Episode status selector matching design lines 480-492:
- Shows current status with colored dot and label
- Dropdown with all 5 statuses
- Current status has checkmark
- Next logical status has "다음 →" hint
- Bidirectional transitions (any → any)
- Calls `updateEpisodeStatusAction` on selection

**Step 2: Create the version history dropdown**

Matching design lines 508-524:
- Shows version list (version_no, trigger badge, char_count, created_at)
- Click to rollback (with confirmation toast)
- Fetches via `listVersions()` from `useEditorApi`
- Rollback via `rollback()` → reloads editor content

**Step 3: Create the title bar**

Matching design lines 466-530. Contains:
- Logo "R" mark + left panel toggle
- Episode number (mono font)
- Editable episode title (click to edit inline)
- Status dropdown
- Spacer
- Save indicator (from Task 10)
- Save button (manual save → Cmd+S)
- Version history dropdown
- Focus mode toggle
- Right panel toggle
- Force-error toggle (dev only, `process.env.NODE_ENV === 'development'`)

**Step 4: Write tests**

- Title bar renders episode number and title
- Clicking title enters edit mode
- Status dropdown shows all statuses
- Focus mode toggle fires callback

**Step 5: Verify & Commit**

```bash
pnpm typecheck && pnpm lint && pnpm test
git add src/features/editor/ui/components/editor-title-bar.* src/features/editor/ui/components/status-dropdown.* src/features/editor/ui/components/version-history-dropdown.*
git commit -m "feat(editor): add title bar with status and version history for REV-35"
```

---

### Task 12: Editor Formatting Toolbar (REV-35)

**Files:**
- Create: `src/features/editor/ui/components/editor-toolbar.tsx`

**Step 1: Create the formatting toolbar**

Matching design lines 532-616. Contains:
- Font selector dropdown (3 Korean fonts)
- Font size selector dropdown (8 sizes)
- Dividers between groups
- Bold / Italic / Underline / Strikethrough toggle buttons
- Left / Center / Right alignment toggle buttons
- Horizontal rule / Blockquote / Indent insert buttons
- Document settings dropdown (line height, paragraph spacing, text indent, smart quotes, auto indent, paragraph marks)
- Export dropdown (TXT active, DOCX/HWP disabled)

All formatting buttons sync with Tiptap editor state via `editor.isActive('bold')`, etc.

Toolbar is hidden in focus mode.

**Step 2: Write tests**

- Toolbar renders all button groups
- Format buttons reflect active state
- Document settings sliders update values
- Export TXT triggers download

**Step 3: Verify & Commit**

```bash
pnpm typecheck && pnpm lint && pnpm test
git add src/features/editor/ui/components/editor-toolbar.*
git commit -m "feat(editor): add formatting toolbar for REV-35"
```

---

### Task 13: Editor Footer (REV-34 + REV-35)

**Files:**
- Create: `src/features/editor/ui/components/editor-footer.tsx`

**Step 1: Create the footer bar**

Matching design lines 649-669. Contains:
- Character count (공백 미포함) — mono font, bold
- Character count (공백 포함)
- Paragraph count
- Divider
- Target progress bar (coral fill, success at 100%)
- Percentage + target display (default 6k)
- Spacer
- Writing timer (play/pause toggle + elapsed time display)
- "일시정지" label when paused

Character counts are computed from `editor.getText()` using the same logic as the backend (`computeEditorCharCounts` from `src/core/utils/text-metrics.ts`). Import is safe because `text-metrics.ts` is a pure utility in `core/utils/`.

Footer opacity reduces to 0.4 in focus mode (matching design line 650).

**Step 2: Write tests**

- Renders char counts correctly
- Progress bar width matches percentage
- Timer toggle works

**Step 3: Verify & Commit**

```bash
pnpm typecheck && pnpm lint && pnpm test
git add src/features/editor/ui/components/editor-footer.*
git commit -m "feat(editor): add footer with char count and timer for REV-34/REV-35"
```

---

### Task 14: Episode Sidebar (Left Panel) (REV-35)

**Files:**
- Create: `src/features/editor/ui/components/episode-sidebar.tsx`

**Step 1: Create the episode sidebar**

Matching design lines 621-638. Contains:
- Search input (filters by title or episode number)
- Episode list sorted by episode_number descending
- Each item shows: number (mono), title, status dot (colored by status)
- Active episode highlighted with coral background
- Click navigates to `/editor/{workId}/{episodeId}` via `router.push`
- Panel collapses to width 0 when closed (CSS transition)
- Hidden on screens < 1024px (matching design media query)

**Step 2: Write tests**

- Renders episode list
- Search filters episodes
- Active episode is highlighted
- Click calls router.push

**Step 3: Verify & Commit**

```bash
pnpm typecheck && pnpm lint && pnpm test
git add src/features/editor/ui/components/episode-sidebar.*
git commit -m "feat(editor): add episode navigation sidebar for REV-35"
```

---

### Task 15: Assistant Sidebar (Right Panel — Placeholder) (REV-35)

**Files:**
- Create: `src/features/editor/ui/components/assistant-sidebar.tsx`

**Step 1: Create the assistant sidebar with tabs**

Matching design lines 672-767. Three tabs:
- **코덱스** (Codex) — placeholder cards with mock data (character/item cards matching design)
- **모순** (Contradictions) — placeholder cards with severity badges and resolve/dismiss buttons
- **복선** (Foreshadowing) — placeholder cards with status progression and "복선 등록" button

All data is static/mock for now. These panels will be connected to real data when features REV-5 (Codex), REV-6 (Contradictions), and REV-7 (Foreshadowing) are implemented.

Tab bar with badge counts. Active tab has coral underline.
Panel collapses to width 0 when closed.
Hidden on screens < 1024px.

**Step 2: Write tests**

- Renders all three tabs
- Tab switching shows correct content
- Badge counts appear

**Step 3: Verify & Commit**

```bash
pnpm typecheck && pnpm lint && pnpm test
git add src/features/editor/ui/components/assistant-sidebar.*
git commit -m "feat(editor): add assistant sidebar with placeholder panels for REV-35"
```

---

### Task 16: Assemble EditorPageContent (REV-33 + REV-34 + REV-35)

**Files:**
- Modify: `src/features/editor/ui/components/editor-page-content.tsx`
- Modify: `app/(auth-editor)/layout.tsx` (add ToastProvider)

**Step 1: Wire all components together**

`EditorPageContent` is the Client Component orchestrator. It manages:

**State:**
- `leftOpen` / `rightOpen` / `rightTab` — panel visibility
- `focusMode` — hides sidebars and toolbar
- `fontId` / `fontSize` / `align` — formatting state
- `documentSettings` — line height, spacing, etc.
- `editorRef` — ref to Tiptap Editor instance

**Hooks:**
- `useEditorApi(workId, episodeId)` — API client
- `useAutosave({ editor, autosaveFn, ... })` — 30s debounce
- `useWritingTimer(initialSeconds)` — cumulative timer
- `useLocalBackup({ editor, episodeId })` — crash recovery
- `useToast()` — notifications

**Layout (matching design):**
```
┌─────────────────────────────────────────────────────────┐
│ EditorTitleBar                                          │
├─────────────────────────────────────────────────────────┤
│ EditorToolbar (hidden in focus mode)                    │
├──────────┬──────────────────────────┬───────────────────┤
│ Episode  │     TiptapEditor         │   Assistant       │
│ Sidebar  │   (centered, max 700px)  │   Sidebar         │
│ (210px)  │                          │   (290px)         │
├──────────┴──────────────────────────┴───────────────────┤
│ EditorFooter                                            │
└─────────────────────────────────────────────────────────┘
```

**Step 2: Add ToastProvider to the editor layout**

```tsx
// app/(auth-editor)/layout.tsx
import { requireAuth } from "@/core/auth/auth-session";
import { ToastProvider } from "@/core/ui/toast";

export default async function AuthEditorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireAuth();
  return <ToastProvider>{children}</ToastProvider>;
}
```

**Step 3: Handle keyboard shortcuts**

Global keyboard handler (matching design lines 332-346):
- `Cmd/Ctrl+S` → manual save (create snapshot)
- `Cmd/Ctrl+B` → bold
- `Cmd/Ctrl+I` → italic
- `Cmd/Ctrl+U` → underline
- `Cmd/Ctrl+Shift+X` → strikethrough
- `Cmd/Ctrl+Z` → undo (handled by Tiptap History)
- `Cmd/Ctrl+Y` or `Cmd/Ctrl+Shift+Z` → redo (handled by Tiptap History)
- `Escape` → close dropdowns, exit title editing

**Step 4: Handle episode switching**

When user clicks an episode in the sidebar:
1. If current episode has unsaved changes (saveState === "dirty"), trigger autosave first
2. Navigate via `router.push(/editor/${workId}/${newEpisodeId})`
3. Page Server Component re-fetches data, `key={episodeId}` forces remount

**Step 5: Write integration test**

`src/features/editor/ui/components/editor-page-content.test.tsx`:

Test that:
- Renders all major sections (title bar, toolbar, editor, footer, sidebars)
- Focus mode hides toolbar and sidebars
- Panel toggles work

Note: Full Tiptap testing in jsdom is limited. Focus on structural rendering and state management.

**Step 6: Verify**

```bash
pnpm typecheck && pnpm lint && pnpm test
```

**Step 7: Commit**

```bash
git add src/features/editor/ app/(auth-editor)/
git commit -m "feat(editor): assemble complete editor page for REV-33/REV-34/REV-35"
```

---

### Task 17: Update Navigation Links (REV-35)

**Files:**
- Modify: `src/features/works/ui/components/episode-list.tsx` (or wherever the "edit" link lives)
- Modify: `src/core/ui/layout/sidebar.tsx` (if editor link needs updating)

**Step 1: Ensure episode list links point to the correct editor URL**

The episodes page (`/works/[workId]`) should link each episode's "edit" action to `/editor/[workId]/[episodeId]`. This URL is unchanged — only the route group changed from `(auth)` to `(auth-editor)`. Next.js route groups don't affect URL paths, so this should work automatically.

Verify that the sidebar's "에디터" nav item links correctly (if it exists as a static link, it may need to be updated to be context-dependent since the editor needs both workId and episodeId).

**Step 2: Verify & Commit**

```bash
pnpm typecheck && pnpm lint && pnpm test
git add src/features/works/ src/core/ui/
git commit -m "fix(editor): ensure navigation links point to editor correctly for REV-35"
```

---

### Task 18: Final Verification + Linear Log

**Files:**
- Update: this plan file (mark steps completed)

**Step 1: Run full verification**

```bash
pnpm typecheck && pnpm lint && pnpm test
```

**Step 2: Manual verification checklist**

- [ ] Navigate to `/works/{workId}` → click episode → editor loads with content
- [ ] Type in editor → 30s later autosave fires → "저장됐어요" appears
- [ ] Cmd+S → manual save → version snapshot created → appears in version history
- [ ] Version history dropdown shows snapshots → click one → rollback works
- [ ] Character count updates in real-time (공백 포함/미포함)
- [ ] Writing timer counts up, pause/resume works
- [ ] Episode status dropdown changes status
- [ ] Left sidebar: search works, episode switching works
- [ ] Right sidebar: codex/contradictions/foreshadow tabs switch
- [ ] Focus mode: hides sidebars and toolbar
- [ ] Panel toggles: left/right sidebars open/close with animation
- [ ] Responsive: sidebars hidden on < 1024px
- [ ] Save error: force-error toggle → autosave fails → "저장 실패" + retry
- [ ] Browser refresh → content restored from last save
- [ ] TXT export downloads file

**Step 3: Log to Linear**

Post verification results as comments on REV-33, REV-34, REV-35.

---

## Acceptance Criteria (Overall)

- [ ] Tiptap editor loads with episode content (ProseMirror JSON)
- [ ] Autosave fires after 30s idle, sends both `content_json` and `content_text`
- [ ] Save state UI shows saved/saving/error/dirty correctly
- [ ] Browser refresh restores last saved content
- [ ] Autosave failure shows error UI with retry button
- [ ] Real-time character count matches backend calculation (공백 포함/미포함)
- [ ] Manual save (Cmd+S) creates version snapshot
- [ ] Version history shows snapshots with metadata
- [ ] Rollback replaces editor content with selected version
- [ ] Episode status dropdown allows bidirectional transitions
- [ ] 3-panel layout with collapsible sidebars
- [ ] Focus mode hides chrome for distraction-free writing
- [ ] Writing timer tracks cumulative time
- [ ] Editor loads in < 2 seconds
- [ ] `pnpm typecheck && pnpm lint && pnpm test` passes

## Decision Log

| Date | Decision | Rationale |
|------|----------|-----------|
| 2026-02-28 | Editor lives in `(auth-editor)` route group, not `(auth)` | Editor has its own full-screen layout without AppShell (sidebar/header). Separate route group avoids layout nesting issues. |
| 2026-02-28 | Use `fetch()` to Route Handlers, not Server Actions, for autosave | Autosave is high-frequency (every 30s). Route Handlers provide proper HTTP semantics (PATCH, status codes). Server Actions are better for form submissions. |
| 2026-02-28 | Disable Tiptap code/list extensions | Web novel writing doesn't use code blocks, bullet lists, or ordered lists. Keeping the extension set minimal for focus and performance. |
| 2026-02-28 | Right sidebar uses static mock data | Codex/Contradictions/Foreshadowing features (REV-5/6/7) don't exist yet. Placeholder panels maintain the layout design while deferring real data integration. |
| 2026-02-28 | `key={episodeId}` on EditorPageContent for episode switching | Forces clean remount on navigation. Avoids complex state cleanup between episodes. Trade-off: slightly slower switch (editor reinitializes) vs. simpler implementation. |
| 2026-02-28 | Character count computed client-side for display, server-side for storage | Client shows real-time counts from `editor.getText()`. Server recomputes from `content_text` for accuracy (matching backend `computeEditorCharCounts`). |
| 2026-02-28 | Typography extension handles smart quotes | Maps to design's "스마트 따옴표" toggle. Tiptap Typography extension converts `"` to `""` and `'` to `''` as you type. |

## Risks & Open Questions

- [ ] **Tiptap SSR**: Tiptap uses DOM APIs. `immediatelyRender: false` should prevent SSR issues, but verify with `next build`.
- [ ] **Tiptap in jsdom**: ProseMirror/contentEditable has limited support in jsdom. Some tests may need to be structural (render checks) rather than behavioral (typing simulation).
- [ ] **Font loading**: Noto Serif KR and Nanum Myeongjo need to be loaded when selected. Consider dynamic `<link>` injection or `next/font` for these additional fonts.
- [ ] **Large episode content**: Episodes with 6k+ chars of ProseMirror JSON could be large. Monitor editor initialization time.
- [ ] **Concurrent tab editing**: The `client_version` check handles one level of concurrency. If users open the same episode in two tabs, the second save will fail with CONCURRENT_UPDATE. UX: show a clear message to refresh.

## Rollback Plan

- All changes are in new files (`features/editor/`, `app/(auth-editor)/`). Reverting is a clean `git revert`.
- Old placeholder page is deleted but trivially recreatable.
- No database migrations in this plan.
- Tiptap packages can be removed with `pnpm remove @tiptap/*` if needed.

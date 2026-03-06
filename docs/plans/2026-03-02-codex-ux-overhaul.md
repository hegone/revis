# Codex UX Overhaul — Notion-Style Inline Editing

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Replace modal-form CRUD with inline editing, a full entry page, table view, and no-modal creation/deletion.

**Architecture:** Every codex entry becomes a route (`/codex/[workId]/[entryId]`). The detail sidebar is replaced by a full-width inline-editable page. A new table view adds spreadsheet-style bulk editing. Auto-save with 1s debounce replaces submit buttons. All three modals (create, edit, delete) are eliminated.

**Tech Stack:** Next.js 16 App Router, React 19 (useOptimistic not needed — we use refs), Server Actions, Tailwind CSS, Vitest + RTL.

**Design doc:** `docs/plans/2026-03-02-codex-ux-overhaul-design.md`

---

## Task 1: Create `useCodexAutoSave` Hook

The foundation for all inline editing. Follows the pattern from `src/features/editor/ui/hooks/use-autosave.ts` but adapted for codex field-level saves.

**Files:**
- Create: `src/features/codex/ui/hooks/use-codex-auto-save.ts`
- Test: `src/features/codex/ui/hooks/__tests__/use-codex-auto-save.dom.test.ts`

**Step 1: Write the test**

```typescript
// src/features/codex/ui/hooks/__tests__/use-codex-auto-save.dom.test.ts
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useCodexAutoSave } from "../use-codex-auto-save";

describe("useCodexAutoSave", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns idle state initially", () => {
    const saveFn = vi.fn().mockResolvedValue({ success: true });
    const { result } = renderHook(() => useCodexAutoSave({ saveFn }));
    expect(result.current.saveState).toBe("idle");
  });

  it("debounces save calls by 1 second", async () => {
    const saveFn = vi.fn().mockResolvedValue({ success: true });
    const { result } = renderHook(() => useCodexAutoSave({ saveFn }));

    act(() => {
      result.current.queueSave({ name: "test" });
    });
    expect(result.current.saveState).toBe("dirty");
    expect(saveFn).not.toHaveBeenCalled();

    await act(async () => {
      vi.advanceTimersByTime(1000);
    });
    expect(saveFn).toHaveBeenCalledWith({ name: "test" });
  });

  it("coalesces rapid updates into one save", async () => {
    const saveFn = vi.fn().mockResolvedValue({ success: true });
    const { result } = renderHook(() => useCodexAutoSave({ saveFn }));

    act(() => {
      result.current.queueSave({ name: "a" });
    });
    act(() => {
      result.current.queueSave({ name: "ab" });
    });
    act(() => {
      result.current.queueSave({ name: "abc" });
    });

    await act(async () => {
      vi.advanceTimersByTime(1000);
    });
    expect(saveFn).toHaveBeenCalledTimes(1);
    expect(saveFn).toHaveBeenCalledWith({ name: "abc" });
  });

  it("transitions to saved state on success", async () => {
    const saveFn = vi.fn().mockResolvedValue({ success: true });
    const { result } = renderHook(() => useCodexAutoSave({ saveFn }));

    act(() => {
      result.current.queueSave({ name: "test" });
    });
    await act(async () => {
      vi.advanceTimersByTime(1000);
    });
    expect(result.current.saveState).toBe("saved");
  });

  it("transitions to error state on failure", async () => {
    const saveFn = vi.fn().mockResolvedValue({ success: false, error: { message: "fail" } });
    const { result } = renderHook(() => useCodexAutoSave({ saveFn }));

    act(() => {
      result.current.queueSave({ name: "test" });
    });
    await act(async () => {
      vi.advanceTimersByTime(1000);
    });
    expect(result.current.saveState).toBe("error");
  });

  it("flushes immediately when requested", async () => {
    const saveFn = vi.fn().mockResolvedValue({ success: true });
    const { result } = renderHook(() => useCodexAutoSave({ saveFn }));

    act(() => {
      result.current.queueSave({ name: "test" });
    });
    await act(async () => {
      await result.current.flush();
    });
    expect(saveFn).toHaveBeenCalledTimes(1);
  });
});
```

**Step 2: Run tests to verify they fail**

Run: `pnpm test src/features/codex/ui/hooks/__tests__/use-codex-auto-save.dom.test.ts`
Expected: FAIL — module not found

**Step 3: Implement the hook**

```typescript
// src/features/codex/ui/hooks/use-codex-auto-save.ts
"use client";

import { useState, useRef, useCallback, useEffect } from "react";

export type CodexSaveState = "idle" | "dirty" | "saving" | "saved" | "error";

const DEBOUNCE_MS = 1_000;
const SAVED_DISPLAY_MS = 2_000;

interface UseCodexAutoSaveOptions {
  saveFn: (payload: Record<string, unknown>) => Promise<{ success: boolean }>;
}

interface UseCodexAutoSaveReturn {
  saveState: CodexSaveState;
  queueSave: (payload: Record<string, unknown>) => void;
  flush: () => Promise<void>;
}

export function useCodexAutoSave({
  saveFn,
}: UseCodexAutoSaveOptions): UseCodexAutoSaveReturn {
  const [saveState, setSaveState] = useState<CodexSaveState>("idle");

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingRef = useRef<Record<string, unknown> | null>(null);
  const isSavingRef = useRef(false);
  const saveFnRef = useRef(saveFn);
  saveFnRef.current = saveFn;

  const executeSave = useCallback(async () => {
    const payload = pendingRef.current;
    if (!payload || isSavingRef.current) return;

    pendingRef.current = null;
    isSavingRef.current = true;
    setSaveState("saving");

    try {
      const result = await saveFnRef.current(payload);
      if (result.success) {
        setSaveState("saved");
        setTimeout(() => {
          setSaveState((prev) => (prev === "saved" ? "idle" : prev));
        }, SAVED_DISPLAY_MS);
      } else {
        setSaveState("error");
      }
    } catch {
      setSaveState("error");
    } finally {
      isSavingRef.current = false;
      // If new changes queued during save, schedule another save
      if (pendingRef.current) {
        timerRef.current = setTimeout(() => void executeSave(), DEBOUNCE_MS);
      }
    }
  }, []);

  const queueSave = useCallback(
    (payload: Record<string, unknown>) => {
      pendingRef.current = payload;
      setSaveState("dirty");

      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
      timerRef.current = setTimeout(() => void executeSave(), DEBOUNCE_MS);
    },
    [executeSave],
  );

  const flush = useCallback(async () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    await executeSave();
  }, [executeSave]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  return { saveState, queueSave, flush };
}
```

**Step 4: Run tests to verify they pass**

Run: `pnpm test src/features/codex/ui/hooks/__tests__/use-codex-auto-save.dom.test.ts`
Expected: PASS (6 tests)

**Step 5: Commit**

```bash
git add src/features/codex/ui/hooks/use-codex-auto-save.ts src/features/codex/ui/hooks/__tests__/use-codex-auto-save.dom.test.ts
git commit -m "feat(codex): add useCodexAutoSave hook with debounced field-level saves"
```

---

## Task 2: Create Inline Editable Field Components

Reusable click-to-edit components for text, textarea, select, and pill inputs.

**Files:**
- Create: `src/features/codex/ui/components/editable-field.tsx`
- Test: `src/features/codex/ui/components/__tests__/editable-field.test.tsx`

**Step 1: Write the test**

```typescript
// src/features/codex/ui/components/__tests__/editable-field.test.tsx
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  EditableText,
  EditableTextarea,
  EditableSelect,
} from "../editable-field";

describe("EditableText", () => {
  it("displays value as text when not editing", () => {
    render(<EditableText value="강해린" onChange={vi.fn()} />);
    expect(screen.getByText("강해린")).toBeInTheDocument();
  });

  it("switches to input on click", async () => {
    render(<EditableText value="강해린" onChange={vi.fn()} />);
    await userEvent.click(screen.getByText("강해린"));
    expect(screen.getByRole("textbox")).toHaveValue("강해린");
  });

  it("calls onChange on blur", async () => {
    const onChange = vi.fn();
    render(<EditableText value="강해린" onChange={onChange} />);
    await userEvent.click(screen.getByText("강해린"));
    await userEvent.clear(screen.getByRole("textbox"));
    await userEvent.type(screen.getByRole("textbox"), "이수현");
    await userEvent.tab();
    expect(onChange).toHaveBeenCalledWith("이수현");
  });

  it("reverts on Escape", async () => {
    const onChange = vi.fn();
    render(<EditableText value="강해린" onChange={onChange} />);
    await userEvent.click(screen.getByText("강해린"));
    await userEvent.clear(screen.getByRole("textbox"));
    await userEvent.type(screen.getByRole("textbox"), "이수현");
    await userEvent.keyboard("{Escape}");
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByText("강해린")).toBeInTheDocument();
  });

  it("saves on Enter for single-line", async () => {
    const onChange = vi.fn();
    render(<EditableText value="강해린" onChange={onChange} />);
    await userEvent.click(screen.getByText("강해린"));
    await userEvent.clear(screen.getByRole("textbox"));
    await userEvent.type(screen.getByRole("textbox"), "이수현{Enter}");
    expect(onChange).toHaveBeenCalledWith("이수현");
  });

  it("shows placeholder when value is empty", () => {
    render(<EditableText value="" onChange={vi.fn()} placeholder="이름 입력..." />);
    expect(screen.getByText("이름 입력...")).toBeInTheDocument();
  });
});

describe("EditableTextarea", () => {
  it("displays value as paragraph when not editing", () => {
    render(<EditableTextarea value="긴 설명 텍스트" onChange={vi.fn()} />);
    expect(screen.getByText("긴 설명 텍스트")).toBeInTheDocument();
  });

  it("switches to textarea on click", async () => {
    render(<EditableTextarea value="긴 설명 텍스트" onChange={vi.fn()} />);
    await userEvent.click(screen.getByText("긴 설명 텍스트"));
    expect(screen.getByRole("textbox")).toHaveValue("긴 설명 텍스트");
  });
});

describe("EditableSelect", () => {
  const options = [
    { value: "A", label: "A" },
    { value: "B", label: "B" },
    { value: "S", label: "S" },
  ];

  it("displays current value as badge", () => {
    render(<EditableSelect value="A" options={options} onChange={vi.fn()} />);
    expect(screen.getByText("A")).toBeInTheDocument();
  });

  it("opens dropdown on click and selects option", async () => {
    const onChange = vi.fn();
    render(<EditableSelect value="A" options={options} onChange={onChange} />);
    await userEvent.click(screen.getByText("A"));
    await userEvent.click(screen.getByText("S"));
    expect(onChange).toHaveBeenCalledWith("S");
  });
});
```

**Step 2: Run tests to verify they fail**

Run: `pnpm test src/features/codex/ui/components/__tests__/editable-field.test.tsx`
Expected: FAIL — module not found

**Step 3: Implement the components**

```typescript
// src/features/codex/ui/components/editable-field.tsx
"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { cn } from "@/core/utils/cn";

// ─── EditableText ───────────────────────────────────────────────────

interface EditableTextProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  inputClassName?: string;
  as?: "h1" | "h2" | "span" | "p";
}

export function EditableText({
  value,
  onChange,
  placeholder = "클릭하여 입력...",
  className,
  inputClassName,
  as: Tag = "span",
}: EditableTextProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!editing) setDraft(value);
  }, [value, editing]);

  useEffect(() => {
    if (editing) inputRef.current?.focus();
  }, [editing]);

  const commit = useCallback(() => {
    setEditing(false);
    const trimmed = draft.trim();
    if (trimmed !== value) {
      onChange(trimmed);
    }
  }, [draft, value, onChange]);

  const revert = useCallback(() => {
    setDraft(value);
    setEditing(false);
  }, [value]);

  if (editing) {
    return (
      <input
        ref={inputRef}
        type="text"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            commit();
          }
          if (e.key === "Escape") {
            e.preventDefault();
            revert();
          }
        }}
        className={cn(
          "w-full rounded-md border border-border bg-surface px-2 py-1 text-ink focus:border-coral focus:outline-none",
          inputClassName,
        )}
      />
    );
  }

  return (
    <Tag
      onClick={() => setEditing(true)}
      className={cn(
        "cursor-text rounded-md px-2 py-1 transition-colors hover:bg-bg-alt",
        !value && "text-ink-muted italic",
        className,
      )}
    >
      {value || placeholder}
    </Tag>
  );
}

// ─── EditableTextarea ───────────────────────────────────────────────

interface EditableTextareaProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  rows?: number;
}

export function EditableTextarea({
  value,
  onChange,
  placeholder = "클릭하여 입력...",
  className,
  rows = 3,
}: EditableTextareaProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!editing) setDraft(value);
  }, [value, editing]);

  useEffect(() => {
    if (editing) {
      const el = textareaRef.current;
      if (el) {
        el.focus();
        el.style.height = "auto";
        el.style.height = `${el.scrollHeight}px`;
      }
    }
  }, [editing]);

  const commit = useCallback(() => {
    setEditing(false);
    const trimmed = draft.trim();
    if (trimmed !== value) {
      onChange(trimmed);
    }
  }, [draft, value, onChange]);

  const revert = useCallback(() => {
    setDraft(value);
    setEditing(false);
  }, [value]);

  if (editing) {
    return (
      <textarea
        ref={textareaRef}
        value={draft}
        onChange={(e) => {
          setDraft(e.target.value);
          // Auto-resize
          e.target.style.height = "auto";
          e.target.style.height = `${e.target.scrollHeight}px`;
        }}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            revert();
          }
        }}
        rows={rows}
        className={cn(
          "w-full resize-none rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm leading-relaxed text-ink focus:border-coral focus:outline-none",
          className,
        )}
      />
    );
  }

  return (
    <p
      onClick={() => setEditing(true)}
      className={cn(
        "cursor-text whitespace-pre-wrap rounded-md px-2.5 py-1.5 text-sm leading-relaxed text-ink-light transition-colors hover:bg-bg-alt",
        !value && "text-ink-muted italic",
        className,
      )}
    >
      {value || placeholder}
    </p>
  );
}

// ─── EditableSelect ─────────────────────────────────────────────────

interface SelectOption {
  value: string;
  label: string;
}

interface EditableSelectProps {
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  className?: string;
}

export function EditableSelect({
  value,
  options,
  onChange,
  className,
}: EditableSelectProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [open]);

  const currentLabel = options.find((o) => o.value === value)?.label ?? value;

  return (
    <div ref={containerRef} className={cn("relative inline-block", className)}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="rounded-md px-2 py-0.5 text-sm font-medium transition-colors hover:bg-bg-alt"
      >
        {currentLabel} ▾
      </button>
      {open && (
        <div className="absolute left-0 top-full z-20 mt-1 min-w-[120px] rounded-lg border border-border bg-surface py-1 shadow-md">
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => {
                onChange(option.value);
                setOpen(false);
              }}
              className={cn(
                "flex w-full px-3 py-1.5 text-left text-sm hover:bg-bg-alt",
                option.value === value && "font-medium text-coral",
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
```

**Step 4: Run tests**

Run: `pnpm test src/features/codex/ui/components/__tests__/editable-field.test.tsx`
Expected: PASS (8+ tests)

**Step 5: Commit**

```bash
git add src/features/codex/ui/components/editable-field.tsx src/features/codex/ui/components/__tests__/editable-field.test.tsx
git commit -m "feat(codex): add EditableText, EditableTextarea, EditableSelect components"
```

---

## Task 3: Create `CollapsibleSection` Component

Replace `DetailSection` with a collapsible version that persists state in localStorage.

**Files:**
- Create: `src/features/codex/ui/components/collapsible-section.tsx`
- Test: `src/features/codex/ui/components/__tests__/collapsible-section.test.tsx`

**Step 1: Write the test**

```typescript
// src/features/codex/ui/components/__tests__/collapsible-section.test.tsx
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CollapsibleSection } from "../collapsible-section";

// Mock localStorage
const localStorageMock = (() => {
  let store: Record<string, string> = {};
  return {
    getItem: vi.fn((key: string) => store[key] ?? null),
    setItem: vi.fn((key: string, value: string) => { store[key] = value; }),
    clear: () => { store = {}; },
  };
})();
Object.defineProperty(window, "localStorage", { value: localStorageMock });

describe("CollapsibleSection", () => {
  beforeEach(() => {
    localStorageMock.clear();
    vi.clearAllMocks();
  });

  it("renders title and children when open", () => {
    render(
      <CollapsibleSection title="설명" sectionKey="desc">
        <p>내용</p>
      </CollapsibleSection>,
    );
    expect(screen.getByText("설명")).toBeInTheDocument();
    expect(screen.getByText("내용")).toBeInTheDocument();
  });

  it("collapses on title click", async () => {
    render(
      <CollapsibleSection title="설명" sectionKey="desc">
        <p>내용</p>
      </CollapsibleSection>,
    );
    await userEvent.click(screen.getByText("설명"));
    expect(screen.queryByText("내용")).not.toBeVisible();
  });

  it("persists collapsed state to localStorage", async () => {
    render(
      <CollapsibleSection title="설명" sectionKey="desc" storagePrefix="entry-123">
        <p>내용</p>
      </CollapsibleSection>,
    );
    await userEvent.click(screen.getByText("설명"));
    expect(localStorageMock.setItem).toHaveBeenCalled();
  });
});
```

**Step 2: Run tests to verify they fail**

Run: `pnpm test src/features/codex/ui/components/__tests__/collapsible-section.test.tsx`
Expected: FAIL

**Step 3: Implement**

```typescript
// src/features/codex/ui/components/collapsible-section.tsx
"use client";

import { useState, useCallback } from "react";
import { ChevronRight } from "lucide-react";
import { cn } from "@/core/utils/cn";

interface CollapsibleSectionProps {
  title: string;
  sectionKey: string;
  storagePrefix?: string;
  defaultOpen?: boolean;
  count?: number;
  children: React.ReactNode;
}

function getStorageKey(prefix: string | undefined, sectionKey: string): string {
  return `codex-section-${prefix ?? "global"}-${sectionKey}`;
}

export function CollapsibleSection({
  title,
  sectionKey,
  storagePrefix,
  defaultOpen = true,
  count,
  children,
}: CollapsibleSectionProps) {
  const [open, setOpen] = useState(() => {
    if (typeof window === "undefined") return defaultOpen;
    const stored = localStorage.getItem(getStorageKey(storagePrefix, sectionKey));
    return stored !== null ? stored === "true" : defaultOpen;
  });

  const toggle = useCallback(() => {
    setOpen((prev) => {
      const next = !prev;
      localStorage.setItem(getStorageKey(storagePrefix, sectionKey), String(next));
      return next;
    });
  }, [storagePrefix, sectionKey]);

  return (
    <div className="mb-5">
      <button
        type="button"
        onClick={toggle}
        className="mb-2 flex w-full items-center gap-1.5 text-left"
      >
        <ChevronRight
          size={14}
          className={cn(
            "shrink-0 text-ink-muted transition-transform duration-150",
            open && "rotate-90",
          )}
        />
        <span className="font-mono text-[11px] font-medium uppercase tracking-[2.5px] text-ink-muted">
          {title}
        </span>
        {count !== undefined && (
          <span className="ml-1 text-[10px] text-ink-muted">({count})</span>
        )}
      </button>
      <div
        className={cn(
          "overflow-hidden transition-all duration-200",
          open ? "max-h-[5000px] opacity-100" : "max-h-0 opacity-0",
        )}
      >
        {children}
      </div>
    </div>
  );
}
```

**Step 4: Run tests**

Run: `pnpm test src/features/codex/ui/components/__tests__/collapsible-section.test.tsx`
Expected: PASS

**Step 5: Commit**

```bash
git add src/features/codex/ui/components/collapsible-section.tsx src/features/codex/ui/components/__tests__/collapsible-section.test.tsx
git commit -m "feat(codex): add CollapsibleSection with localStorage persistence"
```

---

## Task 4: Create Entry Page Route & Server Data Fetching

The new `/codex/[workId]/[entryId]` page that replaces the detail sidebar.

**Files:**
- Create: `app/(auth)/codex/[workId]/[entryId]/page.tsx`
- Create: `app/(auth)/codex/[workId]/[entryId]/loading.tsx`
- Modify: `src/features/codex/actions.ts` — add `updateCodexEntryFieldAction` for single-field updates

**Step 1: Add the single-field update server action**

This is the action that auto-save calls. It accepts a partial update (single field or small group of fields) and returns the updated entry.

Add to `src/features/codex/actions.ts`:

```typescript
// New schema for field-level updates (accepts any subset of entry fields)
// Reuses existing updateCodexEntryInputSchema but makes workId/entryId top-level

export async function updateCodexEntryFieldAction(input: {
  workId: string;
  entryId: string;
  fields: {
    name?: string;
    description?: string | null;
    attributes?: Record<string, unknown>;
    speechSamples?: string[];
    firstEpisode?: number | null;
    lastEpisode?: number | null;
    status?: "confirmed" | "draft";
  };
}): Promise<ActionResult<{ entry: CodexEntry }>> {
  // Validates with updateCodexEntryInputSchema
  // Calls updateCodexEntryForWorkForUser
  // Returns updated entry
}
```

**Step 2: Create the page Server Component**

```typescript
// app/(auth)/codex/[workId]/[entryId]/page.tsx
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireAuthWithClient } from "@/core/auth/auth-session";
import { createCodexRepository } from "@/features/codex/data/codex-repository";
import { createChangelogRepository } from "@/features/codex/data/changelog-repository";
import { createEntryLinksRepository } from "@/features/codex/data/codex-entry-links-repository";
import { CodexEntryPageContent } from "@/features/codex/ui/components/codex-entry-page-content";

interface EntryPageProps {
  params: Promise<{ workId: string; entryId: string }>;
}

export async function generateMetadata({ params }: EntryPageProps): Promise<Metadata> {
  // Fetch entry name for title
}

export default async function CodexEntryPage({ params }: EntryPageProps) {
  const { workId, entryId } = await params;
  const { supabaseClient } = await requireAuthWithClient();

  const codexRepo = createCodexRepository();
  const changelogRepo = createChangelogRepository();
  const linksRepo = createEntryLinksRepository();

  // Parallel fetch: entry + changelog + links + all entries (for links section)
  const [entry, changelog, links, allEntries] = await Promise.all([
    codexRepo.getCodexEntryByIdForWork(supabaseClient, workId, entryId),
    changelogRepo.listForEntry(supabaseClient, workId, entryId),
    linksRepo.listForEntry(supabaseClient, workId, entryId),
    codexRepo.listCodexEntriesForWork(supabaseClient, workId),
  ]);

  if (!entry) notFound();

  return (
    <CodexEntryPageContent
      entry={entry}
      changelog={changelog}
      entryLinks={links}
      allEntries={allEntries}
      workId={workId}
    />
  );
}
```

**Step 3: Create loading skeleton**

```typescript
// app/(auth)/codex/[workId]/[entryId]/loading.tsx
export default function EntryPageLoading() {
  return (
    <main className="mx-auto max-w-3xl p-7">
      {/* Breadcrumb skeleton */}
      <div className="mb-6 h-4 w-32 animate-pulse rounded bg-bg-alt" />
      {/* Name skeleton */}
      <div className="mb-4 h-8 w-64 animate-pulse rounded bg-bg-alt" />
      {/* Grade + episode range */}
      <div className="mb-8 flex gap-4">
        <div className="h-6 w-12 animate-pulse rounded bg-bg-alt" />
        <div className="h-6 w-24 animate-pulse rounded bg-bg-alt" />
      </div>
      {/* Section skeletons */}
      {[1, 2, 3, 4].map((i) => (
        <div key={i} className="mb-6">
          <div className="mb-2 h-3 w-16 animate-pulse rounded bg-bg-alt" />
          <div className="h-16 animate-pulse rounded bg-bg-alt" />
        </div>
      ))}
    </main>
  );
}
```

**Step 4: Run typecheck**

Run: `pnpm typecheck`
Expected: PASS (the page is a server component with proper async params)

**Step 5: Commit**

```bash
git add "app/(auth)/codex/[workId]/[entryId]/page.tsx" "app/(auth)/codex/[workId]/[entryId]/loading.tsx" src/features/codex/actions.ts
git commit -m "feat(codex): add entry page route with server-side data fetching"
```

---

## Task 5: Build `CodexEntryPageContent` — The Core Entry Page

The main client component that renders all inline-editable sections.

**Files:**
- Create: `src/features/codex/ui/components/codex-entry-page-content.tsx`
- Test: `src/features/codex/ui/components/__tests__/codex-entry-page-content.test.tsx`

**Step 1: Write integration test**

```typescript
// src/features/codex/ui/components/__tests__/codex-entry-page-content.test.tsx
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CodexEntryPageContent } from "../codex-entry-page-content";
import type { CodexEntry } from "@/core/types/codex";

vi.mock("@/features/codex/actions", () => ({
  updateCodexEntryFieldAction: vi.fn().mockResolvedValue({ success: true, data: { entry: {} } }),
  deleteCodexEntryAction: vi.fn().mockResolvedValue({ success: true }),
  createEntryLinkAction: vi.fn(),
  updateEntryLinkAction: vi.fn(),
  deleteEntryLinkAction: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
}));

const MOCK_ENTRY: CodexEntry = {
  id: "entry-1",
  workId: "work-1",
  category: "character",
  name: "강해린",
  description: "천재 검사",
  attributes: { appearance: "은발에 붉은 눈", grade: "A", skills: ["검술 S급", "마력 감지"] },
  speechSamples: ["너 따위가 감히..."],
  status: "confirmed",
  firstEpisode: 1,
  lastEpisode: 150,
  createdAt: "2026-01-01T00:00:00Z",
  updatedAt: "2026-01-01T00:00:00Z",
};

describe("CodexEntryPageContent", () => {
  it("renders entry name as editable heading", () => {
    render(
      <CodexEntryPageContent
        entry={MOCK_ENTRY}
        changelog={[]}
        entryLinks={[]}
        allEntries={[MOCK_ENTRY]}
        workId="work-1"
      />,
    );
    expect(screen.getByText("강해린")).toBeInTheDocument();
  });

  it("renders all collapsible sections", () => {
    render(
      <CodexEntryPageContent
        entry={MOCK_ENTRY}
        changelog={[]}
        entryLinks={[]}
        allEntries={[MOCK_ENTRY]}
        workId="work-1"
      />,
    );
    expect(screen.getByText("설명")).toBeInTheDocument();
    expect(screen.getByText("외모")).toBeInTheDocument();
    expect(screen.getByText("스킬")).toBeInTheDocument();
    expect(screen.getByText("대사 샘플")).toBeInTheDocument();
    expect(screen.getByText("연결")).toBeInTheDocument();
  });

  it("shows save status indicator", async () => {
    render(
      <CodexEntryPageContent
        entry={MOCK_ENTRY}
        changelog={[]}
        entryLinks={[]}
        allEntries={[MOCK_ENTRY]}
        workId="work-1"
      />,
    );
    // Initially shows "저장됨" or nothing
    // After editing, should show "저장 중..." then "저장됨"
  });

  it("renders back navigation link", () => {
    render(
      <CodexEntryPageContent
        entry={MOCK_ENTRY}
        changelog={[]}
        entryLinks={[]}
        allEntries={[MOCK_ENTRY]}
        workId="work-1"
      />,
    );
    expect(screen.getByText("코덱스")).toBeInTheDocument();
  });

  it("shows inline delete confirmation on delete click", async () => {
    render(
      <CodexEntryPageContent
        entry={MOCK_ENTRY}
        changelog={[]}
        entryLinks={[]}
        allEntries={[MOCK_ENTRY]}
        workId="work-1"
      />,
    );
    await userEvent.click(screen.getByLabelText("삭제"));
    expect(screen.getByText(/정말 삭제하시겠습니까/)).toBeInTheDocument();
  });
});
```

**Step 2: Run test to verify failure**

Run: `pnpm test src/features/codex/ui/components/__tests__/codex-entry-page-content.test.tsx`
Expected: FAIL

**Step 3: Implement `CodexEntryPageContent`**

This is the largest component. It should:
- Render breadcrumb bar with back link, save status, and delete button
- Render entry name as `EditableText` with `as="h1"`
- Render category chip (read-only), grade as `EditableSelect`, status as toggle, episode range as inline number inputs
- Render category-specific attribute sections using `CollapsibleSection` + appropriate editable components
- Render speech samples section (character only) with editable list
- Render skills section with `PillInput`
- Render `EntryLinksSection` and `LinkSuggestionsSection`
- Render changelog section (read-only, collapsible)
- Wire all field changes through `useCodexAutoSave` to `updateCodexEntryFieldAction`
- Handle delete with inline confirmation bar + 3-second undo toast

Use `CATEGORY_FIELDS` from `codex-constants.ts` to dynamically render attribute fields per category.

The component maintains a local copy of the entry in state. Each field edit:
1. Updates local state immediately (optimistic)
2. Queues auto-save with the changed fields
3. On save success: local state stays as-is
4. On save error: reverts the field to server value

**Step 4: Run tests**

Run: `pnpm test src/features/codex/ui/components/__tests__/codex-entry-page-content.test.tsx`
Expected: PASS

**Step 5: Commit**

```bash
git add src/features/codex/ui/components/codex-entry-page-content.tsx src/features/codex/ui/components/__tests__/codex-entry-page-content.test.tsx
git commit -m "feat(codex): add CodexEntryPageContent with inline editing and auto-save"
```

---

## Task 6: Create New Entry Page + Category Picker + Templates

The `/codex/[workId]/new` route with inline category picker and template selection.

**Files:**
- Create: `app/(auth)/codex/[workId]/new/page.tsx`
- Create: `src/features/codex/ui/components/category-picker.tsx`
- Create: `src/features/codex/ui/components/template-picker.tsx`
- Modify: `src/features/codex/ui/codex-constants.ts` — add template definitions

**Step 1: Add template definitions to constants**

```typescript
// Add to codex-constants.ts

export interface CodexTemplate {
  id: string;
  label: string;
  description: string;
  defaults: {
    grade?: string;
    status?: "confirmed" | "draft";
    attributes?: Record<string, unknown>;
  };
}

export const CATEGORY_TEMPLATES: Partial<Record<CodexCategory, CodexTemplate[]>> = {
  character: [
    {
      id: "protagonist",
      label: "주인공 템플릿",
      description: "등급 A, 확정 상태로 시작",
      defaults: { grade: "A", status: "confirmed", attributes: {} },
    },
    {
      id: "supporting",
      label: "조연 템플릿",
      description: "등급 C로 시작",
      defaults: { grade: "C", status: "draft", attributes: {} },
    },
  ],
};
```

**Step 2: Create `CategoryPicker`**

Small popover with 7 category icons. On click, calls `onSelect(category)`.

```typescript
// src/features/codex/ui/components/category-picker.tsx
"use client";

import type { CodexCategory } from "@/core/types/codex";
import { CategoryIcon, getCategoryLabel } from "@/features/codex/ui/components/category-icon";

interface CategoryPickerProps {
  onSelect: (category: CodexCategory) => void;
}

const CATEGORIES: CodexCategory[] = [
  "character", "place", "item", "skill", "organization", "event", "custom",
];

export function CategoryPicker({ onSelect }: CategoryPickerProps) {
  return (
    <div className="grid grid-cols-4 gap-2 p-3 sm:grid-cols-7">
      {CATEGORIES.map((cat) => (
        <button
          key={cat}
          type="button"
          onClick={() => onSelect(cat)}
          className="flex flex-col items-center gap-1.5 rounded-lg p-2 text-ink-muted transition-colors hover:bg-bg-alt hover:text-ink"
        >
          <CategoryIcon category={cat} size={20} showBackground />
          <span className="text-[10px] font-medium">{getCategoryLabel(cat)}</span>
        </button>
      ))}
    </div>
  );
}
```

**Step 3: Create `TemplatePicker`**

Shows "빈 항목" + category-specific templates. On click, calls `onSelect(template | null)`.

**Step 4: Create the new entry page route**

```typescript
// app/(auth)/codex/[workId]/new/page.tsx
// Server component that reads ?category= search param
// If category provided: creates entry via action, redirects to /codex/[workId]/[newEntryId]
// If no category: renders CategoryPicker + TemplatePicker client component
```

The page either:
- Shows category picker if no `?category=` param
- Creates a blank/template entry and redirects if category is provided

**Step 5: Test and commit**

Run: `pnpm typecheck && pnpm test`

```bash
git add "app/(auth)/codex/[workId]/new/page.tsx" src/features/codex/ui/components/category-picker.tsx src/features/codex/ui/components/template-picker.tsx src/features/codex/ui/codex-constants.ts
git commit -m "feat(codex): add new entry creation flow with category picker and templates"
```

---

## Task 7: Build Table View Component

The spreadsheet-style view with editable cells, sorting, and bulk actions.

**Files:**
- Create: `src/features/codex/ui/components/codex-table-view.tsx`
- Test: `src/features/codex/ui/components/__tests__/codex-table-view.test.tsx`

**Step 1: Write test**

```typescript
// Test structure:
// - Renders column headers (이름, 유형, 등급, 상태, 등장 회차, 연결 수, 스킬, 설명)
// - Renders entry rows with correct data
// - Name click navigates to entry page (via Link)
// - Grade cell click opens inline dropdown
// - Status cell click toggles draft/confirmed
// - Checkbox selects row, shows bulk action bar
// - "+" row at bottom creates new entry on Enter
// - Column header click sorts ascending/descending
```

**Step 2: Implement `CodexTableView`**

The table should:
- Use `<table>` with sticky header row
- Each row = one codex entry (all categories unified)
- Editable cells: grade (EditableSelect), status (toggle button), episode range (inline inputs), description (expandable textarea), skills (PillInput)
- Name column: `<Link href="/codex/[workId]/[entryId]">` with double-click for inline rename
- Checkbox column for bulk select
- Sort state: `{ column: string, direction: "asc" | "desc" }`, toggle on header click
- Bulk action bar: floating fixed bottom when rows selected
- Inline create row: permanent "+" row at bottom

Each cell edit calls `updateCodexEntryFieldAction` directly (instant save, no debounce — table edits are discrete).

**Step 3: Test and commit**

Run: `pnpm test src/features/codex/ui/components/__tests__/codex-table-view.test.tsx`

```bash
git add src/features/codex/ui/components/codex-table-view.tsx src/features/codex/ui/components/__tests__/codex-table-view.test.tsx
git commit -m "feat(codex): add table view with editable cells and bulk actions"
```

---

## Task 8: Update List Page — Add Table View + Link Navigation

Wire the table view into the main codex page and change cards to navigate via Link.

**Files:**
- Modify: `src/features/codex/ui/components/codex-page-content.tsx`
- Modify: `src/features/codex/ui/components/codex-header.tsx` — add "table" to view mode
- Modify: `src/features/codex/ui/components/character-card.tsx` — use `<Link>` instead of `onClick`
- Modify: `src/features/codex/ui/components/character-card-grid.tsx`
- Modify: `src/features/codex/ui/components/world-entry-row.tsx` — use `<Link>`
- Modify: `src/features/codex/ui/hooks/use-codex-filters.ts` — add "table" to `ViewMode`

**Step 1: Add "table" to ViewMode type**

In `use-codex-filters.ts`, update `ViewMode = "grid" | "list" | "table"`.

**Step 2: Update CodexHeader**

Add table icon button (LayoutGrid for grid, List for list, Table for table).

**Step 3: Update card/row components**

Change `onClick` prop to render as `<Link href={/codex/${workId}/${entry.id}}>` for navigation. This enables Next.js prefetching on hover.

**Step 4: Update CodexPageContent**

- Remove all detail panel state (`selectedEntry`, `changelog`, `entryLinks`, `pendingSuggestions`)
- Remove `CodexDetailPanel`, `CharacterDetailView`, `WorldDetailView` imports
- Remove `ResizeHandle`, `useResizable`, `useMediaQuery` (no longer needed)
- Add conditional: when `viewMode === "table"`, render `<CodexTableView entries={...} />`
- Remove `handleSelectEntry` async function (no more client-side data fetching)
- Remove edit/delete modal state and handlers
- Keep the create flow — but change to navigate to `/codex/[workId]/new`

**Step 5: Test and commit**

Run: `pnpm typecheck && pnpm lint && pnpm test`

```bash
git add -A  # Multiple files changed
git commit -m "feat(codex): integrate table view, Link navigation, remove detail panel"
```

---

## Task 9: Remove Old Modal Components

Clean up the deleted components and their imports.

**Files:**
- Delete: `src/features/codex/ui/components/codex-create-modal.tsx`
- Delete: `src/features/codex/ui/components/codex-edit-modal.tsx`
- Delete: `src/features/codex/ui/components/codex-delete-modal.tsx`
- Delete: `src/features/codex/ui/components/codex-detail-panel.tsx`
- Delete: `src/features/codex/ui/components/character-detail-view.tsx`
- Delete: `src/features/codex/ui/components/world-detail-view.tsx`
- Delete: `src/features/codex/ui/components/__tests__/codex-create-modal.test.tsx`
- Delete: `src/features/codex/ui/components/__tests__/codex-delete-modal.test.tsx`
- Modify: `src/features/codex/ui/components/codex-page-content.tsx` — remove all modal/detail imports
- Modify: `src/features/codex/ui/components/__tests__/codex-page-content.test.tsx` — rewrite for new structure

**Step 1: Delete old files**

```bash
rm src/features/codex/ui/components/codex-create-modal.tsx
rm src/features/codex/ui/components/codex-edit-modal.tsx
rm src/features/codex/ui/components/codex-delete-modal.tsx
rm src/features/codex/ui/components/codex-detail-panel.tsx
rm src/features/codex/ui/components/character-detail-view.tsx
rm src/features/codex/ui/components/world-detail-view.tsx
rm src/features/codex/ui/components/__tests__/codex-create-modal.test.tsx
rm src/features/codex/ui/components/__tests__/codex-delete-modal.test.tsx
```

**Step 2: Remove stale imports from remaining files**

Grep for imports of deleted modules and remove them.

**Step 3: Rewrite `codex-page-content.test.tsx`**

The test should now verify:
- Grid/list/table view switching
- Search + filtering
- "+" button navigates to `/codex/[workId]/new`
- No modal rendering
- No detail panel rendering

**Step 4: Run full verification**

Run: `pnpm typecheck && pnpm lint && pnpm test`

**Step 5: Commit**

```bash
git add -A
git commit -m "refactor(codex): remove modal and detail panel components"
```

---

## Task 10: Full Verification & Cleanup

**Step 1: Run full test suite**

```bash
pnpm typecheck && pnpm lint && pnpm test
```

Fix any remaining issues.

**Step 2: Check for unused imports/exports**

Run: `pnpm lint` — should catch unused imports.

Manually verify:
- No references to deleted modal components
- No references to `CodexDetailPanel`
- No references to `CharacterDetailView` or `WorldDetailView`
- `ResizeHandle` and `useResizable` may still be used elsewhere (editor) — don't delete if so

**Step 3: Verify routes work**

- `/codex/[workId]` — list page with grid/list/table views
- `/codex/[workId]/[entryId]` — full entry page with inline editing
- `/codex/[workId]/new` — new entry creation flow

**Step 4: Final commit**

```bash
git add -A
git commit -m "chore(codex): cleanup unused code and verify all routes"
```

---

## Decision Log

| Decision | Rationale |
|----------|-----------|
| Route per entry instead of sidebar | Full width needed for editing long text; simpler code (one component not two) |
| Auto-save with 1s debounce | Faster than editor's 30s (codex fields are short); matches Notion feel |
| Table cells save instantly (no debounce) | Discrete edits (dropdown select, toggle) don't need debounce |
| Keep `CATEGORY_FIELDS` config | Already works well for dynamic form rendering |
| localStorage for collapse state | Lightweight, per-browser, doesn't need server storage |
| Built-in templates only | User-created templates add DB complexity; defer to future |
| Unified list in table view | All categories in one table with category column; simpler than split views |

## Dependencies

```
Task 1 (auto-save hook) ← Task 5 (entry page content)
Task 2 (editable fields) ← Task 5 (entry page content)
Task 3 (collapsible section) ← Task 5 (entry page content)
Task 4 (entry page route) ← Task 5 (entry page content)
Task 5 (entry page content) ← Task 8 (update list page)
Task 6 (new entry page) — independent
Task 7 (table view) ← Task 8 (update list page)
Task 8 (update list page) ← Task 9 (remove old modals)
Task 9 (remove old modals) ← Task 10 (verification)
```

Parallelizable:
- Tasks 1, 2, 3 can be done in parallel
- Task 6 can be done in parallel with Tasks 7–8
- Task 4 can start once Tasks 1–3 are done

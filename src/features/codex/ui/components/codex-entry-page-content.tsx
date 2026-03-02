"use client";

import type { CodexEntry, CodexChangelog, CodexEntryLink } from "@/core/types/codex";

interface CodexEntryPageContentProps {
  entry: CodexEntry;
  changelog: CodexChangelog[];
  entryLinks: CodexEntryLink[];
  allEntries: CodexEntry[];
  workId: string;
}

/**
 * Stub component — will be fully implemented in Task 5.
 */
export function CodexEntryPageContent({
  entry,
}: CodexEntryPageContentProps) {
  return (
    <main className="mx-auto max-w-3xl p-7">
      <h1 className="text-2xl font-bold text-ink">{entry.name}</h1>
      <p className="mt-2 text-sm text-ink-muted">
        이 페이지는 Task 5에서 완성됩니다.
      </p>
    </main>
  );
}

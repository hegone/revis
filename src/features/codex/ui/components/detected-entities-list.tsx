"use client";

import { useMemo } from "react";
import type { CodexEntry } from "@/core/types/codex";
import { CategoryIcon, getCategoryLabel } from "./category-icon";
import { detectEntitiesInText, formatFieldValue } from "../codex-utils";

interface DetectedEntitiesListProps {
  entries: CodexEntry[];
  episodeText: string;
  onEntryClick: (entryId: string) => void;
}

export function DetectedEntitiesList({
  entries,
  episodeText,
  onEntryClick,
}: DetectedEntitiesListProps) {
  const detectedEntries = useMemo(
    () => detectEntitiesInText(episodeText, entries),
    [episodeText, entries],
  );

  if (detectedEntries.length === 0) return null;

  return (
    <div className="flex flex-col gap-1 pb-2">
      <p className="px-1 pb-1 text-xs font-medium text-ink-muted">
        이 회차 등장 설정 &middot; {detectedEntries.length}
      </p>
      {detectedEntries.map((entry) => {
        const firstAttr = getFirstAttribute(entry);
        return (
          <button
            key={entry.id}
            type="button"
            onClick={() => onEntryClick(entry.id)}
            className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-bg-alt"
          >
            <CategoryIcon category={entry.category} size={13} />
            <span className="min-w-0 flex-1 truncate text-[13px] text-ink">
              {entry.name}
            </span>
            {firstAttr && (
              <span className="shrink-0 truncate text-[11px] text-ink-muted" style={{ maxWidth: 100 }}>
                {firstAttr}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/** Picks the first non-empty attribute value for a compact preview. */
function getFirstAttribute(entry: CodexEntry): string | null {
  // Check category label as fallback context
  const label = getCategoryLabel(entry.category);

  for (const value of Object.values(entry.attributes)) {
    const formatted = formatFieldValue(value);
    if (formatted) return formatted;
  }

  return label;
}

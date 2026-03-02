"use client";

import { useMemo } from "react";
import type { CodexEntry, CodexCategory } from "@/core/types/codex";
import { CategoryIcon, getCategoryLabel } from "@/features/codex/ui/components/category-icon";

interface CodexStatsBarProps {
  entries: CodexEntry[];
}

const CATEGORY_ORDER: CodexCategory[] = [
  "character",
  "place",
  "item",
  "skill",
  "organization",
  "event",
  "faction",
  "race",
  "rule",
  "timeline",
  "quest",
  "title",
];

export function CodexStatsBar({ entries }: CodexStatsBarProps) {
  const counts = useMemo(() => {
    const map = new Map<CodexCategory, number>();
    for (const entry of entries) {
      map.set(entry.category, (map.get(entry.category) ?? 0) + 1);
    }
    return map;
  }, [entries]);

  // Only show categories that have entries
  const visibleCategories = CATEGORY_ORDER.filter((cat) => (counts.get(cat) ?? 0) > 0);

  if (visibleCategories.length === 0) return null;

  return (
    <div className="border-b border-border-light bg-bg-alt/50 px-6 py-3">
      <div className="flex flex-wrap gap-4 sm:gap-6">
        {visibleCategories.map((category) => (
          <div key={category} className="flex items-center gap-2">
            <CategoryIcon category={category} size={18} showBackground />
            <span className="font-mono text-lg font-bold text-ink">
              {counts.get(category) ?? 0}
            </span>
            <span className="text-xs text-ink-muted">
              {getCategoryLabel(category)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

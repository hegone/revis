"use client";

import { useMemo, useState, useEffect } from "react";
import { Globe } from "lucide-react";
import type { CodexCategory, CodexEntry, CodexChangelog } from "@/core/types/codex";
import { EmptyState } from "@/core/ui/empty-state";
import { WorldEntryRow } from "@/features/codex/ui/components/world-entry-row";
import { isInEpRange } from "@/features/codex/ui/codex-utils";
import { cn } from "@/core/utils/cn";

type WorldCategory = Exclude<CodexCategory, "character">;
type WorldFilterValue = WorldCategory | "all";

export type WorldSortKey = "updated" | "episode" | "name";

interface WorldEntryListProps {
  entries: CodexEntry[];
  recentChanges: CodexChangelog[];
  worldFilter: WorldFilterValue;
  onWorldFilterChange: (value: WorldFilterValue) => void;
  worldSort: WorldSortKey;
  onWorldSortChange: (value: WorldSortKey) => void;
  epRange: { from: number | null; to: number | null };
  showSectionTitle?: boolean;
  onSelect: (entry: CodexEntry) => void;
}

const WORLD_CATEGORY_TABS: { value: WorldFilterValue; label: string }[] = [
  { value: "all", label: "전체" },
  { value: "place", label: "장소" },
  { value: "item", label: "아이템" },
  { value: "skill", label: "스킬" },
  { value: "organization", label: "조직" },
  { value: "event", label: "이벤트" },
  { value: "custom", label: "커스텀" },
];

const SORT_OPTIONS: { value: WorldSortKey; label: string }[] = [
  { value: "updated", label: "최근 변경순" },
  { value: "episode", label: "등장순" },
  { value: "name", label: "이름순" },
];

function sortEntries(entries: CodexEntry[], sortKey: WorldSortKey): CodexEntry[] {
  return [...entries].sort((a, b) => {
    switch (sortKey) {
      case "updated":
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      case "episode":
        return (a.firstEpisode ?? Infinity) - (b.firstEpisode ?? Infinity);
      case "name":
        return a.name.localeCompare(b.name, "ko");
    }
  });
}

export function WorldEntryList({
  entries,
  recentChanges,
  worldFilter,
  onWorldFilterChange,
  worldSort,
  onWorldSortChange,
  epRange,
  showSectionTitle = true,
  onSelect,
}: WorldEntryListProps) {
  const aiChangeEntryIds = useMemo(() => {
    const ids = new Set<string>();
    for (const change of recentChanges) {
      if (!change.confirmedByAuthor) {
        ids.add(change.codexEntryId);
      }
    }
    return ids;
  }, [recentChanges]);
  const filtered = useMemo(() => {
    const byCategory =
      worldFilter === "all"
        ? entries
        : entries.filter((e) => e.category === worldFilter);
    return sortEntries(byCategory, worldSort);
  }, [entries, worldFilter, worldSort]);

  // Only animate on initial mount — skip stagger on filter/search changes
  const [hasAnimated, setHasAnimated] = useState(false);
  useEffect(() => {
    const timeout = setTimeout(() => setHasAnimated(true), filtered.length * 60 + 300);
    return () => clearTimeout(timeout);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- mount-only

  const hasActiveRange = epRange.from !== null || epRange.to !== null;

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        {showSectionTitle ? (
          <h2 className="font-serif text-xl font-bold text-ink">세계관</h2>
        ) : (
          <div />
        )}

        {/* Sort dropdown */}
        <select
          value={worldSort}
          onChange={(e) => onWorldSortChange(e.target.value as WorldSortKey)}
          aria-label="세계관 정렬 기준"
          className="rounded-md border border-border bg-surface px-2 py-1 text-xs text-ink-muted focus:border-coral focus:outline-none focus:ring-2 focus:ring-coral/20"
        >
          {SORT_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {/* Category filter tabs */}
      <div className="mb-3 flex gap-1 overflow-x-auto">
        {WORLD_CATEGORY_TABS.map((tab) => (
          <button
            key={tab.value}
            type="button"
            onClick={() => onWorldFilterChange(tab.value)}
            className={cn(
              "shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
              worldFilter === tab.value
                ? "bg-coral-light text-coral font-bold"
                : "text-ink-muted hover:bg-bg-alt hover:text-ink",
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Entries */}
      {filtered.length > 0 ? (
        <div className="flex flex-col">
          {filtered.map((entry, index) => (
            <div
              key={entry.id}
              className={hasAnimated ? undefined : "animate-card-enter"}
              style={hasAnimated ? undefined : { animationDelay: `${index * 60}ms` }}
            >
              <WorldEntryRow
                entry={entry}
                dimmed={hasActiveRange && !isInEpRange(entry, epRange)}
                hasAiChanges={aiChangeEntryIds.has(entry.id)}
                onClick={() => onSelect(entry)}
              />
            </div>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<Globe size={24} />}
          title={
            worldFilter !== "all"
              ? "해당 카테고리의 설정이 없습니다"
              : "등록된 세계관 설정이 없습니다"
          }
          description="새 설정에서 장소, 아이템 등을 추가해보세요."
        />
      )}
    </div>
  );
}

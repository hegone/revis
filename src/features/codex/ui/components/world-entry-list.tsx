"use client";

import { useMemo, useState, useEffect, useCallback } from "react";
import { Globe } from "lucide-react";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import type { CodexCategory, CodexEntry, CodexChangelog } from "@/core/types/codex";
import { EmptyState } from "@/core/ui/empty-state";
import { WorldEntryRow } from "@/features/codex/ui/components/world-entry-row";
import { SortableItem } from "@/features/codex/ui/components/sortable-item";
import { SortPills } from "@/features/codex/ui/components/sort-pills";
import { useEntrySortOrder } from "@/features/codex/ui/hooks/use-entry-sort-order";
import { isInEpRange } from "@/features/codex/ui/codex-utils";
import { cn } from "@/core/utils/cn";

type WorldCategory = Exclude<CodexCategory, "character">;
type WorldFilterValue = WorldCategory | "all";

export type WorldSortKey = "updated" | "episode" | "name";

interface WorldEntryListProps {
  entries: CodexEntry[];
  workId: string;
  recentChanges: CodexChangelog[];
  worldFilter: WorldFilterValue;
  onWorldFilterChange: (value: WorldFilterValue) => void;
  worldSort: WorldSortKey;
  onWorldSortChange: (value: WorldSortKey) => void;
  epRange: { from: number | null; to: number | null };
  hasSearchQuery?: boolean;
  showSectionTitle?: boolean;
  onCreateClick?: () => void;
}

const WORLD_CATEGORY_TABS: { value: WorldFilterValue; label: string }[] = [
  { value: "all", label: "전체" },
  { value: "place", label: "장소" },
  { value: "item", label: "아이템" },
  { value: "skill", label: "스킬" },
  { value: "organization", label: "조직" },
  { value: "event", label: "이벤트" },
  { value: "faction", label: "세력" },
  { value: "race", label: "종족" },
  { value: "rule", label: "법칙" },
  { value: "timeline", label: "시간선" },
  { value: "quest", label: "퀘스트" },
  { value: "title", label: "칭호" },
];

const SORT_OPTIONS: { value: WorldSortKey; label: string }[] = [
  { value: "updated", label: "최근 변경순" },
  { value: "episode", label: "등장순" },
  { value: "name", label: "이름순" },
];

/** Default sort direction per key (e.g. "updated" → newest first) */
const DEFAULT_SORT_DIR: Record<WorldSortKey, "asc" | "desc"> = {
  updated: "desc",
  episode: "asc",
  name: "asc",
};

function sortEntries(
  entries: CodexEntry[],
  sortKey: WorldSortKey,
  direction: "asc" | "desc",
): CodexEntry[] {
  const dir = direction === "desc" ? -1 : 1;
  return [...entries].sort((a, b) => {
    let cmp = 0;
    switch (sortKey) {
      case "updated":
        cmp = new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime();
        break;
      case "episode":
        cmp = (a.firstEpisode ?? Infinity) - (b.firstEpisode ?? Infinity);
        break;
      case "name":
        cmp = a.name.localeCompare(b.name, "ko");
        break;
    }
    return cmp * dir;
  });
}

export function WorldEntryList({
  entries,
  workId,
  recentChanges,
  worldFilter,
  onWorldFilterChange,
  worldSort,
  onWorldSortChange,
  epRange,
  hasSearchQuery,
  showSectionTitle = true,
  onCreateClick,
}: WorldEntryListProps) {
  const enableDnd = !hasSearchQuery;
  // Direction state — reset to default when sort key changes
  const [sortDir, setSortDir] = useState<"asc" | "desc">(DEFAULT_SORT_DIR[worldSort]);
  const [prevWorldSort, setPrevWorldSort] = useState(worldSort);
  if (prevWorldSort !== worldSort) {
    setPrevWorldSort(worldSort);
    setSortDir(DEFAULT_SORT_DIR[worldSort]);
  }

  const handleDirectionToggle = useCallback(() => {
    setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
  }, []);

  // Compute algorithmic sort first so DnD baseline matches visual order
  const algorithmicSorted = useMemo(
    () => sortEntries(entries, worldSort, sortDir),
    [entries, worldSort, sortDir],
  );

  // Per-section DnD order — pass sorted entries so first drag preserves visual order
  const { orderedEntries: dndOrdered, handleReorder, hasCustomOrder, clearCustomOrder } =
    useEntrySortOrder(workId, algorithmicSorted, "world");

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
    const source = hasCustomOrder ? dndOrdered : algorithmicSorted;
    if (worldFilter === "all") return source;
    return source.filter((e) => e.category === worldFilter);
  }, [algorithmicSorted, dndOrdered, worldFilter, hasCustomOrder]);

  // Only animate on initial mount — skip stagger on filter/search changes
  const [hasAnimated, setHasAnimated] = useState(false);
  useEffect(() => {
    const timeout = setTimeout(() => setHasAnimated(true), filtered.length * 60 + 300);
    return () => clearTimeout(timeout);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- mount-only

  const hasActiveRange = epRange.from !== null || epRange.to !== null;

  const filteredIds = useMemo(() => filtered.map((e) => e.id), [filtered]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
  );

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event;
      if (over && active.id !== over.id) {
        handleReorder(active.id as string, over.id as string);
      }
    },
    [handleReorder],
  );

  return (
    <div>
      {/* Title row */}
      {showSectionTitle && (
        <h2 className="mb-3 font-serif text-xl font-bold text-ink">세계관</h2>
      )}

      {/* Category tabs + sort — single row */}
      <div className="mb-4 flex items-center justify-between gap-3">
        <div role="tablist" aria-label="세계관 카테고리 필터" className="flex items-center overflow-x-auto rounded-lg border border-border bg-surface p-0.5">
          {WORLD_CATEGORY_TABS.map((tab) => (
            <button
              key={tab.value}
              type="button"
              role="tab"
              aria-selected={worldFilter === tab.value}
              onClick={() => onWorldFilterChange(tab.value)}
              className={cn(
                "shrink-0 rounded-md px-4 py-2 text-sm font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/50",
                worldFilter === tab.value
                  ? "bg-coral-light text-coral shadow-sm"
                  : "text-ink-muted hover:text-ink",
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Sort pills */}
        <SortPills
          options={SORT_OPTIONS}
          value={worldSort}
          onChange={(value) => {
            clearCustomOrder();
            setSortDir(DEFAULT_SORT_DIR[value]);
            onWorldSortChange(value);
          }}
          customActive={hasCustomOrder}
          direction={sortDir}
          onDirectionToggle={handleDirectionToggle}
        />
      </div>

      {/* Entries */}
      {filtered.length > 0 ? (
        enableDnd ? (
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={filteredIds} strategy={verticalListSortingStrategy}>
              <div className="flex flex-col">
                {filtered.map((entry, index) => (
                  <SortableItem key={entry.id} id={entry.id}>
                    <div
                      className={hasAnimated ? undefined : "animate-card-enter"}
                      style={hasAnimated ? undefined : { animationDelay: `${index * 60}ms` }}
                    >
                      <WorldEntryRow
                        entry={entry}
                        workId={workId}
                        dimmed={hasActiveRange && !isInEpRange(entry, epRange)}
                        hasAiChanges={aiChangeEntryIds.has(entry.id)}
                      />
                    </div>
                  </SortableItem>
                ))}
              </div>
            </SortableContext>
          </DndContext>
        ) : (
          <div className="flex flex-col">
            {filtered.map((entry) => (
              <WorldEntryRow
                key={entry.id}
                entry={entry}
                workId={workId}
                dimmed={hasActiveRange && !isInEpRange(entry, epRange)}
                hasAiChanges={aiChangeEntryIds.has(entry.id)}
              />
            ))}
          </div>
        )
      ) : (
        <EmptyState
          icon={<Globe size={32} />}
          title={
            worldFilter !== "all"
              ? "해당 카테고리의 설정이 없습니다"
              : "등록된 세계관 설정이 없습니다"
          }
          description="장소, 아이템, 스킬 등을 추가하여 세계관을 구축해보세요."
          action={
            onCreateClick && (
              <button
                type="button"
                onClick={onCreateClick}
                className="inline-flex items-center gap-1.5 rounded-lg bg-coral px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-coral-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/50 focus-visible:ring-offset-2"
              >
                <Globe size={16} />
                세계관 설정 추가
              </button>
            )
          }
        />
      )}
    </div>
  );
}

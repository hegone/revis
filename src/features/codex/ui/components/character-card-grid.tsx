"use client";

import { useMemo, useState, useEffect, useCallback } from "react";
import { Users, Search } from "lucide-react";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { SortableContext, rectSortingStrategy, verticalListSortingStrategy } from "@dnd-kit/sortable";
import type { CodexEntry } from "@/core/types/codex";
import { EmptyState } from "@/core/ui/empty-state";
import { CharacterCard } from "@/features/codex/ui/components/character-card";
import { CharacterListRow } from "@/features/codex/ui/components/character-list-row";
import { SortableItem } from "@/features/codex/ui/components/sortable-item";
import { SortPills } from "@/features/codex/ui/components/sort-pills";
import { useEntrySortOrder } from "@/features/codex/ui/hooks/use-entry-sort-order";
import type { CodexViewMode, CharacterSortKey } from "@/features/codex/ui/hooks/use-codex-filters";

const CHARACTER_SORT_OPTIONS: { value: CharacterSortKey; label: string }[] = [
  { value: "updated", label: "최근 변경" },
  { value: "episode", label: "등장순" },
  { value: "name", label: "이름순" },
  { value: "grade", label: "등급순" },
];

const GRADE_ORDER: Record<string, number> = {
  SSS: 0, SS: 1, S: 2, A: 3, B: 4, C: 5, D: 6, E: 7, F: 8, "?": 9,
};

/** Default sort direction per key (e.g. "updated" → newest first) */
const DEFAULT_SORT_DIR: Record<CharacterSortKey, "asc" | "desc"> = {
  updated: "desc",
  episode: "asc",
  name: "asc",
  grade: "asc",
};

function sortCharacters(
  entries: CodexEntry[],
  sortKey: CharacterSortKey,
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
      case "grade": {
        const ga = (a.attributes.grade as string) ?? "?";
        const gb = (b.attributes.grade as string) ?? "?";
        cmp = (GRADE_ORDER[ga] ?? 9) - (GRADE_ORDER[gb] ?? 9);
        break;
      }
    }
    return cmp * dir;
  });
}

interface CharacterCardGridProps {
  characters: CodexEntry[];
  workId: string;
  linkCountMap: Map<string, number>;
  membershipSummaryMap?: Map<string, string>;
  skillSummaryMap?: Map<string, string[]>;
  hasSearchQuery?: boolean;
  epRange: { from: number | null; to: number | null };
  viewMode?: CodexViewMode;
  showSectionTitle?: boolean;
  onCreateClick?: () => void;
  characterSort?: CharacterSortKey;
  onCharacterSortChange?: (value: CharacterSortKey) => void;
}

export function CharacterCardGrid({
  characters,
  workId,
  linkCountMap,
  membershipSummaryMap,
  skillSummaryMap,
  hasSearchQuery,
  epRange,
  viewMode = "grid",
  showSectionTitle = true,
  onCreateClick,
  characterSort = "updated",
  onCharacterSortChange,
}: CharacterCardGridProps) {
  const enableDnd = !hasSearchQuery;
  const [sortState, setSortState] = useState<{
    sortKey: CharacterSortKey;
    dir: "asc" | "desc";
  }>(() => ({
    sortKey: characterSort,
    dir: DEFAULT_SORT_DIR[characterSort],
  }));

  const effectiveSortDir =
    sortState.sortKey === characterSort ? sortState.dir : DEFAULT_SORT_DIR[characterSort];

  const handleDirectionToggle = useCallback(() => {
    setSortState((prev) => {
      const baseDir =
        prev.sortKey === characterSort ? prev.dir : DEFAULT_SORT_DIR[characterSort];
      return {
        sortKey: characterSort,
        dir: baseDir === "asc" ? "desc" : "asc",
      };
    });
  }, [characterSort]);

  // Compute algorithmic sort first so DnD baseline matches visual order
  const algorithmicSorted = useMemo(
    () => sortCharacters(characters, characterSort, effectiveSortDir),
    [characters, characterSort, effectiveSortDir],
  );

  // Per-section DnD + sort order — pass sorted entries so first drag preserves visual order
  const { orderedEntries: dndOrdered, handleReorder, hasCustomOrder, clearCustomOrder } =
    useEntrySortOrder(workId, algorithmicSorted, "characters");

  // Use DnD order when user has dragged, otherwise algorithmic sort
  const sorted = useMemo(() => {
    if (hasCustomOrder) return dndOrdered;
    return algorithmicSorted;
  }, [algorithmicSorted, dndOrdered, hasCustomOrder]);

  const entryIds = useMemo(() => sorted.map((c) => c.id), [sorted]);

  // Only animate on initial mount
  const [hasAnimated, setHasAnimated] = useState(false);
  useEffect(() => {
    const timeout = setTimeout(() => setHasAnimated(true), characters.length * 60 + 300);
    return () => clearTimeout(timeout);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- mount-only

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

  const handleSortChange = useCallback(
    (value: CharacterSortKey) => {
      clearCustomOrder();
      setSortState({ sortKey: value, dir: DEFAULT_SORT_DIR[value] });
      onCharacterSortChange?.(value);
    },
    [clearCustomOrder, onCharacterSortChange],
  );

  const strategy = viewMode === "list" ? verticalListSortingStrategy : rectSortingStrategy;

  if (characters.length === 0) {
    return hasSearchQuery ? (
      <EmptyState
        icon={<Search size={32} />}
        title="검색 결과에 해당하는 등장인물이 없습니다"
        description="다른 검색어를 시도해보세요."
      />
    ) : (
      <EmptyState
        icon={<Users size={32} />}
        title="등록된 등장인물이 없습니다"
        description="등장인물을 추가하여 캐릭터를 관리해보세요."
        action={
          onCreateClick && (
            <button
              type="button"
              onClick={onCreateClick}
              className="inline-flex items-center gap-1.5 rounded-lg bg-coral px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-coral-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/50 focus-visible:ring-offset-2"
            >
              <Users size={16} />
              등장인물 추가
            </button>
          )
        }
      />
    );
  }

  return (
    <div className="mb-8">
      {/* Title + sort pills */}
      <div className="mb-4 flex items-center justify-between gap-3">
        {showSectionTitle ? (
          <h2 className="font-serif text-xl font-bold text-ink">등장인물</h2>
        ) : (
          <div />
        )}
        {onCharacterSortChange && (
          <SortPills
            options={CHARACTER_SORT_OPTIONS}
            value={characterSort}
            onChange={handleSortChange}
            customActive={hasCustomOrder}
            direction={effectiveSortDir}
            onDirectionToggle={handleDirectionToggle}
          />
        )}
      </div>

      {enableDnd ? (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={entryIds} strategy={strategy}>
            {viewMode === "list" ? (
              <div className="flex flex-col">
                {sorted.map((character, index) => (
                  <SortableItem key={character.id} id={character.id}>
                    <div
                      className={hasAnimated ? undefined : "animate-card-enter"}
                      style={hasAnimated ? undefined : { animationDelay: `${index * 60}ms` }}
                    >
                      <CharacterListRow
                        entry={character}
                        workId={workId}
                        epRange={epRange}
                        membershipSummary={membershipSummaryMap?.get(character.id)}
                        skillSummaries={skillSummaryMap?.get(character.id)}
                      />
                    </div>
                  </SortableItem>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {sorted.map((character, index) => (
                  <SortableItem key={character.id} id={character.id}>
                    <div
                      className={hasAnimated ? "h-full" : "h-full animate-card-enter"}
                      style={hasAnimated ? undefined : { animationDelay: `${index * 60}ms` }}
                    >
                      <CharacterCard
                        entry={character}
                        workId={workId}
                        linkCount={linkCountMap.get(character.id) ?? 0}
                        epRange={epRange}
                        membershipSummary={membershipSummaryMap?.get(character.id)}
                        skillSummaries={skillSummaryMap?.get(character.id)}
                      />
                    </div>
                  </SortableItem>
                ))}
              </div>
            )}
          </SortableContext>
        </DndContext>
      ) : viewMode === "list" ? (
        <div className="flex flex-col">
          {sorted.map((character) => (
            <CharacterListRow
              key={character.id}
              entry={character}
              workId={workId}
              epRange={epRange}
              membershipSummary={membershipSummaryMap?.get(character.id)}
              skillSummaries={skillSummaryMap?.get(character.id)}
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {sorted.map((character) => (
            <div key={character.id} className="h-full">
              <CharacterCard
                entry={character}
                workId={workId}
                linkCount={linkCountMap.get(character.id) ?? 0}
                epRange={epRange}
                membershipSummary={membershipSummaryMap?.get(character.id)}
                skillSummaries={skillSummaryMap?.get(character.id)}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

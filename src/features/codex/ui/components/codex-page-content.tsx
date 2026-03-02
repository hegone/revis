"use client";

import { useState, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import type { CodexEntry, CharacterRelation, CodexChangelog } from "@/core/types/codex";
import { EmptyState } from "@/core/ui/empty-state";
import { CodexHeader } from "@/features/codex/ui/components/codex-header";
import { CharacterCardGrid } from "@/features/codex/ui/components/character-card-grid";
import { WorldEntryList } from "@/features/codex/ui/components/world-entry-list";
import { CodexTableView } from "@/features/codex/ui/components/codex-table-view";
import { useCodexFilters } from "@/features/codex/ui/hooks/use-codex-filters";
import { listCharacterRelationsAction } from "@/features/codex/actions";

interface CodexPageContentProps {
  workId: string;
  initialEntries: CodexEntry[];
  initialRelations: CharacterRelation[];
}

export function CodexPageContent({
  workId,
  initialEntries,
  initialRelations,
}: CodexPageContentProps) {
  const router = useRouter();
  const [entries, setEntries] = useState(initialEntries);
  const [relations, setRelations] = useState(initialRelations);
  const [recentChanges] = useState<CodexChangelog[]>([]);

  const filters = useCodexFilters(entries, workId);

  const showCharacters = filters.tab === "all" || filters.tab === "characters";
  const showWorld = filters.tab === "all" || filters.tab === "world";
  const showSectionTitles = filters.tab === "all";
  const showViewToggle = filters.tab !== "world";

  // Combined matching entries for quick-jump dropdown
  const matchingEntries = useMemo(() => {
    if (!filters.search.trim()) return [];
    return [...filters.filteredCharacters, ...filters.filteredWorldEntries].slice(0, 8);
  }, [filters.search, filters.filteredCharacters, filters.filteredWorldEntries]);

  const handleQuickSelect = useCallback(
    (entry: CodexEntry) => {
      router.push(`/codex/${workId}/${entry.id}`);
    },
    [router, workId],
  );

  const handleEntryCreated = useCallback(
    async (newEntry: CodexEntry) => {
      setEntries((prev) => [newEntry, ...prev]);

      if (newEntry.category === "character") {
        const relResult = await listCharacterRelationsAction({ workId });
        if (relResult.success) {
          setRelations(relResult.data.relations);
        }
      }
    },
    [workId],
  );

  const handleEntryUpdated = useCallback(
    async (updatedEntry: CodexEntry) => {
      setEntries((prev) =>
        prev.map((e) => (e.id === updatedEntry.id ? updatedEntry : e)),
      );

      if (updatedEntry.category === "character") {
        const relResult = await listCharacterRelationsAction({ workId });
        if (relResult.success) {
          setRelations(relResult.data.relations);
        }
      }
    },
    [workId],
  );

  const handleEntryDeleted = useCallback(
    (entryId: string) => {
      setEntries((prev) => prev.filter((e) => e.id !== entryId));
    },
    [],
  );

  // Check if visible sections are empty for search empty state
  const visibleEmpty =
    (showCharacters ? filters.filteredCharacters.length === 0 : true) &&
    (showWorld ? filters.filteredWorldEntries.length === 0 : true);

  // All filtered entries combined (for table view)
  const allFilteredEntries = useMemo(() => {
    return [...filters.filteredCharacters, ...filters.filteredWorldEntries];
  }, [filters.filteredCharacters, filters.filteredWorldEntries]);

  return (
    <main className="flex flex-1 overflow-hidden">
      {/* Scrollable content area */}
      <div className="min-w-0 flex-1 overflow-y-auto p-7">
        <CodexHeader
          search={filters.search}
          onSearchChange={filters.setSearch}
          statusFilter={filters.statusFilter}
          onStatusFilterChange={filters.setStatusFilter}
          tab={filters.tab}
          onTabChange={filters.setTab}
          viewMode={filters.viewMode}
          onViewModeChange={filters.setViewMode}
          showViewToggle={showViewToggle}
          epFrom={filters.epFrom}
          epTo={filters.epTo}
          onEpFromChange={filters.setEpFrom}
          onEpToChange={filters.setEpTo}
          onCreateClick={() => router.push(`/codex/${workId}/new`)}
          entryCount={entries.length}
          matchingEntries={matchingEntries}
          onQuickSelect={handleQuickSelect}
        />

        {/* Empty search results */}
        {filters.search.trim() && visibleEmpty && (
          <EmptyState
            icon={<Search size={24} />}
            title="검색 결과가 없습니다"
            description={`"${filters.search.trim()}"에 해당하는 설정을 찾지 못했습니다.`}
          />
        )}

        {/* Table view */}
        {filters.viewMode === "table" ? (
          <CodexTableView
            entries={allFilteredEntries}
            workId={workId}
            epRange={filters.epRange}
            onEntryCreated={handleEntryCreated}
            onEntryUpdated={handleEntryUpdated}
            onEntryDeleted={handleEntryDeleted}
          />
        ) : (
          <>
            {showCharacters && (
              <CharacterCardGrid
                characters={filters.filteredCharacters}
                workId={workId}
                relations={relations}
                recentChanges={recentChanges}
                hasSearchQuery={filters.search.trim().length > 0}
                epRange={filters.epRange}
                viewMode={filters.viewMode}
                showSectionTitle={showSectionTitles}
              />
            )}

            {showWorld && (
              <WorldEntryList
                entries={filters.filteredWorldEntries}
                workId={workId}
                recentChanges={recentChanges}
                worldFilter={filters.worldFilter}
                onWorldFilterChange={filters.setWorldFilter}
                worldSort={filters.worldSort}
                onWorldSortChange={filters.setWorldSort}
                epRange={filters.epRange}
                showSectionTitle={showSectionTitles}
              />
            )}
          </>
        )}
      </div>
    </main>
  );
}

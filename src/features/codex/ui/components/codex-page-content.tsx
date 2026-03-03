"use client";

import { useState, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import type { CodexEntry, CodexChangelog, CodexEntryLink } from "@/core/types/codex";
import { EmptyState } from "@/core/ui/empty-state";
import { CodexHeader } from "@/features/codex/ui/components/codex-header";
import { CodexStatsBar } from "@/features/codex/ui/components/codex-stats-bar";
import { CharacterCardGrid } from "@/features/codex/ui/components/character-card-grid";
import { WorldEntryList } from "@/features/codex/ui/components/world-entry-list";
import { CodexTableView } from "@/features/codex/ui/components/codex-table-view";
import { useCodexFilters } from "@/features/codex/ui/hooks/use-codex-filters";

interface CodexPageContentProps {
  workId: string;
  initialEntries: CodexEntry[];
  initialEntryLinks?: CodexEntryLink[];
}

export function CodexPageContent({
  workId,
  initialEntries,
  initialEntryLinks = [],
}: CodexPageContentProps) {
  const router = useRouter();
  const [entries, setEntries] = useState(initialEntries);
  const [entryLinks] = useState(initialEntryLinks);
  const [recentChanges] = useState<CodexChangelog[]>([]);

  const filters = useCodexFilters(entries, workId, entryLinks);

  const showViewToggle = true;

  // Link count per entry (for table view)
  const linkCountMap = useMemo(() => {
    const counts = new Map<string, number>();
    for (const link of entryLinks) {
      counts.set(link.fromEntryId, (counts.get(link.fromEntryId) ?? 0) + 1);
      counts.set(link.toEntryId, (counts.get(link.toEntryId) ?? 0) + 1);
    }
    return counts;
  }, [entryLinks]);

  const entryById = useMemo(() => new Map(entries.map((e) => [e.id, e] as const)), [entries]);

  const membershipSummaryMap = useMemo(() => {
    const result = new Map<string, string>();
    for (const link of entryLinks) {
      if (link.presetKey !== "belongs_to") continue;
      const fromEntry = entryById.get(link.fromEntryId);
      if (!fromEntry || fromEntry.category !== "character") continue;
      const toEntry = entryById.get(link.toEntryId);
      if (!toEntry) continue;

      const role = typeof link.properties.role === "string" ? link.properties.role.trim() : "";
      const summary = role ? `${toEntry.name} (${role})` : toEntry.name;
      if (!result.has(fromEntry.id)) {
        result.set(fromEntry.id, summary);
      }
    }
    return result;
  }, [entryLinks, entryById]);

  const skillSummaryMap = useMemo(() => {
    const result = new Map<string, string[]>();
    for (const link of entryLinks) {
      if (link.presetKey !== "has_skill") continue;
      const fromEntry = entryById.get(link.fromEntryId);
      if (!fromEntry || fromEntry.category !== "character") continue;
      const toEntry = entryById.get(link.toEntryId);
      if (!toEntry) continue;

      const proficiency =
        typeof link.properties.proficiency === "string"
          ? link.properties.proficiency.trim()
          : "";
      const skillLabel = proficiency ? `${toEntry.name} (${proficiency})` : toEntry.name;

      const next = result.get(fromEntry.id) ?? [];
      next.push(skillLabel);
      result.set(fromEntry.id, next);
    }
    return result;
  }, [entryLinks, entryById]);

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
    (newEntry: CodexEntry) => {
      setEntries((prev) => [newEntry, ...prev]);
    },
    [],
  );

  const handleEntryUpdated = useCallback(
    (updatedEntry: CodexEntry) => {
      setEntries((prev) =>
        prev.map((e) => (e.id === updatedEntry.id ? updatedEntry : e)),
      );
    },
    [],
  );

  const handleEntryDeleted = useCallback(
    (entryId: string) => {
      setEntries((prev) => prev.filter((e) => e.id !== entryId));
    },
    [],
  );

  // Check if both sections are empty for search empty state
  const visibleEmpty =
    filters.filteredCharacters.length === 0 &&
    filters.filteredWorldEntries.length === 0;

  // All filtered entries for table view
  const allFilteredEntries = useMemo(() => {
    return [...filters.filteredCharacters, ...filters.filteredWorldEntries];
  }, [filters.filteredCharacters, filters.filteredWorldEntries]);

  return (
    <main className="flex flex-1 flex-col overflow-hidden">
      <CodexHeader
        search={filters.search}
        onSearchChange={filters.setSearch}
        statusFilter={filters.statusFilter}
        onStatusFilterChange={filters.setStatusFilter}
        viewMode={filters.viewMode}
        onViewModeChange={filters.setViewMode}
        showViewToggle={showViewToggle}
        epFrom={filters.epFrom}
        epTo={filters.epTo}
        onEpFromChange={filters.setEpFrom}
        onEpToChange={filters.setEpTo}
        onCreateClick={() => router.push(`/codex/${workId}/new`)}
        matchingEntries={matchingEntries}
        onQuickSelect={handleQuickSelect}
      />

      <CodexStatsBar entries={entries} />

      {/* Scrollable content area */}
      <div className="min-w-0 flex-1 overflow-y-auto p-7">
        {/* Empty search results */}
        {filters.search.trim() && visibleEmpty && (
          <EmptyState
            icon={<Search size={32} />}
            title="검색 결과가 없습니다"
            description={`"${filters.search.trim()}"에 해당하는 설정을 찾지 못했습니다.`}
          />
        )}

        {/* Table view */}
        {filters.viewMode === "table" ? (
          <div key="table" className="animate-card-enter">
            <CodexTableView
              entries={allFilteredEntries}
              workId={workId}
              epRange={filters.epRange}
              linkCountMap={linkCountMap}
              onEntryCreated={handleEntryCreated}
              onEntryUpdated={handleEntryUpdated}
              onEntryDeleted={handleEntryDeleted}
            />
          </div>
        ) : (
          <div key={filters.viewMode}>
            <CharacterCardGrid
              characters={filters.filteredCharacters}
              workId={workId}
              linkCountMap={linkCountMap}
              membershipSummaryMap={membershipSummaryMap}
              skillSummaryMap={skillSummaryMap}
              hasSearchQuery={filters.search.trim().length > 0}
              epRange={filters.epRange}
              viewMode={filters.viewMode}
              showSectionTitle
              onCreateClick={() => router.push(`/codex/${workId}/new`)}
              characterSort={filters.characterSort}
              onCharacterSortChange={filters.setCharacterSort}
            />

            <WorldEntryList
              entries={filters.filteredWorldEntries}
              workId={workId}
              recentChanges={recentChanges}
              worldFilter={filters.worldFilter}
              onWorldFilterChange={filters.setWorldFilter}
              worldSort={filters.worldSort}
              onWorldSortChange={filters.setWorldSort}
              epRange={filters.epRange}
              showSectionTitle
              onCreateClick={() => router.push(`/codex/${workId}/new`)}
            />
          </div>
        )}
      </div>

    </main>
  );
}

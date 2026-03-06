"use client";

import { useState, useCallback, useMemo, useDeferredValue } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { Loader2, Plus, Search, X } from "lucide-react";
import type { CodexEntry, CodexChangelog, CodexEntryLink } from "@/core/types/codex";
import { Button } from "@/core/ui/button";
import { EmptyState } from "@/core/ui/empty-state";
import { CodexHeader } from "@/features/codex/ui/components/codex-header";
import { CodexStatsBar } from "@/features/codex/ui/components/codex-stats-bar";
import { useCodexFilters } from "@/features/codex/ui/hooks/use-codex-filters";

function CardGridSkeleton() {
  return (
    <div aria-hidden="true">
      <div className="mb-3 h-5 w-20 animate-pulse rounded bg-bg-alt" />
      <div className="grid grid-cols-2 gap-4">
        <div className="col-span-2 h-48 animate-pulse rounded-xl bg-bg-alt" />
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-40 animate-pulse rounded-xl bg-bg-alt" />
        ))}
      </div>
    </div>
  );
}

function WorldListSkeleton() {
  return (
    <div aria-hidden="true">
      <div className="mb-3 h-5 w-28 animate-pulse rounded bg-bg-alt" />
      <div className="flex flex-col gap-2">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-16 animate-pulse rounded-lg bg-bg-alt" />
        ))}
      </div>
    </div>
  );
}

function TableViewSkeleton() {
  return (
    <div className="space-y-1.5" aria-hidden="true">
      <div className="mb-2 h-10 animate-pulse rounded-lg bg-bg-alt" />
      {Array.from({ length: 8 }).map((_, i) => (
        <div key={i} className="h-12 animate-pulse rounded-lg bg-bg-alt" />
      ))}
    </div>
  );
}

const LazyCharacterCardGrid = dynamic(
  () => import("./character-card-grid").then((m) => ({ default: m.CharacterCardGrid })),
  { ssr: false, loading: () => <CardGridSkeleton /> },
);

const LazyWorldEntryList = dynamic(
  () => import("./world-entry-list").then((m) => ({ default: m.WorldEntryList })),
  { ssr: false, loading: () => <WorldListSkeleton /> },
);

const LazyCodexTableView = dynamic(
  () => import("./codex-table-view").then((m) => ({ default: m.CodexTableView })),
  { ssr: false, loading: () => <TableViewSkeleton /> },
);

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
  const deferredCharacters = useDeferredValue(filters.filteredCharacters);
  const deferredWorldEntries = useDeferredValue(filters.filteredWorldEntries);
  const hasSearchQuery = filters.search.trim().length > 0;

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

  // Use non-deferred values for empty check — deferred values lag behind and
  // would keep showing stale sub-sections after a new search returns zero results.
  const visibleEmpty =
    filters.filteredCharacters.length === 0 && filters.filteredWorldEntries.length === 0;
  const showSearchEmptyState =
    !!filters.search.trim() && visibleEmpty && !filters.searching;

  // All filtered entries for table view
  const allFilteredEntries = useMemo(() => {
    return [...deferredCharacters, ...deferredWorldEntries];
  }, [deferredCharacters, deferredWorldEntries]);

  return (
    <main className="flex flex-1 flex-col overflow-hidden">
      <CodexHeader
        search={filters.search}
        onSearchSubmit={filters.submitSearch}
        searching={filters.searching}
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
        entries={entries}
        entryLinks={entryLinks}
        onQuickSelect={handleQuickSelect}
      />

      <CodexStatsBar entries={entries} />

      <div className="relative min-w-0 flex-1 overflow-hidden">
        {/* Scrollable content area */}
        <div className="h-full min-w-0 overflow-y-auto p-7">
          {/* Active search indicator */}
          {hasSearchQuery && !filters.searching && (
            <div className="mb-5 flex items-center gap-2">
              <div className="flex items-center gap-1.5 rounded-full border border-coral/20 bg-coral-light px-3 py-1 text-sm text-coral">
                <Search size={12} />
                <span className="font-medium">&ldquo;{filters.search.trim()}&rdquo;</span>
                <button
                  type="button"
                  aria-label="검색 해제"
                  onClick={() => void filters.submitSearch("")}
                  className="ml-0.5 rounded-full p-0.5 transition-colors hover:bg-coral/15"
                >
                  <X size={12} />
                </button>
              </div>
              <span className="text-xs text-ink-muted">
                {filters.filteredCharacters.length + filters.filteredWorldEntries.length}건
              </span>
            </div>
          )}
          {/* Empty search results — hide sub-section lists to avoid duplicate empty states */}
          {showSearchEmptyState ? (
            <EmptyState
              icon={<Search size={32} />}
              title="검색 결과가 없습니다"
              description={`"${filters.search.trim()}"에 해당하는 설정을 찾지 못했습니다.`}
              action={
                <Button
                  variant="coral"
                  onClick={() => router.push(`/codex/${workId}/new`)}
                  className="gap-1.5"
                >
                  <Plus size={16} />
                  새 설정 등록
                </Button>
              }
            />
          ) : filters.viewMode === "table" ? (
            <div key="table" className="animate-card-enter">
              <LazyCodexTableView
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
              <LazyCharacterCardGrid
                characters={deferredCharacters}
                workId={workId}
                linkCountMap={linkCountMap}
                membershipSummaryMap={membershipSummaryMap}
                skillSummaryMap={skillSummaryMap}
                hasSearchQuery={hasSearchQuery}
                epRange={filters.epRange}
                viewMode={filters.viewMode}
                showSectionTitle
                onCreateClick={() => router.push(`/codex/${workId}/new`)}
                characterSort={filters.characterSort}
                onCharacterSortChange={filters.setCharacterSort}
              />

              <LazyWorldEntryList
                entries={deferredWorldEntries}
                workId={workId}
                recentChanges={recentChanges}
                worldFilter={filters.worldFilter}
                onWorldFilterChange={filters.setWorldFilter}
                worldSort={filters.worldSort}
                onWorldSortChange={filters.setWorldSort}
                epRange={filters.epRange}
                hasSearchQuery={hasSearchQuery}
                showSectionTitle
                onCreateClick={() => router.push(`/codex/${workId}/new`)}
              />
            </div>
          )}
        </div>

        {filters.searching && (
          <>
            {/* Thin progress bar at top */}
            <div className="absolute inset-x-0 top-0 z-10 h-0.5 overflow-hidden bg-coral/10">
              <div className="h-full w-1/3 animate-[shimmer_1.2s_ease-in-out_infinite] rounded-full bg-coral" />
            </div>
            {/* Subtle inline indicator */}
            <div
              role="status"
              aria-live="polite"
              className="absolute inset-x-0 top-0 z-10 flex justify-center px-7 pt-2"
            >
              <div className="flex items-center gap-2 rounded-full border border-border bg-surface/95 px-4 py-1.5 text-xs font-medium text-ink-muted shadow-sm backdrop-blur-sm">
                <Loader2 size={12} className="animate-spin text-coral" />
                <span>검색 결과를 불러오는 중…</span>
              </div>
            </div>
          </>
        )}
      </div>

    </main>
  );
}

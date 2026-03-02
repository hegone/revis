"use client";

import { useState, useCallback, useMemo } from "react";
import { Search } from "lucide-react";
import type { CodexEntry, CodexEntryLink, CodexSuggestion, CharacterRelation, CodexChangelog } from "@/core/types/codex";
import { EmptyState } from "@/core/ui/empty-state";
import { ResizeHandle } from "@/core/ui/resize-handle";
import { useResizable } from "@/core/hooks/use-resizable";
import { useMediaQuery } from "@/core/hooks/use-media-query";
import { CodexHeader } from "@/features/codex/ui/components/codex-header";
import { CharacterCardGrid } from "@/features/codex/ui/components/character-card-grid";
import { WorldEntryList } from "@/features/codex/ui/components/world-entry-list";
import { CodexDetailPanel } from "@/features/codex/ui/components/codex-detail-panel";
import { CharacterDetailView } from "@/features/codex/ui/components/character-detail-view";
import { WorldDetailView } from "@/features/codex/ui/components/world-detail-view";
import { CodexCreateModal } from "@/features/codex/ui/components/codex-create-modal";
import { CodexEditModal } from "@/features/codex/ui/components/codex-edit-modal";
import { CodexDeleteModal } from "@/features/codex/ui/components/codex-delete-modal";
import { useCodexFilters } from "@/features/codex/ui/hooks/use-codex-filters";
import { LinkSuggestionsSection } from "@/features/codex/ui/components/link-suggestions-section";
import {
  getCodexChangelogAction,
  listCharacterRelationsAction,
  listEntryLinksAction,
  listPendingLinkSuggestionsAction,
} from "@/features/codex/actions";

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
  const [entries, setEntries] = useState(initialEntries);
  const [relations, setRelations] = useState(initialRelations);
  const [recentChanges] = useState<CodexChangelog[]>([]);

  // Modal / panel state
  const [selectedEntry, setSelectedEntry] = useState<CodexEntry | null>(null);
  const [changelog, setChangelog] = useState<CodexChangelog[]>([]);
  const [entryLinks, setEntryLinks] = useState<CodexEntryLink[]>([]);
  const [pendingSuggestions, setPendingSuggestions] = useState<CodexSuggestion[]>([]);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editTarget, setEditTarget] = useState<CodexEntry | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CodexEntry | null>(null);
  const [deleteChangelogCount, setDeleteChangelogCount] = useState(0);

  const filters = useCodexFilters(entries, workId);
  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const detailResize = useResizable({
    defaultWidth: 420,
    minWidth: 340,
    maxWidth: 560,
    direction: "right",
    enabled: isDesktop && selectedEntry !== null,
  });

  const showCharacters = filters.tab === "all" || filters.tab === "characters";
  const showWorld = filters.tab === "all" || filters.tab === "world";
  const showSectionTitles = filters.tab === "all";
  const showViewToggle = filters.tab !== "world";

  // Combined matching entries for quick-jump dropdown
  const matchingEntries = useMemo(() => {
    if (!filters.search.trim()) return [];
    return [...filters.filteredCharacters, ...filters.filteredWorldEntries].slice(0, 8);
  }, [filters.search, filters.filteredCharacters, filters.filteredWorldEntries]);

  // Build character name map for relation display
  const characterNames = useMemo(() => {
    const nameMap = new Map<string, string>();
    for (const entry of entries) {
      if (entry.category === "character") {
        nameMap.set(entry.id, entry.name);
      }
    }
    return nameMap;
  }, [entries]);

  // Fetch changelog + links + suggestions when detail panel opens
  const handleSelectEntry = useCallback(
    async (entry: CodexEntry) => {
      setSelectedEntry(entry);
      setChangelog([]);
      setEntryLinks([]);
      setPendingSuggestions([]);

      const [changelogResult, linksResult, suggestionsResult] = await Promise.all([
        getCodexChangelogAction({ workId, entryId: entry.id }),
        listEntryLinksAction({ workId, entryId: entry.id }),
        listPendingLinkSuggestionsAction({ workId, suggestionType: "new_relation" }),
      ]);
      if (changelogResult.success) {
        setChangelog(changelogResult.data.changelog);
      }
      if (linksResult.success) {
        setEntryLinks(linksResult.data.links);
      }
      if (suggestionsResult.success) {
        // Filter to suggestions relevant to this entry
        setPendingSuggestions(
          suggestionsResult.data.suggestions.filter(
            (s) => s.targetEntryId === entry.id,
          ),
        );
      }
    },
    [workId],
  );

  const handleRelationClick = useCallback(
    (characterId: string) => {
      const character = entries.find((e) => e.id === characterId);
      if (character) {
        handleSelectEntry(character);
      }
    },
    [entries, handleSelectEntry],
  );

  const handleCloseDetail = useCallback(() => {
    setSelectedEntry(null);
    setChangelog([]);
    setEntryLinks([]);
    setPendingSuggestions([]);
  }, []);

  const handleSuggestionResolved = useCallback(
    (suggestionId: string, _resolution: string, newLink?: CodexEntryLink) => {
      setPendingSuggestions((prev) => prev.filter((s) => s.id !== suggestionId));
      if (newLink) {
        setEntryLinks((prev) => [newLink, ...prev]);
      }
    },
    [],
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
      if (selectedEntry?.id === updatedEntry.id) {
        setSelectedEntry(updatedEntry);
      }

      if (updatedEntry.category === "character") {
        const relResult = await listCharacterRelationsAction({ workId });
        if (relResult.success) {
          setRelations(relResult.data.relations);
        }
      }
    },
    [workId, selectedEntry],
  );

  const handleEntryDeleted = useCallback(
    (entryId: string) => {
      setEntries((prev) => prev.filter((e) => e.id !== entryId));
      if (selectedEntry?.id === entryId) {
        handleCloseDetail();
      }
    },
    [selectedEntry, handleCloseDetail],
  );

  const handleEditFromPanel = useCallback(() => {
    if (selectedEntry) {
      setEditTarget(selectedEntry);
    }
  }, [selectedEntry]);

  const handleDeleteFromPanel = useCallback(async () => {
    if (!selectedEntry) return;
    setDeleteTarget(selectedEntry);

    const changelogResult = await getCodexChangelogAction({
      workId,
      entryId: selectedEntry.id,
    });
    setDeleteChangelogCount(
      changelogResult.success ? changelogResult.data.changelog.length : 0,
    );
  }, [selectedEntry, workId]);

  // Check if visible sections are empty for search empty state
  const visibleEmpty =
    (showCharacters ? filters.filteredCharacters.length === 0 : true) &&
    (showWorld ? filters.filteredWorldEntries.length === 0 : true);

  const detailContent = selectedEntry ? (
    <>
      {selectedEntry.category === "character" ? (
        <CharacterDetailView
          entry={selectedEntry}
          relations={relations.filter(
            (r) =>
              r.characterAId === selectedEntry.id ||
              r.characterBId === selectedEntry.id,
          )}
          entryLinks={entryLinks}
          allEntries={entries}
          workId={workId}
          changelog={changelog}
          characterNames={characterNames}
          onRelationClick={handleRelationClick}
          onLinksChange={setEntryLinks}
          onEntryClick={handleRelationClick}
        />
      ) : (
        <WorldDetailView
          entry={selectedEntry}
          entryLinks={entryLinks}
          allEntries={entries}
          workId={workId}
          changelog={changelog}
          onLinksChange={setEntryLinks}
          onEntryClick={handleRelationClick}
        />
      )}
      {pendingSuggestions.length > 0 && (
        <LinkSuggestionsSection
          suggestions={pendingSuggestions}
          allEntries={entries}
          workId={workId}
          onSuggestionResolved={handleSuggestionResolved}
        />
      )}
    </>
  ) : null;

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
          onCreateClick={() => setShowCreateModal(true)}
          entryCount={entries.length}
          matchingEntries={matchingEntries}
          onQuickSelect={handleSelectEntry}
        />

        {/* Empty search results */}
        {filters.search.trim() && visibleEmpty && (
          <EmptyState
            icon={<Search size={24} />}
            title="검색 결과가 없습니다"
            description={`"${filters.search.trim()}"에 해당하는 설정을 찾지 못했습니다.`}
          />
        )}

        {showCharacters && (
          <CharacterCardGrid
            characters={filters.filteredCharacters}
            relations={relations}
            recentChanges={recentChanges}
            hasSearchQuery={filters.search.trim().length > 0}
            epRange={filters.epRange}
            viewMode={filters.viewMode}
            showSectionTitle={showSectionTitles}
            onSelect={handleSelectEntry}
          />
        )}

        {showWorld && (
          <WorldEntryList
            entries={filters.filteredWorldEntries}
            recentChanges={recentChanges}
            worldFilter={filters.worldFilter}
            onWorldFilterChange={filters.setWorldFilter}
            worldSort={filters.worldSort}
            onWorldSortChange={filters.setWorldSort}
            epRange={filters.epRange}
            showSectionTitle={showSectionTitles}
            onSelect={handleSelectEntry}
          />
        )}
      </div>

      {/* Desktop: resize handle + persistent sidebar */}
      {isDesktop && selectedEntry && (
        <ResizeHandle
          isDragging={detailResize.isDragging}
          handleProps={detailResize.handleProps}
          side="right"
        />
      )}

      {/* Desktop: persistent sidebar detail */}
      <CodexDetailPanel
        mode="sidebar"
        open={selectedEntry !== null}
        width={detailResize.width}
        isResizing={detailResize.isDragging}
        onClose={handleCloseDetail}
        onEdit={handleEditFromPanel}
        onDelete={handleDeleteFromPanel}
      >
        {detailContent}
      </CodexDetailPanel>

      {/* Mobile/tablet: overlay detail */}
      <CodexDetailPanel
        mode="overlay"
        open={selectedEntry !== null}
        onClose={handleCloseDetail}
        onEdit={handleEditFromPanel}
        onDelete={handleDeleteFromPanel}
      >
        {detailContent}
      </CodexDetailPanel>

      {/* Create modal */}
      <CodexCreateModal
        open={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onCreated={handleEntryCreated}
        workId={workId}
      />

      {/* Edit modal */}
      {editTarget && (
        <CodexEditModal
          open={editTarget !== null}
          onClose={() => setEditTarget(null)}
          onUpdated={handleEntryUpdated}
          entry={editTarget}
          workId={workId}
        />
      )}

      {/* Delete modal */}
      <CodexDeleteModal
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onDeleted={handleEntryDeleted}
        entry={deleteTarget}
        workId={workId}
        changelogCount={deleteChangelogCount}
      />
    </main>
  );
}

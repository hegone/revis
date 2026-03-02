"use client";

import { useState, useCallback, useMemo } from "react";
import { Search } from "lucide-react";
import type { CodexEntry, CharacterRelation, CodexChangelog } from "@/core/types/codex";
import { EmptyState } from "@/core/ui/empty-state";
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
import {
  getCodexChangelogAction,
  listCharacterRelationsAction,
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
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editTarget, setEditTarget] = useState<CodexEntry | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CodexEntry | null>(null);
  const [deleteChangelogCount, setDeleteChangelogCount] = useState(0);

  const filters = useCodexFilters(entries, workId);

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

  // Fetch changelog when detail panel opens
  const handleSelectEntry = useCallback(
    async (entry: CodexEntry) => {
      setSelectedEntry(entry);
      setChangelog([]);

      const changelogResult = await getCodexChangelogAction({
        workId,
        entryId: entry.id,
      });
      if (changelogResult.success) {
        setChangelog(changelogResult.data.changelog);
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
  }, []);

  const handleEntryCreated = useCallback(
    async (newEntry: CodexEntry) => {
      setEntries((prev) => [newEntry, ...prev]);

      // Refresh relations if it was a character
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
      // Refresh the selected entry if it's the same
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

    // Fetch changelog count for impact display
    const changelogResult = await getCodexChangelogAction({
      workId,
      entryId: selectedEntry.id,
    });
    setDeleteChangelogCount(
      changelogResult.success ? changelogResult.data.changelog.length : 0,
    );
  }, [selectedEntry, workId]);

  return (
    <main className="flex-1 p-7">
      <CodexHeader
        search={filters.search}
        onSearchChange={filters.setSearch}
        statusFilter={filters.statusFilter}
        onStatusFilterChange={filters.setStatusFilter}
        epFrom={filters.epFrom}
        epTo={filters.epTo}
        onEpFromChange={filters.setEpFrom}
        onEpToChange={filters.setEpTo}
        onCreateClick={() => setShowCreateModal(true)}
        entryCount={entries.length}
      />

      {/* Empty search results */}
      {filters.search.trim() &&
        filters.filteredCharacters.length === 0 &&
        filters.filteredWorldEntries.length === 0 && (
          <EmptyState
            icon={<Search size={24} />}
            title="검색 결과가 없습니다"
            description={`"${filters.search.trim()}"에 해당하는 설정을 찾지 못했습니다.`}
          />
        )}

      <CharacterCardGrid
        characters={filters.filteredCharacters}
        relations={relations}
        recentChanges={recentChanges}
        epRange={filters.epRange}
        onSelect={handleSelectEntry}
      />

      <WorldEntryList
        entries={filters.filteredWorldEntries}
        worldFilter={filters.worldFilter}
        onWorldFilterChange={filters.setWorldFilter}
        worldSort={filters.worldSort}
        onWorldSortChange={filters.setWorldSort}
        epRange={filters.epRange}
        onSelect={handleSelectEntry}
      />

      {/* Detail panel */}
      <CodexDetailPanel
        open={selectedEntry !== null}
        onClose={handleCloseDetail}
        onEdit={handleEditFromPanel}
        onDelete={handleDeleteFromPanel}
      >
        {selectedEntry && selectedEntry.category === "character" ? (
          <CharacterDetailView
            entry={selectedEntry}
            relations={relations.filter(
              (r) =>
                r.characterAId === selectedEntry.id ||
                r.characterBId === selectedEntry.id,
            )}
            changelog={changelog}
            characterNames={characterNames}
            onRelationClick={handleRelationClick}
          />
        ) : selectedEntry ? (
          <WorldDetailView entry={selectedEntry} changelog={changelog} />
        ) : null}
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

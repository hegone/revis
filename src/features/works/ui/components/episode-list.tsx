"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { formatEpisodeLabel } from "@/core/utils/episode-format";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  KeyboardSensor,
  closestCenter,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import type { DragStartEvent, DragEndEvent } from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
  arrayMove,
  sortableKeyboardCoordinates,
} from "@dnd-kit/sortable";
import { ArrowUpDown, Check, AlertTriangle, Plus } from "lucide-react";
import type { EpisodeSummary } from "@/core/types/episode";
import { useClickOutside } from "@/core/hooks/use-click-outside";
import {
  sortEpisodesByKey,
  isDragSortKey,
  EPISODE_SORT_OPTIONS,
} from "@/core/utils/episode-sort";
import type { EpisodeSortKey } from "@/core/utils/episode-sort";
import { SortableEpisodeRow } from "./sortable-episode-row";
import { EpisodeRowDragOverlay } from "./episode-row-drag-overlay";

/** Korean screen reader announcements for drag-and-drop */
const KOREAN_ANNOUNCEMENTS = {
  onDragStart({ active }: DragStartEvent) {
    return `${active.id} 항목을 선택했습니다. 드래그 중입니다.`;
  },
  onDragOver() {
    return "";
  },
  onDragEnd({ active, over }: DragEndEvent) {
    if (over) {
      return `${active.id} 항목을 ${over.id} 위치에 놓았습니다.`;
    }
    return `${active.id} 항목 드래그를 취소했습니다.`;
  },
  onDragCancel({ active }: { active: { id: string | number } }) {
    return `${active.id} 항목 드래그를 취소했습니다.`;
  },
};

interface EpisodeListProps {
  episodes: EpisodeSummary[];
  onDelete: (episodeId: string) => void;
  onEpisodeClick: (episodeId: string) => void;
  onRenameEpisode: (episodeId: string, title: string) => void;
  onReorderEpisodes: (orderedIds: string[]) => void;
  onCreateClick?: () => void;
}

export function EpisodeList({
  episodes,
  onDelete,
  onEpisodeClick,
  onRenameEpisode,
  onReorderEpisodes,
  onCreateClick,
}: EpisodeListProps) {
  // Sort state
  const [sortKey, setSortKey] = useState<EpisodeSortKey>("number-asc");
  const [sortOpen, setSortOpen] = useState(false);
  const sortRef = useRef<HTMLDivElement>(null);

  // Inline rename state
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const renameInputRef = useRef<HTMLInputElement>(null);

  // Delete confirmation state
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  // DnD state
  const [activeDragId, setActiveDragId] = useState<string | null>(null);

  const closeSortDropdown = useCallback(() => setSortOpen(false), []);
  useClickOutside(sortRef, closeSortDropdown, sortOpen);

  // Focus rename input when entering rename mode
  useEffect(() => {
    if (renamingId) {
      renameInputRef.current?.focus();
      renameInputRef.current?.select();
    }
  }, [renamingId]);

  const commitRename = useCallback(() => {
    if (!renamingId) return;
    const trimmed = renameDraft.trim();
    const episode = episodes.find((ep) => ep.id === renamingId);
    if (trimmed && trimmed !== (episode?.title ?? "")) {
      onRenameEpisode(renamingId, trimmed);
    }
    setRenamingId(null);
  }, [renamingId, renameDraft, episodes, onRenameEpisode]);

  const sortedEpisodes = useMemo(
    () => sortEpisodesByKey(episodes, sortKey),
    [episodes, sortKey],
  );

  const currentSortLabel =
    EPISODE_SORT_OPTIONS.find((o) => o.key === sortKey)?.label ?? "";
  const isCustomSort = sortKey !== "number-asc";

  // DnD is enabled only when sorted by episode number
  const dragEnabled = isDragSortKey(sortKey) && !!onReorderEpisodes;

  const activeDragEpisode = activeDragId
    ? episodes.find((ep) => ep.id === activeDragId) ?? null
    : null;

  const deleteTargetEpisode = deleteTargetId
    ? episodes.find((ep) => ep.id === deleteTargetId) ?? null
    : null;

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const episodeIds = useMemo(
    () => sortedEpisodes.map((ep) => ep.id),
    [sortedEpisodes],
  );

  const handleDragStart = useCallback((event: DragStartEvent) => {
    setActiveDragId(String(event.active.id));
    // Clear inline states during drag
    setRenamingId(null);
    setDeleteTargetId(null);
  }, []);

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      setActiveDragId(null);

      const { active, over } = event;
      if (!over || active.id === over.id) return;

      const displayEpisodes = sortEpisodesByKey(episodes, sortKey);
      const oldIndex = displayEpisodes.findIndex((ep) => ep.id === active.id);
      const newIndex = displayEpisodes.findIndex((ep) => ep.id === over.id);
      if (oldIndex === -1 || newIndex === -1) return;

      const reordered = arrayMove(displayEpisodes, oldIndex, newIndex);

      // API expects ascending order (index 0 = episode #1)
      const ascendingIds =
        sortKey === "number-desc"
          ? [...reordered].reverse().map((ep) => ep.id)
          : reordered.map((ep) => ep.id);

      onReorderEpisodes(ascendingIds);
    },
    [episodes, sortKey, onReorderEpisodes],
  );

  const handleDragCancel = useCallback(() => {
    setActiveDragId(null);
  }, []);

  const handleSortChange = useCallback((newKey: EpisodeSortKey) => {
    setSortKey(newKey);
    setSortOpen(false);
    // Reset inline states on sort change
    setRenamingId(null);
    setDeleteTargetId(null);
  }, []);

  if (episodes.length === 0) {
    return (
      <div className="rounded-lg border border-border-light bg-surface">
        <div className="py-12 text-center">
          <p className="mb-1.5 text-sm font-medium text-ink-light">
            아직 회차가 없어요
          </p>
          <p className="mb-4 text-sm font-light leading-relaxed text-ink-muted">
            새 회차를 만들어 집필을 시작해보세요.
          </p>
          {onCreateClick && (
            <button
              type="button"
              onClick={onCreateClick}
              className="inline-flex items-center gap-1.5 rounded-md bg-coral px-4 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90"
              data-testid="empty-create-button"
            >
              <Plus size={14} />
              새 회차 만들기
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="overflow-hidden rounded-lg border border-border-light bg-surface">
        {/* Table header */}
        <div className="flex items-center gap-2.5 border-b border-border-light bg-bg-alt px-4 py-2.5 text-xs font-semibold text-ink-muted">
          <span className="w-8" />
          <span className="w-12 text-center font-mono">회차</span>
          <span className="flex-1">제목</span>
          <span className="w-20 text-right font-mono">글자 수</span>
          <span className="flex w-20 justify-center">상태</span>
          <span className="w-28 text-right">수정일</span>
          <span className="w-14" />

          {/* Sort dropdown — flush right after all columns */}
          <div ref={sortRef} className="relative ml-auto shrink-0">
            <button
              type="button"
              onClick={() => setSortOpen((prev) => !prev)}
              className={`inline-flex h-6 items-center gap-1 rounded px-1.5 text-[11px] font-medium transition-colors hover:bg-surface ${
                isCustomSort ? "text-coral" : "text-ink-muted"
              }`}
              aria-label="정렬 기준 변경"
              data-testid="sort-button"
            >
              <ArrowUpDown size={12} />
              <span className="whitespace-nowrap">{currentSortLabel}</span>
            </button>

            {sortOpen && (
              <div
                className="absolute right-0 top-[calc(100%+4px)] z-[120] min-w-[130px] rounded-lg border border-border-light bg-surface p-1 shadow-lg"
                data-testid="sort-dropdown"
              >
                {EPISODE_SORT_OPTIONS.map((option) => {
                  const isActive = option.key === sortKey;
                  return (
                    <button
                      key={option.key}
                      type="button"
                      onClick={() => handleSortChange(option.key)}
                      className={`flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs transition-colors hover:bg-bg-alt ${
                        isActive ? "font-semibold text-coral" : "text-ink-light"
                      }`}
                      data-testid={`sort-option-${option.key}`}
                    >
                      {option.label}
                      {isActive && (
                        <Check size={14} className="ml-auto shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Rows with DnD */}
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
          onDragCancel={handleDragCancel}
          accessibility={{ announcements: KOREAN_ANNOUNCEMENTS }}
        >
          <SortableContext
            items={episodeIds}
            strategy={verticalListSortingStrategy}
          >
            {sortedEpisodes.map((episode) => (
              <SortableEpisodeRow
                key={episode.id}
                episode={episode}
                isDragEnabled={dragEnabled}
                isRenaming={renamingId === episode.id}
                renameDraft={renamingId === episode.id ? renameDraft : ""}
                renameInputRef={renameInputRef}
                isDeleteTarget={deleteTargetId === episode.id}
                onRenameStart={(episodeId, currentTitle) => {
                  setRenameDraft(currentTitle);
                  setRenamingId(episodeId);
                }}
                onRenameDraftChange={setRenameDraft}
                onRenameCommit={commitRename}
                onRenameCancel={() => setRenamingId(null)}
                onDeleteRequest={(episodeId) => setDeleteTargetId(episodeId)}
                onEpisodeClick={onEpisodeClick}
              />
            ))}
          </SortableContext>

          <DragOverlay dropAnimation={null}>
            {activeDragEpisode ? (
              <EpisodeRowDragOverlay episode={activeDragEpisode} />
            ) : null}
          </DragOverlay>
        </DndContext>
      </div>

      {/* Delete confirmation dialog */}
      {deleteTargetEpisode && (
        <div
          className="animate-fade-in fixed inset-0 z-[200] flex items-center justify-center"
          style={{ background: "rgba(30, 41, 59, 0.5)" }}
          onClick={() => setDeleteTargetId(null)}
          data-testid="delete-dialog-backdrop"
        >
          <div
            className="animate-dialog-in w-[400px] rounded-[16px] bg-surface p-6 shadow-lg"
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-dialog-title"
            onClick={(event) => event.stopPropagation()}
            onKeyDown={(event) => {
              if (event.key === "Escape") setDeleteTargetId(null);
            }}
          >
            {/* Icon + heading */}
            <div className="flex items-start gap-3.5">
              <div
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
                style={{
                  background:
                    "color-mix(in srgb, var(--error) 10%, var(--surface))",
                }}
              >
                <AlertTriangle size={18} style={{ color: "var(--error)" }} />
              </div>
              <div className="min-w-0 flex-1">
                <h3
                  id="delete-dialog-title"
                  className="text-[15px] font-semibold text-ink"
                >
                  회차를 삭제하시겠습니까?
                </h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-ink-muted">
                  <span className="font-semibold text-ink-light">
                    {formatEpisodeLabel(deleteTargetEpisode.episodeNumber)}{" "}
                    {deleteTargetEpisode.title ?? ""}
                  </span>
                  이(가) 영구적으로 삭제됩니다.
                  <br />이 작업은 되돌릴 수 없습니다.
                </p>
              </div>
            </div>

            {/* Actions */}
            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteTargetId(null)}
                className="rounded-[8px] border px-4 py-[8px] text-[13px] font-semibold text-ink-light transition-colors hover:bg-bg-alt"
                style={{ borderColor: "var(--border)" }}
                data-testid="delete-cancel"
              >
                취소
              </button>
              <button
                type="button"
                onClick={() => {
                  onDelete(deleteTargetEpisode.id);
                  setDeleteTargetId(null);
                }}
                className="rounded-[8px] bg-error px-4 py-[8px] text-[13px] font-semibold text-white transition-opacity hover:opacity-90"
                data-testid="delete-confirm"
              >
                삭제
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

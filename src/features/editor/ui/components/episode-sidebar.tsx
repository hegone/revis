"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
import {
  Search,
  X,
  ArrowUpDown,
  Check,
  Plus,
  Loader2,
  AlertTriangle,
} from "lucide-react";
import type { EpisodeSummary } from "@/core/types/episode";
import { useClickOutside } from "@/core/hooks/use-click-outside";
import { SortableEpisodeItem } from "./sortable-episode-item";
import { EpisodeDragOverlay } from "./episode-drag-overlay";

type SortKey = "number-desc" | "number-asc" | "title-asc" | "status";

const SORT_OPTIONS: { key: SortKey; label: string }[] = [
  { key: "number-desc", label: "최신순" },
  { key: "number-asc", label: "오래된순" },
  { key: "title-asc", label: "제목순" },
  { key: "status", label: "상태순" },
];

const STATUS_ORDER: Record<string, number> = {
  draft: 0,
  reviewing: 1,
  proofread: 2,
  ready: 3,
  published: 4,
};

function sortEpisodes(episodes: EpisodeSummary[], sortKey: SortKey): EpisodeSummary[] {
  const copy = [...episodes];
  switch (sortKey) {
    case "number-desc":
      return copy.sort((a, b) => b.episodeNumber - a.episodeNumber);
    case "number-asc":
      return copy.sort((a, b) => a.episodeNumber - b.episodeNumber);
    case "title-asc":
      return copy.sort((a, b) => {
        const aTitle = a.title ?? `${a.episodeNumber}화`;
        const bTitle = b.title ?? `${b.episodeNumber}화`;
        return aTitle.localeCompare(bTitle, "ko");
      });
    case "status":
      return copy.sort(
        (a, b) =>
          (STATUS_ORDER[a.status] ?? 99) - (STATUS_ORDER[b.status] ?? 99),
      );
  }
}

/** DnD is only meaningful when sorting by episode number */
function isDragSortKey(key: SortKey): boolean {
  return key === "number-desc" || key === "number-asc";
}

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

interface EpisodeSidebarProps {
  episodes: EpisodeSummary[];
  activeEpisodeId: string;
  workId: string;
  isOpen: boolean;
  width?: number;
  isResizing?: boolean;
  onCreateEpisode?: () => void;
  onRenameEpisode?: (episodeId: string, title: string) => void;
  onDeleteEpisode?: (episodeId: string) => void;
  onReorderEpisodes?: (orderedIds: string[]) => void;
  onEpisodeClick?: (episodeId: string) => void;
  isCreating?: boolean;
}

export function EpisodeSidebar({
  episodes,
  activeEpisodeId,
  workId,
  isOpen,
  width = 262,
  isResizing = false,
  onCreateEpisode,
  onRenameEpisode,
  onDeleteEpisode,
  onReorderEpisodes,
  onEpisodeClick,
  isCreating = false,
}: EpisodeSidebarProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [hasSearchInput, setHasSearchInput] = useState(false);
  const [sortKey, setSortKey] = useState<SortKey>("number-desc");
  const [sortOpen, setSortOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const sortRef = useRef<HTMLDivElement>(null);
  const searchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Inline rename state
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const renameInputRef = useRef<HTMLInputElement>(null);

  // Delete confirmation state
  const [deleteTarget, setDeleteTarget] = useState<EpisodeSummary | null>(null);

  // DnD state
  const [activeDragId, setActiveDragId] = useState<string | null>(null);

  const closeSortDropdown = useCallback(() => setSortOpen(false), []);
  useClickOutside(sortRef, closeSortDropdown, sortOpen);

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
      onRenameEpisode?.(renamingId, trimmed);
    }
    setRenamingId(null);
  }, [renamingId, renameDraft, episodes, onRenameEpisode]);

  const sortedEpisodes = useMemo(
    () => sortEpisodes(episodes, sortKey),
    [episodes, sortKey],
  );

  const filteredEpisodes = useMemo(() => {
    if (!searchQuery.trim()) return sortedEpisodes;
    const query = searchQuery.trim().toLowerCase();
    return sortedEpisodes.filter((ep) => {
      const titleMatch = ep.title?.toLowerCase().includes(query) ?? false;
      const numberMatch = String(ep.episodeNumber).includes(query);
      return titleMatch || numberMatch;
    });
  }, [sortedEpisodes, searchQuery]);

  const currentSortLabel =
    SORT_OPTIONS.find((o) => o.key === sortKey)?.label ?? "";
  const isCustomSort = sortKey !== "number-desc";

  // DnD is enabled only when sorted by number and no search active
  const isDragEnabled =
    isDragSortKey(sortKey) && !searchQuery.trim() && !!onReorderEpisodes;

  const activeDragEpisode = activeDragId
    ? episodes.find((ep) => ep.id === activeDragId) ?? null
    : null;

  // DnD sensors: pointer needs distance threshold to avoid click conflicts
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const clearSearch = useCallback(() => {
    if (searchDebounceRef.current !== null) {
      clearTimeout(searchDebounceRef.current);
      searchDebounceRef.current = null;
    }
    if (inputRef.current) {
      inputRef.current.value = "";
    }
    setHasSearchInput(false);
    setSearchQuery("");
  }, []);

  const handleDragStart = useCallback(
    (event: DragStartEvent) => {
      setActiveDragId(String(event.active.id));

      // Clear search so full list is visible during drag
      if (searchQuery.trim()) {
        clearSearch();
      }
    },
    [searchQuery, clearSearch],
  );

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      setActiveDragId(null);

      const { active, over } = event;
      if (!over || active.id === over.id) return;

      // arrayMove on the current display order (respects asc/desc)
      const displayEpisodes = sortEpisodes(episodes, sortKey);
      const oldIndex = displayEpisodes.findIndex((ep) => ep.id === active.id);
      const newIndex = displayEpisodes.findIndex((ep) => ep.id === over.id);

      if (oldIndex === -1 || newIndex === -1) return;

      const reordered = arrayMove(displayEpisodes, oldIndex, newIndex);

      // API expects ascending order (index 0 = episode #1)
      const ascendingIds =
        sortKey === "number-desc"
          ? [...reordered].reverse().map((ep) => ep.id)
          : reordered.map((ep) => ep.id);

      onReorderEpisodes?.(ascendingIds);
    },
    [episodes, sortKey, onReorderEpisodes],
  );

  const handleDragCancel = useCallback(() => {
    setActiveDragId(null);
  }, []);

  const episodeIds = useMemo(
    () => filteredEpisodes.map((ep) => ep.id),
    [filteredEpisodes],
  );

  return (
    <aside
      className={`hidden shrink-0 flex-col overflow-hidden border-r transition-[width] ease-out lg:flex ${isResizing ? "duration-0" : "duration-200"}`}
      style={{
        width: isOpen ? width : 0,
        minWidth: 0,
        background: "var(--surface)",
        borderColor: "var(--border-light)",
      }}
      data-testid="episode-sidebar"
    >
      <div className="flex min-h-0 flex-1 flex-col" style={{ width, minWidth: width }} suppressHydrationWarning>
      {/* Header: title + sort + add */}
      <div
        className="flex items-center gap-1 border-b px-3 py-2.5"
        style={{ borderColor: "var(--border-light)" }}
      >
        <span className="text-[13px] font-semibold" style={{ color: "var(--ink)" }}>
          회차
        </span>
        <span
          className="ml-0.5 rounded-full px-[7px] py-[1px] text-[11px] font-semibold tabular-nums"
          style={{
            background: "var(--bg-alt)",
            color: "var(--ink-muted)",
          }}
        >
          {episodes.length}
        </span>

        <div className="flex-1" />

        {/* Sort button */}
        <div ref={sortRef} className="relative">
          <button
            type="button"
            onClick={() => setSortOpen((prev) => !prev)}
            className={`inline-flex h-7 items-center gap-1 rounded-[7px] px-2 text-[12px] font-medium transition-colors hover:bg-bg-alt ${
              isCustomSort ? "text-coral" : ""
            }`}
            style={{ color: isCustomSort ? undefined : "var(--ink-muted)" }}
            aria-label="정렬 기준 변경"
          >
            <ArrowUpDown size={14} />
            <span className="max-w-[52px] truncate">{currentSortLabel}</span>
          </button>

          {sortOpen && (
            <div className="absolute right-0 top-[calc(100%+4px)] z-[120] min-w-[130px] rounded-[10px] border border-border-light bg-surface p-1 shadow-lg">
              {SORT_OPTIONS.map((option) => {
                const isActive = option.key === sortKey;
                return (
                  <button
                    key={option.key}
                    type="button"
                    onClick={() => {
                      setSortKey(option.key);
                      setSortOpen(false);
                    }}
                    className={`flex w-full items-center gap-2 rounded-[7px] px-2.5 py-[6px] text-left text-[13px] transition-colors hover:bg-bg-alt ${
                      isActive ? "font-semibold text-coral" : "text-ink-light"
                    }`}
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

        {/* Add episode button */}
        {onCreateEpisode && (
          <button
            type="button"
            onClick={onCreateEpisode}
            disabled={isCreating}
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[7px] transition-colors hover:bg-coral-light disabled:opacity-50"
            style={{ color: "var(--coral)" }}
            aria-label="새 회차 추가"
          >
            {isCreating ? (
              <Loader2 size={15} className="animate-spin" />
            ) : (
              <Plus size={16} strokeWidth={2.5} />
            )}
          </button>
        )}
      </div>

      {/* Search */}
      <div className="px-3 py-2">
        <div
          className="flex items-center gap-[6px] rounded-[9px] px-[11px] py-[6px]"
          style={{ background: "var(--bg-alt)" }}
        >
          <Search size={16} style={{ color: "var(--ink-muted)" }} />
          <input
            ref={inputRef}
            type="text"
            placeholder="검색..."
            onInput={(event) => {
              const nextValue = event.currentTarget.value;
              setHasSearchInput(nextValue.length > 0);
              if (searchDebounceRef.current !== null) {
                clearTimeout(searchDebounceRef.current);
              }
              searchDebounceRef.current = setTimeout(() => {
                searchDebounceRef.current = null;
                setSearchQuery(nextValue);
              }, 200);
            }}
            className="w-full border-none bg-transparent text-[14px] outline-none"
            style={{ color: "var(--ink)" }}
          />
          <button
            type="button"
            className="inline-flex h-[22px] w-[22px] items-center justify-center"
            style={{ visibility: hasSearchInput ? "visible" : "hidden" }}
            onClick={() => {
              clearSearch();
              inputRef.current?.focus();
            }}
            aria-label="검색 초기화"
          >
            <X size={14} style={{ color: "var(--ink-muted)" }} />
          </button>
        </div>
      </div>

      {/* Episode list with DnD */}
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
          <div className="flex-1 overflow-auto px-2 pb-2">
            {filteredEpisodes.map((ep) => (
              <SortableEpisodeItem
                key={ep.id}
                episode={ep}
                isActive={ep.id === activeEpisodeId}
                workId={workId}
                isDragEnabled={isDragEnabled}
                isRenaming={renamingId === ep.id}
                isDeleteTarget={deleteTarget?.id === ep.id}
                renameDraft={renamingId === ep.id ? renameDraft : ""}
                renameInputRef={renameInputRef}
                onRenameStart={(episodeId, currentTitle) => {
                  setRenameDraft(currentTitle);
                  setRenamingId(episodeId);
                }}
                onRenameDraftChange={setRenameDraft}
                onRenameCommit={commitRename}
                onRenameCancel={() => setRenamingId(null)}
                onDeleteRequest={setDeleteTarget}
                onRenameEpisode={onRenameEpisode}
                onDeleteEpisode={onDeleteEpisode}
                onEpisodeClick={onEpisodeClick}
              />
            ))}
          </div>
        </SortableContext>

        <DragOverlay dropAnimation={null}>
          {activeDragEpisode ? (
            <EpisodeDragOverlay episode={activeDragEpisode} />
          ) : null}
        </DragOverlay>
      </DndContext>
      </div>

      {/* Delete confirmation dialog */}
      {deleteTarget && (
        <div
          className="animate-fade-in fixed inset-0 z-[200] flex items-center justify-center"
          style={{ background: "rgba(30, 41, 59, 0.5)" }}
          onClick={() => setDeleteTarget(null)}
        >
          <div
            className="animate-dialog-in w-[400px] rounded-[16px] bg-surface p-6 shadow-lg"
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-dialog-title"
            onClick={(event) => event.stopPropagation()}
            onKeyDown={(event) => {
              if (event.key === "Escape") setDeleteTarget(null);
            }}
          >
            {/* Icon + heading */}
            <div className="flex items-start gap-3.5">
              <div
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
                style={{ background: "color-mix(in srgb, var(--error) 10%, var(--surface))" }}
              >
                <AlertTriangle size={18} style={{ color: "var(--error)" }} />
              </div>
              <div className="min-w-0 flex-1">
                <h3 id="delete-dialog-title" className="text-[15px] font-semibold text-ink">
                  회차를 삭제하시겠습니까?
                </h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-ink-muted">
                  <span className="font-semibold text-ink-light">
                    {deleteTarget.episodeNumber}화{" "}
                    {deleteTarget.title ?? ""}
                  </span>
                  이(가) 영구적으로 삭제됩니다.
                  <br />
                  이 작업은 되돌릴 수 없습니다.
                </p>
              </div>
            </div>

            {/* Actions */}
            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-[8px] border px-4 py-[8px] text-[13px] font-semibold text-ink-light transition-colors hover:bg-bg-alt"
                style={{ borderColor: "var(--border)" }}
              >
                취소
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteEpisode?.(deleteTarget.id);
                  setDeleteTarget(null);
                }}
                className="rounded-[8px] bg-error px-4 py-[8px] text-[13px] font-semibold text-white transition-opacity hover:opacity-90"
              >
                삭제
              </button>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}

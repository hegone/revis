"use client";

import { useRef } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, Pencil, Trash2 } from "lucide-react";
import type { EpisodeSummary } from "@/core/types/episode";
import { formatEpisodeLabel } from "@/core/utils/episode-format";
import { Badge } from "@/core/ui/badge";
import { EPISODE_STATUS_DISPLAY } from "@/features/works/ui/constants";

interface SortableEpisodeRowProps {
  episode: EpisodeSummary;
  isDragEnabled: boolean;
  isRenaming: boolean;
  renameDraft: string;
  renameInputRef: React.RefObject<HTMLInputElement | null>;
  isDeleteTarget: boolean;
  onRenameStart: (episodeId: string, currentTitle: string) => void;
  onRenameDraftChange: (value: string) => void;
  onRenameCommit: () => void;
  onRenameCancel: () => void;
  onDeleteRequest: (episodeId: string) => void;
  onEpisodeClick: (episodeId: string) => void;
}

export function SortableEpisodeRow({
  episode,
  isDragEnabled,
  isRenaming,
  renameDraft,
  renameInputRef,
  isDeleteTarget,
  onRenameStart,
  onRenameDraftChange,
  onRenameCommit,
  onRenameCancel,
  onDeleteRequest,
  onEpisodeClick,
}: SortableEpisodeRowProps) {
  const statusDisplay = EPISODE_STATUS_DISPLAY[episode.status];
  // Prevents onBlur from committing after Escape cancels the rename.
  const escapePressedRef = useRef(false);

  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: episode.id,
    disabled: !isDragEnabled || isRenaming,
  });

  const showDragHandle = isDragEnabled && !isRenaming && !isDeleteTarget;

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform) ?? undefined,
        transition,
        opacity: isDragging ? 0.3 : 1,
        borderStyle: isDragging ? "dashed" : undefined,
      }}
      className={`group relative flex items-center gap-2.5 border-b border-border-light px-4 py-3 transition-colors last:border-b-0 ${
        isDragging
          ? "border-dashed border-border bg-bg-alt"
          : isDeleteTarget
            ? "bg-surface"
            : "hover:bg-bg-alt"
      } ${isDeleteTarget ? "animate-shake-subtle" : ""}`}
      data-testid="episode-row"
    >
      {/* Left danger stripe for delete confirmation */}
      {isDeleteTarget && (
        <div
          className="absolute bottom-1.5 left-0 top-1.5 w-[3px] rounded-full"
          style={{ background: "var(--error)" }}
          data-testid="danger-stripe"
        />
      )}

      {/* Drag handle */}
      <span className="flex w-8 justify-center">
        {showDragHandle ? (
          <button
            ref={setActivatorNodeRef}
            type="button"
            className="flex h-6 w-6 cursor-grab items-center justify-center rounded text-ink-muted opacity-30 transition-opacity group-hover:opacity-100 active:cursor-grabbing"
            aria-label="드래그하여 순서 변경"
            data-testid="drag-handle"
            {...attributes}
            {...listeners}
          >
            <GripVertical size={14} />
          </button>
        ) : (
          <span className="w-6" />
        )}
      </span>

      {/* Episode number */}
      <span
        className={`w-12 text-center font-mono text-sm font-semibold ${isDeleteTarget ? "text-ink-muted line-through decoration-error/40" : "text-ink"}`}
      >
        {formatEpisodeLabel(episode.episodeNumber)}
      </span>

      {/* Title — inline rename or clickable */}
      <span className="flex min-w-0 flex-1 items-center">
        {isRenaming ? (
          <input
            ref={renameInputRef}
            type="text"
            value={renameDraft}
            onChange={(event) => onRenameDraftChange(event.target.value)}
            onBlur={() => {
              if (!escapePressedRef.current) onRenameCommit();
              escapePressedRef.current = false;
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") onRenameCommit();
              if (event.key === "Escape") {
                escapePressedRef.current = true;
                onRenameCancel();
              }
            }}
            className="min-w-0 flex-1 rounded border border-coral bg-surface px-1.5 py-0.5 text-sm text-ink outline-none"
            data-testid="rename-input"
          />
        ) : (
          <button
            type="button"
            className={`min-w-0 flex-1 cursor-pointer truncate text-left text-sm transition-colors ${
              isDeleteTarget
                ? "text-ink-muted line-through decoration-error/40"
                : "text-ink-light hover:text-coral"
            }`}
            onClick={() => onEpisodeClick(episode.id)}
            aria-label={episode.title ?? formatEpisodeLabel(episode.episodeNumber)}
          >
            {episode.title ?? formatEpisodeLabel(episode.episodeNumber)}
          </button>
        )}
      </span>

      {/* Character count */}
      <span
        className={`w-20 text-right font-mono text-xs ${isDeleteTarget ? "text-ink-muted line-through decoration-error/40" : "text-ink-muted"}`}
      >
        {episode.charCount.toLocaleString()}
      </span>

      {/* Status badge */}
      <span className="flex w-20 justify-center">
        <Badge variant={statusDisplay.variant}>{statusDisplay.label}</Badge>
      </span>

      {/* Last updated date */}
      <span
        className={`w-28 text-right text-xs ${isDeleteTarget ? "text-ink-muted line-through decoration-error/40" : "text-ink-muted"}`}
      >
        {episode.updatedAt.slice(0, 10)}
      </span>

      {/* Hover action group: rename + delete */}
      <span
        className={`flex w-14 justify-end gap-0.5 transition-opacity ${
          isDeleteTarget ? "opacity-100" : "opacity-0 group-hover:opacity-100"
        }`}
      >
        {!isRenaming && !isDeleteTarget && (
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onRenameStart(episode.id, episode.title ?? "");
            }}
            className="flex h-7 w-7 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-bg-alt hover:text-info"
            aria-label="제목 수정"
            data-testid="rename-button"
          >
            <Pencil size={13} />
          </button>
        )}
        <button
          className="flex h-7 w-7 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-error/5 hover:text-error"
          onClick={() => onDeleteRequest(episode.id)}
          aria-label="삭제"
        >
          <Trash2 size={13} />
        </button>
      </span>
    </div>
  );
}

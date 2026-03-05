"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useRouter } from "next/navigation";
import { GripVertical, Pencil, Trash2, AlertTriangle } from "lucide-react";
import type { EpisodeSummary } from "@/core/types/episode";
import { formatEpisodeLabel } from "@/core/utils/episode-format";
import { EDITOR_STATUS_DISPLAY } from "@/features/editor/types";

interface SortableEpisodeItemProps {
  episode: EpisodeSummary;
  isActive: boolean;
  workId: string;
  isDragEnabled: boolean;
  isRenaming: boolean;
  isDeleteTarget: boolean;
  renameDraft: string;
  renameInputRef: React.RefObject<HTMLInputElement | null>;
  onRenameStart: (episodeId: string, currentTitle: string) => void;
  onRenameDraftChange: (value: string) => void;
  onRenameCommit: () => void;
  onRenameCancel: () => void;
  onDeleteRequest: (episode: EpisodeSummary) => void;
  onRenameEpisode?: (episodeId: string, title: string) => void;
  onDeleteEpisode?: (episodeId: string) => void;
  onEpisodeClick?: (episodeId: string) => void;
}

export function SortableEpisodeItem({
  episode,
  isActive,
  workId,
  isDragEnabled,
  isRenaming,
  isDeleteTarget,
  renameDraft,
  renameInputRef,
  onRenameStart,
  onRenameDraftChange,
  onRenameCommit,
  onRenameCancel,
  onDeleteRequest,
  onRenameEpisode,
  onDeleteEpisode,
  onEpisodeClick,
}: SortableEpisodeItemProps) {
  const router = useRouter();
  const statusDisplay = EDITOR_STATUS_DISPLAY[episode.status];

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

  const showDragHandle = isDragEnabled && !isRenaming;

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform) ?? undefined,
        transition,
        background: isDragging
          ? "var(--bg-alt)"
          : isDeleteTarget
            ? "var(--surface)"
            : isActive
              ? "var(--coral-light)"
              : "transparent",
        color: isDeleteTarget
          ? "var(--ink-muted)"
          : isActive
            ? "var(--coral)"
            : "var(--ink-light)",
        opacity: isDragging ? 0.3 : 1,
        borderStyle: isDragging ? "dashed" : "solid",
        borderWidth: isDragging ? "1px" : "0px",
        borderColor: isDragging ? "var(--border-light)" : "transparent",
      }}
      className={`group relative flex w-full items-center gap-[9px] rounded-[9px] px-1.5 py-2 text-left text-[15px] transition-all duration-150 ${
        isActive && !isDeleteTarget ? "font-semibold" : ""
      } ${isDeleteTarget ? "animate-shake-subtle" : ""}`}
      data-active={isActive}
      data-testid="episode-item"
    >
      {/* Left danger stripe */}
      {isDeleteTarget && (
        <div
          className="absolute left-0 top-[6px] bottom-[6px] w-[3px] rounded-full"
          style={{ background: "var(--error)" }}
        />
      )}
      {/* Drag handle */}
      {showDragHandle && (
        <button
          ref={setActivatorNodeRef}
          type="button"
          className="flex h-5 w-4 shrink-0 cursor-grab items-center justify-center opacity-0 transition-opacity group-hover:opacity-100 active:cursor-grabbing"
          style={{ color: "var(--ink-muted)" }}
          aria-label="드래그하여 순서 변경"
          data-testid="drag-handle"
          {...attributes}
          {...listeners}
        >
          <GripVertical size={14} />
        </button>
      )}

      {/* Spacer when drag handle hidden */}
      {!showDragHandle && <div className="w-[5px] shrink-0" />}

      {/* Episode number */}
      <span
        className={`min-w-[45px] shrink-0 font-mono text-[13px] font-semibold ${isDeleteTarget ? "line-through decoration-error/40" : ""}`}
        style={{
          color: isActive && !isDeleteTarget
            ? "var(--coral)"
            : "var(--ink-muted)",
        }}
      >
        {formatEpisodeLabel(episode.episodeNumber)}
      </span>

      {/* Title — inline rename or clickable */}
      {isRenaming ? (
        <input
          ref={renameInputRef}
          type="text"
          value={renameDraft}
          onChange={(event) => onRenameDraftChange(event.target.value)}
          onBlur={onRenameCommit}
          onKeyDown={(event) => {
            if (event.key === "Enter") onRenameCommit();
            if (event.key === "Escape") onRenameCancel();
          }}
          className="min-w-0 flex-1 rounded border border-coral bg-surface px-1.5 py-0.5 text-[14px] text-ink outline-none"
        />
      ) : (
        <button
          type="button"
          className={`min-w-0 flex-1 cursor-pointer overflow-hidden text-ellipsis whitespace-nowrap text-left ${isDeleteTarget ? "line-through decoration-error/40" : ""}`}
          onClick={() =>
            onEpisodeClick
              ? onEpisodeClick(episode.id)
              : router.push(`/editor/${workId}/${episode.id}`)
          }
        >
          {episode.title ?? formatEpisodeLabel(episode.episodeNumber)}
        </button>
      )}

      {/* Hover actions — left of status dot */}
      {!isRenaming && (onRenameEpisode || onDeleteEpisode) && (
        <div
          className={`mr-1.5 flex shrink-0 items-center gap-0.5 transition-opacity ${
            isDeleteTarget ? "opacity-100" : "opacity-0 group-hover:opacity-100"
          }`}
        >
          {onRenameEpisode && !isDeleteTarget && (
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                onRenameStart(episode.id, episode.title ?? "");
              }}
              className="inline-flex h-5 w-5 items-center justify-center rounded-[4px] text-ink-muted transition-colors hover:bg-bg-alt hover:text-info"
              aria-label="제목 수정"
            >
              <Pencil size={12} />
            </button>
          )}
          {isDeleteTarget && (
            <AlertTriangle size={13} style={{ color: "var(--error)" }} className="shrink-0" />
          )}
          {onDeleteEpisode && !isDeleteTarget && (
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                onDeleteRequest(episode);
              }}
              className="inline-flex h-5 w-5 items-center justify-center rounded-[4px] text-ink-muted transition-colors hover:bg-error/10 hover:text-error"
              aria-label="회차 삭제"
            >
              <Trash2 size={12} />
            </button>
          )}
        </div>
      )}

      {/* Status dot */}
      <div
        className="h-2 w-2 shrink-0 rounded-full"
        style={{ background: statusDisplay.color }}
        title={statusDisplay.label}
        aria-label={statusDisplay.label}
      />
    </div>
  );
}

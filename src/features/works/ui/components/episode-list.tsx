"use client";

import {
  GripVertical,
  ChevronUp,
  ChevronDown,
  Trash2,
  Clock,
} from "lucide-react";
import type { Episode } from "@/core/types/episode";
import { Badge } from "@/core/ui/badge";
import { EPISODE_STATUS_DISPLAY } from "@/features/works/ui/constants";

interface EpisodeListProps {
  episodes: Episode[];
  onMoveUp: (index: number) => void;
  onMoveDown: (index: number) => void;
  onDelete: (episodeId: string) => void;
  onEpisodeClick: (episodeId: string) => void;
}

export function EpisodeList({
  episodes,
  onMoveUp,
  onMoveDown,
  onDelete,
  onEpisodeClick,
}: EpisodeListProps) {
  if (episodes.length === 0) {
    return (
      <div className="rounded-lg border border-border-light bg-surface">
        <div className="py-12 text-center">
          <p className="mb-1.5 text-sm font-medium text-ink-light">
            아직 회차가 없어요
          </p>
          <p className="text-sm font-light leading-relaxed text-ink-muted">
            새 회차를 만들어 집필을 시작해보세요.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-lg border border-border-light bg-surface">
      {/* Table header */}
      <div className="flex items-center gap-2.5 border-b border-border-light bg-bg-alt px-4 py-2.5 text-xs font-semibold text-ink-muted">
        <span className="w-8" />
        <span className="w-12 font-mono">회차</span>
        <span className="flex-1">제목</span>
        <span className="w-16 text-right font-mono">글자 수</span>
        <span className="w-20 text-center">상태</span>
        <span className="w-32 text-right">수정일</span>
        <span className="w-[70px]" />
      </div>

      {/* Rows */}
      {episodes.map((episode, index) => {
        const statusDisplay = EPISODE_STATUS_DISPLAY[episode.status];
        return (
          <div
            key={episode.id}
            className="flex items-center gap-2.5 border-b border-border-light px-4 py-3 transition-colors last:border-b-0 hover:bg-bg-alt"
          >
            {/* Grip handle */}
            <span className="flex w-8 justify-center text-ink-muted opacity-40">
              <GripVertical size={14} />
            </span>

            {/* Episode number */}
            <span className="w-12 font-mono text-sm font-semibold text-ink">
              {episode.episodeNumber}화
            </span>

            {/* Title — clickable to navigate */}
            <span
              className="flex-1 cursor-pointer truncate text-sm text-ink-light transition-colors hover:text-coral"
              onClick={() => onEpisodeClick(episode.id)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter") onEpisodeClick(episode.id);
              }}
            >
              {episode.title ?? `${episode.episodeNumber}화`}
            </span>

            {/* Character count */}
            <span className="w-16 text-right font-mono text-xs text-ink-muted">
              {episode.charCount.toLocaleString()}
            </span>

            {/* Status badge */}
            <span className="flex w-20 justify-center">
              <Badge variant={statusDisplay.variant}>
                {statusDisplay.label}
              </Badge>
            </span>

            {/* Last updated date */}
            <span className="flex w-32 items-center justify-end gap-1 text-xs text-ink-muted">
              <Clock size={14} />
              {episode.updatedAt.slice(0, 10)}
            </span>

            {/* Reorder + delete actions */}
            <span className="flex w-[70px] justify-end gap-0.5">
              <button
                className="flex h-7 w-7 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-bg-alt hover:text-ink-light disabled:opacity-25"
                onClick={() => onMoveUp(index)}
                disabled={index === 0}
                aria-label="위로 이동"
              >
                <ChevronUp size={14} />
              </button>
              <button
                className="flex h-7 w-7 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-bg-alt hover:text-ink-light disabled:opacity-25"
                onClick={() => onMoveDown(index)}
                disabled={index === episodes.length - 1}
                aria-label="아래로 이동"
              >
                <ChevronDown size={14} />
              </button>
              <button
                className="flex h-7 w-7 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-error/5 hover:text-error"
                onClick={() => onDelete(episode.id)}
                aria-label="삭제"
              >
                <Trash2 size={14} />
              </button>
            </span>
          </div>
        );
      })}
    </div>
  );
}

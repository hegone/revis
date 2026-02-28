"use client";

import { BookOpen, Clock } from "lucide-react";
import type { Work } from "@/core/types/work";
import { Badge } from "@/core/ui/badge";
import { getGenreDisplay, WORK_STATUS_DISPLAY, PLATFORM_OPTIONS } from "@/features/works/ui/constants";

interface WorkCardProps {
  work: Work;
  episodeCount: number;
  charCount: number;
  onClick: () => void;
}

export function WorkCard({ work, episodeCount, charCount, onClick }: WorkCardProps) {
  const genre = getGenreDisplay(work.genre);
  const status = WORK_STATUS_DISPLAY[work.status];
  const platform = PLATFORM_OPTIONS.find((p) => p.value === work.platform);

  return (
    <article
      onClick={onClick}
      className="cursor-pointer rounded-lg border border-border-light bg-surface p-5 transition-all duration-300 hover:-translate-y-0.5 hover:border-border hover:shadow-md"
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") onClick();
      }}
    >
      {/* Top row: icon + status */}
      <div className="mb-3.5 flex items-start justify-between">
        <div className="flex h-[42px] w-[42px] items-center justify-center rounded-lg bg-ink-muted/10 text-ink-muted">
          <BookOpen size={20} />
        </div>
        <Badge variant={status.variant}>{status.label}</Badge>
      </div>

      {/* Title */}
      <h3 className="mb-1.5 text-base font-bold leading-snug text-ink">{work.title}</h3>

      {/* Tags */}
      <div className="mb-4 flex flex-wrap gap-1.5">
        <Badge variant={genre.variant}>{genre.label}</Badge>
        {platform && platform.value !== "none" && (
          <Badge variant="muted">{platform.label}</Badge>
        )}
      </div>

      {/* Footer stats */}
      <div className="flex items-center gap-4 border-t border-border-light pt-3.5">
        <div className="flex items-center gap-1">
          <span className="font-mono text-sm font-semibold text-ink">{episodeCount}</span>
          <span className="text-xs text-ink-muted">회차</span>
        </div>
        <div className="flex items-center gap-1">
          <span className="font-mono text-sm font-semibold text-ink">
            {(charCount / 10000).toFixed(1)}
          </span>
          <span className="text-xs text-ink-muted">만 자</span>
        </div>
        <span className="ml-auto flex items-center gap-1 text-xs text-ink-muted">
          <Clock size={14} />
          {work.updatedAt.slice(0, 10)}
        </span>
      </div>
    </article>
  );
}

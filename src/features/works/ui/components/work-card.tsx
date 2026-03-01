"use client";

import { Archive, BookOpen, Clock, Pencil } from "lucide-react";
import type { Work } from "@/core/types/work";
import { Badge } from "@/core/ui/badge";
import {
  getGenreDisplayList,
  getPlatformDisplayList,
  WORK_STATUS_DISPLAY,
} from "@/features/works/ui/constants";
import { GenreBadge } from "@/features/works/ui/components/genre-badge";
import { PlatformBadge } from "@/features/works/ui/components/platform-badge";

interface WorkCardProps {
  work: Work;
  episodeCount?: number | null;
  charCount?: number | null;
  loading?: boolean;
  onClick: () => void;
  onArchive?: () => void;
  onEdit?: () => void;
}

export function WorkCard({
  work,
  episodeCount,
  charCount,
  loading = false,
  onClick,
  onArchive,
  onEdit,
}: WorkCardProps) {
  const genres = getGenreDisplayList(work.genre);
  const platforms = getPlatformDisplayList(work.platform);
  const status = WORK_STATUS_DISPLAY[work.status];
  const hasStats = episodeCount !== null && episodeCount !== undefined
    && charCount !== null && charCount !== undefined;

  return (
    <article
      onClick={loading ? undefined : onClick}
      className={`group relative cursor-pointer rounded-xl border border-border-light bg-surface p-5 transition-all duration-300 hover:-translate-y-0.5 hover:border-border hover:shadow-md ${loading ? "pointer-events-none" : ""}`}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (loading) return;
        if (e.target !== e.currentTarget) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onClick();
        }
      }}
    >
      {/* Top row: icon + actions + status */}
      <div className="mb-4 flex items-start justify-between">
        <div className="flex h-[42px] w-[42px] items-center justify-center rounded-xl bg-coral-light text-coral">
          <BookOpen size={20} />
        </div>
        <div className="flex items-center gap-1">
          {onEdit && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onEdit();
              }}
              className="rounded-md p-1 text-ink-muted opacity-100 transition-all hover:bg-info/10 hover:text-info md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100"
              aria-label="작품 수정"
            >
              <Pencil size={14} />
            </button>
          )}
          {onArchive && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onArchive();
              }}
              className="rounded-md p-1 text-ink-muted opacity-100 transition-all hover:bg-warning/10 hover:text-warning md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100"
              aria-label="작품 보관"
            >
              <Archive size={14} />
            </button>
          )}
          <Badge variant={status.variant}>{status.label}</Badge>
        </div>
      </div>

      {/* Title */}
      <h3 className="mb-2 text-base font-bold leading-snug text-ink">{work.title}</h3>

      {/* Tags */}
      <div className="mb-4 flex flex-col gap-1.5">
        <div className="flex flex-wrap gap-1.5">
          {genres.map((genre, idx) => (
            <GenreBadge key={idx} label={genre.label} color={genre.color} />
          ))}
        </div>
        {platforms.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {platforms.map((plat) => (
              <PlatformBadge key={plat.value} label={plat.label} />
            ))}
          </div>
        )}
      </div>

      {/* Footer stats */}
      <div className="flex items-center gap-4 border-t border-border-light pt-3.5">
        <div className="flex items-center gap-1">
          <span className="font-mono text-sm font-bold text-ink">
            {hasStats ? episodeCount : "—"}
          </span>
          <span className="text-xs text-ink-muted">회차</span>
        </div>
        <div className="flex items-center gap-1">
          <span className="font-mono text-sm font-bold text-ink">
            {hasStats ? (Number(charCount) / 10000).toFixed(1) : "—"}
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

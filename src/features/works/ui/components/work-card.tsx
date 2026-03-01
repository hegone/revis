"use client";

import { Archive, Clock, Pencil } from "lucide-react";
import type { Work } from "@/core/types/work";
import type { EpisodeStatusBreakdown } from "@/core/types/episode";
import {
  getGenreDisplayList,
  getPlatformDisplayList,
  WORK_STATUS_DISPLAY,
} from "@/features/works/ui/constants";
import { EpisodeProgressBar } from "@/features/works/ui/components/episode-progress-bar";
import { formatRelativeTime } from "@/core/utils/relative-time";

const STATUS_DOT_COLORS: Record<string, string> = {
  active: "bg-success",
  completed: "bg-purple",
  hiatus: "bg-warning",
  archived: "bg-ink-muted",
};

interface WorkCardProps {
  work: Work;
  episodeCount?: number | null;
  charCount?: number | null;
  statusBreakdown?: EpisodeStatusBreakdown | null;
  loading?: boolean;
  onClick: () => void;
  onArchive?: () => void;
  onEdit?: () => void;
}

export function WorkCard({
  work,
  episodeCount,
  charCount,
  statusBreakdown,
  loading = false,
  onClick,
  onArchive,
  onEdit,
}: WorkCardProps) {
  const genres = getGenreDisplayList(work.genre);
  const platforms = getPlatformDisplayList(work.platform);
  const status = WORK_STATUS_DISPLAY[work.status];
  const hasStats =
    episodeCount !== null &&
    episodeCount !== undefined &&
    charCount !== null &&
    charCount !== undefined;

  const genrePlatformParts: string[] = [];
  genres.forEach((g) => genrePlatformParts.push(g.label));
  platforms.forEach((p) => genrePlatformParts.push(p.label));
  const genrePlatformText = genrePlatformParts.join(" · ");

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
      {/* Top row: title + actions + status */}
      <div className="mb-1 flex items-start justify-between gap-2">
        <h3 className="text-base font-bold leading-snug text-ink">{work.title}</h3>
        <div className="flex shrink-0 items-center gap-1">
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
          <span className="flex items-center gap-1.5 text-xs text-ink-muted">
            <span className={`inline-block h-2 w-2 rounded-full ${STATUS_DOT_COLORS[work.status] ?? "bg-ink-muted"}`} />
            {status.label}
          </span>
        </div>
      </div>

      {/* Genre + Platform */}
      <p className="mb-4 text-sm text-ink-light">{genrePlatformText}</p>

      {/* Progress bar */}
      {statusBreakdown && (
        <div className="mb-4">
          <EpisodeProgressBar breakdown={statusBreakdown} />
        </div>
      )}

      {/* Footer stats */}
      <div className="flex items-center gap-4 border-t border-border-light pt-3">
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
          {formatRelativeTime(work.updatedAt)}
        </span>
      </div>
    </article>
  );
}

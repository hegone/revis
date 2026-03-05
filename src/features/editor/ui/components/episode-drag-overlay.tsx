"use client";

import type { EpisodeSummary } from "@/core/types/episode";
import { formatEpisodeLabel } from "@/core/utils/episode-format";
import { EDITOR_STATUS_DISPLAY } from "@/features/editor/types";

interface EpisodeDragOverlayProps {
  episode: EpisodeSummary;
}

export function EpisodeDragOverlay({ episode }: EpisodeDragOverlayProps) {
  const statusDisplay = EDITOR_STATUS_DISPLAY[episode.status];

  return (
    <div
      className="flex items-center gap-[9px] rounded-[9px] border px-3 py-2 text-[15px] shadow-lg"
      style={{
        background: "var(--surface)",
        borderColor: "var(--coral)",
        color: "var(--ink-light)",
        transform: "scale(1.02)",
        width: "fit-content",
        minWidth: 180,
        maxWidth: 300,
      }}
    >
      {/* Episode number */}
      <span
        className="min-w-[35px] shrink-0 font-mono text-[13px] font-semibold"
        style={{ color: "var(--coral)" }}
      >
        {formatEpisodeLabel(episode.episodeNumber)}
      </span>

      {/* Title */}
      <span className="overflow-hidden text-ellipsis whitespace-nowrap font-medium">
        {episode.title ?? formatEpisodeLabel(episode.episodeNumber)}
      </span>

      {/* Status dot */}
      <div
        className="ml-auto h-2 w-2 shrink-0 rounded-full"
        style={{ background: statusDisplay.color }}
      />
    </div>
  );
}

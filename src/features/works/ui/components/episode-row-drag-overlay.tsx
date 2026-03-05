"use client";

import type { EpisodeSummary } from "@/core/types/episode";
import { formatEpisodeLabel } from "@/core/utils/episode-format";
import { Badge } from "@/core/ui/badge";
import { EPISODE_STATUS_DISPLAY } from "@/features/works/ui/constants";

interface EpisodeRowDragOverlayProps {
  episode: EpisodeSummary;
}

export function EpisodeRowDragOverlay({
  episode,
}: EpisodeRowDragOverlayProps) {
  const statusDisplay = EPISODE_STATUS_DISPLAY[episode.status];

  return (
    <div
      className="flex items-center gap-2.5 rounded-lg border px-4 py-2.5 text-sm shadow-lg"
      style={{
        background: "var(--surface)",
        borderColor: "var(--coral)",
        color: "var(--ink-light)",
        transform: "scale(1.02)",
        minWidth: 250,
      }}
    >
      <span
        className="shrink-0 font-mono text-sm font-semibold"
        style={{ color: "var(--coral)" }}
      >
        {formatEpisodeLabel(episode.episodeNumber)}
      </span>

      <span className="flex-1 overflow-hidden text-ellipsis whitespace-nowrap font-medium">
        {episode.title ?? formatEpisodeLabel(episode.episodeNumber)}
      </span>

      <Badge variant={statusDisplay.variant}>{statusDisplay.label}</Badge>
    </div>
  );
}

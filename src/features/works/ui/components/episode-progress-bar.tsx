import type { EpisodeStatusBreakdown } from "@/core/types/episode";
import { EPISODE_STATUS_DISPLAY } from "@/features/works/ui/constants";

const STATUS_COLORS: Record<keyof EpisodeStatusBreakdown, string> = {
  published: "bg-coral",
  ready: "bg-success",
  proofread: "bg-purple",
  reviewing: "bg-info",
  draft: "bg-border",
};

const SEGMENT_ORDER: (keyof EpisodeStatusBreakdown)[] = [
  "published",
  "ready",
  "proofread",
  "reviewing",
  "draft",
];

interface EpisodeProgressBarProps {
  breakdown: EpisodeStatusBreakdown;
}

export function EpisodeProgressBar({ breakdown }: EpisodeProgressBarProps) {
  const total = SEGMENT_ORDER.reduce((sum, key) => sum + breakdown[key], 0);

  if (total === 0) return null;

  const ariaLabel = SEGMENT_ORDER
    .filter((key) => breakdown[key] > 0)
    .map((key) => `${breakdown[key]} ${EPISODE_STATUS_DISPLAY[key].label}`)
    .join(", ");

  return (
    <div className="space-y-1.5">
      {/* Bar */}
      <div
        className="flex h-1.5 w-full overflow-hidden rounded-full bg-border-light"
        role="img"
        aria-label={ariaLabel}
      >
        {SEGMENT_ORDER.map((key) => {
          const count = breakdown[key];
          if (count === 0) return null;
          const widthPercent = (count / total) * 100;
          return (
            <div
              key={key}
              className={`${STATUS_COLORS[key]} transition-all duration-500`}
              style={{ width: `${widthPercent}%` }}
            />
          );
        })}
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-x-3 gap-y-0.5">
        {SEGMENT_ORDER.map((key) => {
          const count = breakdown[key];
          if (count === 0) return null;
          return (
            <span key={key} className="flex items-center gap-1 text-xs text-ink-muted">
              <span className={`inline-block h-2 w-2 rounded-sm ${STATUS_COLORS[key]}`} />
              {count} {EPISODE_STATUS_DISPLAY[key].label}
            </span>
          );
        })}
      </div>
    </div>
  );
}

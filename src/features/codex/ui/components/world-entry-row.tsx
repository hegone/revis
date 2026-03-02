"use client";

import type { CodexEntry } from "@/core/types/codex";
import { CategoryIcon, getCategoryLabel } from "@/features/codex/ui/components/category-icon";
import { GradeBadge } from "@/features/codex/ui/components/grade-badge";
import { CodexStatusBadge } from "@/features/codex/ui/components/codex-status-badge";
import { cn } from "@/core/utils/cn";

interface WorldEntryRowProps {
  entry: CodexEntry;
  dimmed: boolean;
  onClick: () => void;
}

export function WorldEntryRow({ entry, dimmed, onClick }: WorldEntryRowProps) {
  const rawGrade = entry.attributes.grade;
  const grade = typeof rawGrade === "string" ? rawGrade : undefined;

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "group flex w-full items-center gap-3 rounded-lg border bg-surface px-4 py-3 text-left transition-all",
        entry.status === "draft"
          ? "border-dashed border-warning/50"
          : "border-border",
        dimmed
          ? "opacity-40"
          : "hover:bg-bg-alt hover:shadow-sm",
      )}
    >
      {/* Category icon */}
      <CategoryIcon category={entry.category} size={16} showBackground />

      {/* Content */}
      <div className="min-w-0 flex-1">
        <div className="mb-0.5 flex items-center gap-2">
          <span className="truncate text-sm font-medium text-ink group-hover:text-coral transition-colors">
            {entry.name}
          </span>
          <GradeBadge grade={grade} />
          {entry.status === "draft" && <CodexStatusBadge status="draft" />}
        </div>
        {entry.description && (
          <p className="line-clamp-2 text-xs leading-relaxed text-ink-muted">
            {entry.description}
          </p>
        )}
      </div>

      {/* Episode info */}
      <div className="shrink-0 text-right text-xs text-ink-muted">
        <div>{getCategoryLabel(entry.category)}</div>
        {(entry.firstEpisode || entry.lastEpisode) && (
          <div>
            {entry.firstEpisode ?? "?"}–{entry.lastEpisode ?? "?"}화
          </div>
        )}
      </div>
    </button>
  );
}

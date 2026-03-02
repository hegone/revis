"use client";

import Link from "next/link";
import type { CodexEntry } from "@/core/types/codex";
import { Sparkles } from "lucide-react";
import { CategoryIcon, getCategoryLabel } from "@/features/codex/ui/components/category-icon";
import { GradeBadge } from "@/features/codex/ui/components/grade-badge";
import { CodexStatusBadge } from "@/features/codex/ui/components/codex-status-badge";
import { cn } from "@/core/utils/cn";

interface WorldEntryRowProps {
  entry: CodexEntry;
  workId: string;
  dimmed: boolean;
  hasAiChanges?: boolean;
}

export function WorldEntryRow({ entry, workId, dimmed, hasAiChanges }: WorldEntryRowProps) {
  const rawGrade = entry.attributes.grade;
  const grade = typeof rawGrade === "string" ? rawGrade : undefined;

  return (
    <Link
      href={`/codex/${workId}/${entry.id}`}
      className={cn(
        "group flex w-full items-center gap-3 border-b border-border px-4 py-3 text-left transition-all last:border-b-0",
        entry.status === "draft" && "border-dashed border-warning/50",
        dimmed
          ? "opacity-40"
          : "hover:bg-bg-alt hover:rounded-lg hover:-mx-0 hover:shadow-sm",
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
          {hasAiChanges && (
            <span className="inline-flex items-center gap-0.5 rounded-md bg-purple/10 px-1.5 py-0.5 text-[10px] font-medium text-purple">
              <Sparkles size={10} />
              변경 감지
            </span>
          )}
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
    </Link>
  );
}

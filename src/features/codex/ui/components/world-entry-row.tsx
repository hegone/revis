"use client";

import Link from "next/link";
import type { CodexEntry } from "@/core/types/codex";
import { Sparkles } from "lucide-react";
import { CategoryIcon, getCategoryLabel } from "@/features/codex/ui/components/category-icon";
import { GradeBadge } from "@/features/codex/ui/components/grade-badge";
import { CodexStatusBadge } from "@/features/codex/ui/components/codex-status-badge";
import { CATEGORY_FIELDS } from "@/features/codex/ui/codex-constants";
import { formatEpisodeRange } from "@/features/codex/ui/codex-utils";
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

  // Extract top 1-2 key attributes for preview chips
  const categoryFields = CATEGORY_FIELDS[entry.category] ?? [];
  const topAttrs: { label: string; value: string }[] = [];
  for (const field of categoryFields) {
    if (topAttrs.length >= 2) break;
    if (field.key === "grade" || field.key === "traits") continue;
    const val = entry.attributes[field.key];
    if (typeof val === "string" && val.trim()) {
      topAttrs.push({ label: field.label, value: val.length > 20 ? `${val.slice(0, 20)}…` : val });
    }
  }

  return (
    <Link
      href={`/codex/${workId}/${entry.id}`}
      aria-label={`${entry.name} 상세 보기`}
      className={cn(
        "group flex w-full items-center gap-4 px-5 py-4 text-left transition-all duration-200 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/50 focus-visible:ring-inset",
        "border-b border-border last:border-b-0",
        dimmed
          ? "opacity-40"
          : "hover:bg-bg-alt hover:rounded-lg hover:-mx-0 hover:shadow-sm",
      )}
    >
      {/* Category icon */}
      <CategoryIcon category={entry.category} size={20} showBackground />

      {/* Content */}
      <div className="min-w-0 flex-1">
        <div className="mb-0.5 flex items-center gap-2">
          <span className="truncate text-sm font-semibold text-ink group-hover:text-coral transition-colors">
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
          <p className="mb-1 line-clamp-2 text-sm leading-relaxed text-ink-muted">
            {entry.description}
          </p>
        )}
        {/* Attribute preview chips */}
        {topAttrs.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {topAttrs.map((attr) => (
              <span key={attr.label} className="inline-flex items-center gap-1 rounded-md bg-bg-alt px-2 py-0.5 text-xs text-ink-light">
                <span className="text-ink-muted">{attr.label}:</span>
                <span className="font-medium">{attr.value}</span>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Episode info */}
      <div className="shrink-0 text-right text-sm text-ink-muted">
        <div className="text-xs">{getCategoryLabel(entry.category)}</div>
        {(entry.firstEpisode !== null || entry.lastEpisode !== null) && (
          <div className="font-mono">
            {formatEpisodeRange(entry.firstEpisode, entry.lastEpisode)}
          </div>
        )}
      </div>
    </Link>
  );
}

"use client";

import Link from "next/link";
import type { CodexEntry } from "@/core/types/codex";
import { GradeBadge } from "@/features/codex/ui/components/grade-badge";
import { CodexStatusBadge } from "@/features/codex/ui/components/codex-status-badge";
import { CategoryIcon } from "@/features/codex/ui/components/category-icon";
import { isInEpRange, formatEpisodeRange } from "@/features/codex/ui/codex-utils";
import { cn } from "@/core/utils/cn";

interface CharacterListRowProps {
  entry: CodexEntry;
  workId: string;
  epRange: { from: number | null; to: number | null };
  membershipSummary?: string;
  skillSummaries?: string[];
}

export function CharacterListRow({
  entry,
  workId,
  epRange,
  membershipSummary,
  skillSummaries,
}: CharacterListRowProps) {
  const attrs = entry.attributes;
  const grade = typeof attrs.grade === "string" ? attrs.grade : undefined;
  const role = typeof attrs.role === "string" ? attrs.role : undefined;
  const appearance = typeof attrs.appearance === "string" ? attrs.appearance : undefined;
  const age = typeof attrs.age === "string" ? attrs.age : undefined;
  const traits = Array.isArray(attrs.traits) ? (attrs.traits as string[]) : undefined;
  const inRange = isInEpRange(entry, epRange);
  const hasActiveRange = epRange.from !== null || epRange.to !== null;
  const dimmed = hasActiveRange && !inRange;

  // Inline attribute chips
  const inlineAttrs: { label: string; value: string }[] = [];
  if (membershipSummary) inlineAttrs.push({ label: "소속", value: membershipSummary });
  if (skillSummaries && skillSummaries.length > 0) {
    const visible = skillSummaries.slice(0, 2);
    const suffix = skillSummaries.length > 2 ? ` +${skillSummaries.length - 2}` : "";
    inlineAttrs.push({ label: "스킬", value: `${visible.join(", ")}${suffix}` });
  }
  if (age) inlineAttrs.push({ label: "나이", value: age });
  if (role) inlineAttrs.push({ label: "역할", value: role });

  return (
    <Link
      href={`/codex/${workId}/${entry.id}`}
      aria-label={`${entry.name} 상세 보기`}
      className={cn(
        "group flex w-full items-center gap-4 border-b border-border px-5 py-4 text-left transition-all duration-200 ease-out last:border-b-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/50 focus-visible:ring-inset",
        entry.status === "draft" && "border-dashed border-warning/50",
        dimmed
          ? "opacity-40"
          : "hover:bg-bg-alt hover:rounded-lg hover:shadow-sm",
      )}
    >
      {/* Character icon */}
      <CategoryIcon category="character" size={20} showBackground />

      {/* Content */}
      <div className="min-w-0 flex-1">
        <div className="mb-0.5 flex items-center gap-2">
          <span className="truncate text-sm font-semibold text-ink group-hover:text-coral transition-colors">
            {entry.name}
          </span>
          <GradeBadge grade={grade} />
          {entry.status === "draft" && <CodexStatusBadge status="draft" />}
        </div>
        {(appearance || entry.description) && (
          <p className="mb-1 line-clamp-2 text-sm leading-relaxed text-ink-muted">
            {appearance ?? entry.description}
          </p>
        )}
        {/* Attribute chips + traits */}
        {(inlineAttrs.length > 0 || (traits && traits.length > 0)) && (
          <div className="flex flex-wrap gap-1.5">
            {inlineAttrs.map((attr) => (
              <span key={attr.label} className="inline-flex items-center gap-1 rounded-md bg-bg-alt px-2 py-0.5 text-xs text-ink-light">
                <span className="text-ink-muted">{attr.label}:</span>
                <span className="font-medium">{attr.value}</span>
              </span>
            ))}
            {traits && traits.slice(0, 3).map((trait) => (
              <span key={trait} className="rounded-full bg-coral-light px-2 py-0.5 text-xs font-medium text-coral">
                {trait}
              </span>
            ))}
            {traits && traits.length > 3 && (
              <span className="text-xs text-ink-muted">+{traits.length - 3}</span>
            )}
          </div>
        )}
      </div>

      {/* Episode info */}
      <div className="shrink-0 text-right text-sm text-ink-muted">
        {(entry.firstEpisode !== null || entry.lastEpisode !== null) && (
          <div className="font-mono">
            {formatEpisodeRange(entry.firstEpisode, entry.lastEpisode)}
          </div>
        )}
      </div>
    </Link>
  );
}

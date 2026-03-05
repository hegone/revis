"use client";

import Link from "next/link";
import type { CodexEntry } from "@/core/types/codex";
import { GradeBadge } from "@/features/codex/ui/components/grade-badge";
import { CodexStatusBadge } from "@/features/codex/ui/components/codex-status-badge";
import { CategoryIcon } from "@/features/codex/ui/components/category-icon";
import { isInEpRange, formatEpisodeRange } from "@/features/codex/ui/codex-utils";
import { cn } from "@/core/utils/cn";

interface CharacterCardProps {
  entry: CodexEntry;
  workId: string;
  linkCount: number;
  epRange: { from: number | null; to: number | null };
  membershipSummary?: string;
  skillSummaries?: string[];
}

const GRADE_GRADIENT_COLORS: Record<string, string> = {
  F: "from-ink-muted/5 to-transparent",
  E: "from-info/5 to-transparent",
  D: "from-success/8 to-transparent",
  C: "from-info/8 to-transparent",
  B: "from-purple/8 to-transparent",
  A: "from-warning/10 to-transparent",
  S: "from-coral/10 to-transparent",
  SS: "from-coral/15 to-transparent",
  SSS: "from-coral/20 to-transparent",
};

function getGradientColor(grade: string | undefined): string {
  if (!grade) return "from-border/30 to-transparent";
  return GRADE_GRADIENT_COLORS[grade] ?? "from-border/30 to-transparent";
}

export function CharacterCard({
  entry,
  workId,
  linkCount,
  epRange,
  membershipSummary,
  skillSummaries,
}: CharacterCardProps) {
  const attrs = entry.attributes;
  const grade = typeof attrs.grade === "string" ? attrs.grade : undefined;
  const role = typeof attrs.role === "string" ? attrs.role : undefined;
  const appearance = Array.isArray(attrs.appearance)
    ? attrs.appearance.filter((v) => typeof v === "string").join(", ")
    : typeof attrs.appearance === "string"
      ? attrs.appearance
      : undefined;
  const age = typeof attrs.age === "string" ? attrs.age : undefined;
  const traits = Array.isArray(attrs.traits)
    ? attrs.traits.filter((v) => typeof v === "string")
    : undefined;
  const inRange = isInEpRange(entry, epRange);
  const hasActiveRange = epRange.from !== null || epRange.to !== null;
  const dimmed = hasActiveRange && !inRange;

  // Pick top 2 inline attributes
  const inlineAttrs: { label: string; value: string }[] = [];
  if (membershipSummary) inlineAttrs.push({ label: "소속", value: membershipSummary });
  if (skillSummaries && skillSummaries.length > 0) {
    const visible = skillSummaries.slice(0, 2);
    const suffix = skillSummaries.length > 2 ? ` +${skillSummaries.length - 2}` : "";
    inlineAttrs.push({ label: "스킬", value: `${visible.join(", ")}${suffix}` });
  }
  if (age) inlineAttrs.push({ label: "나이", value: age });
  const hasEpisodeRange = entry.firstEpisode !== null || entry.lastEpisode !== null;

  return (
    <Link
      href={`/codex/${workId}/${entry.id}`}
      aria-label={`${entry.name} 상세 보기`}
      className={cn(
        "group relative flex h-full cursor-pointer flex-col overflow-hidden rounded-xl bg-surface text-left shadow-sm transition-all duration-200 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/50 focus-visible:ring-offset-2",
        "border border-border",
        dimmed ? "opacity-40" : "hover:-translate-y-1 hover:shadow-lg",
      )}
    >
      {/* Gradient header strip */}
      <div className={cn("relative h-14 bg-gradient-to-b", getGradientColor(grade))}>
        {/* Grade badge in top-right */}
        {grade && (
          <div className="absolute right-3 top-2.5">
            <GradeBadge grade={grade} size="md" />
          </div>
        )}

        {/* Avatar at bottom edge, overlapping into body */}
        <div className="absolute -bottom-5 left-5">
          <div className="flex h-10 w-10 items-center justify-center rounded-full border-[3px] border-surface bg-surface shadow-md">
            <CategoryIcon category="character" size={20} showBackground />
          </div>
        </div>
      </div>

      {/* Card body */}
      <div className="flex-1 px-5 pb-5 pt-7">
        {/* Name + role + status */}
        <div className="mb-1.5 flex items-center gap-2">
          <span className="truncate text-base font-bold text-ink group-hover:text-coral transition-colors">
            {entry.name}
          </span>
          {role && (
            <span className="shrink-0 rounded-full bg-bg-alt px-2 py-0.5 text-xs text-ink-muted">{role}</span>
          )}
          {entry.status === "draft" && <CodexStatusBadge status="draft" />}
        </div>

        {/* Description */}
        {(appearance || entry.description) && (
          <p className="mb-3 line-clamp-2 text-sm leading-relaxed text-ink-light">
            {appearance ?? entry.description}
          </p>
        )}

        {/* Inline attributes grid */}
        {inlineAttrs.length > 0 && (
          <div className="mb-3 grid grid-cols-2 gap-x-4 gap-y-1.5">
            {inlineAttrs.map((attr) => (
              <div key={attr.label} className="flex items-center gap-1.5 text-sm">
                <span className="text-ink-muted">{attr.label}:</span>
                <span className="truncate font-semibold text-ink">{attr.value}</span>
              </div>
            ))}
          </div>
        )}

        {/* Speech sample as chat bubble */}
        {entry.speechSamples.length > 0 && (
          <div className="mb-3">
            <div className="rounded-2xl bg-coral-light/50 px-4 py-2.5 text-sm italic leading-relaxed text-ink-light">
              &ldquo;{entry.speechSamples[0]}&rdquo;
            </div>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="flex flex-wrap items-center gap-2.5 border-t border-border-light px-5 py-3 text-sm text-ink-muted">
        {hasEpisodeRange && (
          <span className="font-mono text-sm font-medium text-ink-light">
            {formatEpisodeRange(entry.firstEpisode, entry.lastEpisode)}
          </span>
        )}
        {traits && traits.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {traits.slice(0, 3).map((trait) => (
              <span key={trait} className="rounded-full bg-coral-light px-2.5 py-0.5 text-xs font-medium text-coral">
                {trait}
              </span>
            ))}
            {traits.length > 3 && <span className="text-xs">+{traits.length - 3}</span>}
          </div>
        )}
        {linkCount > 0 && (
          <span className="ml-auto text-xs">관계 {linkCount}</span>
        )}
      </div>
    </Link>
  );
}

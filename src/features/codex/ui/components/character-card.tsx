"use client";

import type { CodexEntry, CharacterRelation, CodexChangelog } from "@/core/types/codex";
import { GradeBadge } from "@/features/codex/ui/components/grade-badge";
import { CodexStatusBadge } from "@/features/codex/ui/components/codex-status-badge";
import { cn } from "@/core/utils/cn";

interface CharacterAttributes {
  appearance?: string;
  age?: string;
  personality?: string;
  affiliation?: string;
  grade?: string;
  skills?: string[];
}

interface CharacterCardProps {
  entry: CodexEntry;
  isProtagonist: boolean;
  relations: CharacterRelation[];
  recentChanges: CodexChangelog[];
  epRange: { from: number | null; to: number | null };
  onClick: () => void;
}

const GRADE_TOP_BAR_COLORS: Record<string, string> = {
  F: "bg-ink-muted/30",
  E: "bg-info/40",
  D: "bg-info/50",
  C: "bg-success/50",
  B: "bg-warning/50",
  A: "bg-purple/50",
  S: "bg-coral/60",
  SS: "bg-coral/70",
  SSS: "bg-coral/80",
};

function getTopBarColor(grade: string | undefined): string {
  if (!grade) return "bg-border";
  return GRADE_TOP_BAR_COLORS[grade] ?? "bg-border";
}

function isInEpRange(
  entry: CodexEntry,
  epRange: { from: number | null; to: number | null },
): boolean {
  if (epRange.from === null && epRange.to === null) return true;
  const entryFirst = entry.firstEpisode ?? 1;
  const entryLast = entry.lastEpisode ?? Infinity;
  const rangeFrom = epRange.from ?? 1;
  const rangeTo = epRange.to ?? Infinity;
  return entryFirst <= rangeTo && entryLast >= rangeFrom;
}

export function CharacterCard({
  entry,
  isProtagonist,
  relations,
  recentChanges,
  epRange,
  onClick,
}: CharacterCardProps) {
  const attrs = entry.attributes as CharacterAttributes;
  const grade = attrs.grade;
  const inRange = isInEpRange(entry, epRange);
  const hasActiveRange = epRange.from !== null || epRange.to !== null;
  const dimmed = hasActiveRange && !inRange;

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "group relative cursor-pointer overflow-hidden rounded-xl border bg-surface text-left transition-all",
        entry.status === "draft"
          ? "border-dashed border-warning/50"
          : "border-border",
        dimmed ? "opacity-40" : "hover:-translate-y-0.5 hover:shadow-md",
        isProtagonist && "col-span-1 sm:col-span-2",
      )}
    >
      {/* Top color bar */}
      <div className={cn("h-1", getTopBarColor(grade))} />

      <div className={cn("p-4", isProtagonist && "sm:flex sm:gap-6")}>
        {/* Main content */}
        <div className={cn("flex-1", isProtagonist && "sm:min-w-0")}>
          {/* Header: name + grade + role + status */}
          <div className="mb-2 flex items-center gap-2">
            <span className="truncate text-sm font-bold text-ink group-hover:text-coral transition-colors">
              {entry.name}
            </span>
            <GradeBadge grade={grade} />
            {attrs.affiliation && (
              <span className="truncate text-xs text-ink-muted">{attrs.affiliation}</span>
            )}
            {entry.status === "draft" && <CodexStatusBadge status="draft" />}
          </div>

          {/* Appearance */}
          {attrs.appearance && (
            <p className="mb-1.5 line-clamp-1 text-xs text-ink-light">{attrs.appearance}</p>
          )}

          {/* Skills + Episode range + Mention count */}
          <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-muted">
            {attrs.skills && attrs.skills.length > 0 && (
              <span>{attrs.skills.join(" · ")}</span>
            )}
            {(entry.firstEpisode || entry.lastEpisode) && (
              <span>
                {entry.firstEpisode ?? "?"}–{entry.lastEpisode ?? "?"}화
              </span>
            )}
          </div>

          {/* Speech sample */}
          {entry.speechSamples.length > 0 && (
            <div className={cn("space-y-1", isProtagonist ? "max-w-md" : "")}>
              {entry.speechSamples.slice(0, isProtagonist ? 2 : 1).map((sample, i) => (
                <div
                  key={i}
                  className={cn(
                    "rounded-lg px-3 py-1.5 text-xs italic text-ink-light",
                    isProtagonist
                      ? "bg-coral-light border border-coral/10"
                      : "bg-bg-alt",
                  )}
                >
                  &ldquo;{sample}&rdquo;
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Protagonist: right column with relations + recent changes */}
        {isProtagonist && (
          <div className="mt-3 sm:mt-0 sm:w-56 sm:shrink-0 sm:border-l sm:border-border-light sm:pl-4">
            {/* Relations */}
            {relations.length > 0 && (
              <div className="mb-3">
                <p className="mb-1.5 text-xs font-medium text-ink-muted">관계</p>
                <div className="space-y-1">
                  {relations.slice(0, 4).map((rel) => (
                    <div key={rel.id} className="flex items-center gap-1.5 text-xs text-ink-light">
                      <span className="h-1 w-1 rounded-full bg-coral/40" />
                      <span className="truncate">{rel.relationType}</span>
                    </div>
                  ))}
                  {relations.length > 4 && (
                    <p className="text-xs text-ink-muted">+{relations.length - 4}개</p>
                  )}
                </div>
              </div>
            )}

            {/* Recent changes */}
            {recentChanges.length > 0 && (
              <div>
                <p className="mb-1.5 text-xs font-medium text-ink-muted">최근 변경</p>
                <div className="space-y-1">
                  {recentChanges.slice(0, 3).map((change) => (
                    <div key={change.id} className="text-xs text-ink-muted">
                      <span className="font-medium text-ink-light">
                        {change.fieldName ?? change.changeType}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </button>
  );
}

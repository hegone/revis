"use client";

import Link from "next/link";
import type { CodexEntry, CharacterRelation, CodexChangelog } from "@/core/types/codex";
import { GradeBadge } from "@/features/codex/ui/components/grade-badge";
import { CodexStatusBadge } from "@/features/codex/ui/components/codex-status-badge";
import { isInEpRange } from "@/features/codex/ui/codex-utils";
import { cn } from "@/core/utils/cn";

interface CharacterCardProps {
  entry: CodexEntry;
  workId: string;
  isProtagonist: boolean;
  relations: CharacterRelation[];
  recentChanges: CodexChangelog[];
  characterNames: Map<string, string>;
  epRange: { from: number | null; to: number | null };
}

const GRADE_TOP_BAR_COLORS: Record<string, string> = {
  F: "bg-ink-muted/30",
  E: "bg-info/40",
  D: "bg-success/50",
  C: "bg-info/50",
  B: "bg-purple/50",
  A: "bg-warning/50",
  S: "bg-coral/60",
  SS: "bg-coral/70",
  SSS: "bg-coral/80",
};

function getTopBarColor(grade: string | undefined): string {
  if (!grade) return "bg-border";
  return GRADE_TOP_BAR_COLORS[grade] ?? "bg-border";
}

export function CharacterCard({
  entry,
  workId,
  isProtagonist,
  relations,
  recentChanges,
  characterNames,
  epRange,
}: CharacterCardProps) {
  const attrs = entry.attributes;
  const grade = typeof attrs.grade === "string" ? attrs.grade : undefined;
  const role = typeof attrs.role === "string" ? attrs.role : undefined;
  const appearance = typeof attrs.appearance === "string" ? attrs.appearance : undefined;
  const affiliation = typeof attrs.affiliation === "string" ? attrs.affiliation : undefined;
  const skills = Array.isArray(attrs.skills) ? (attrs.skills as string[]) : undefined;
  const mentionCount = recentChanges.length;
  const inRange = isInEpRange(entry, epRange);
  const hasActiveRange = epRange.from !== null || epRange.to !== null;
  const dimmed = hasActiveRange && !inRange;

  return (
    <Link
      href={`/codex/${workId}/${entry.id}`}
      className={cn(
        "group relative block cursor-pointer overflow-hidden rounded-xl border bg-surface text-left transition-all",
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
            {role && (
              <span className="truncate text-xs text-ink-muted">{role}</span>
            )}
            {affiliation && (
              <span className="truncate text-xs text-ink-muted">{affiliation}</span>
            )}
            {entry.status === "draft" && <CodexStatusBadge status="draft" />}
          </div>

          {/* Appearance */}
          {appearance && (
            <p className="mb-1.5 line-clamp-1 text-xs text-ink-light">{appearance}</p>
          )}

          {/* Skills + Episode range + Mention count */}
          <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-muted">
            {skills && skills.length > 0 && (
              <span>{skills.join(" · ")}</span>
            )}
            {(entry.firstEpisode || entry.lastEpisode) && (
              <span>
                {entry.firstEpisode ?? "?"}–{entry.lastEpisode ?? "?"}화
              </span>
            )}
            {mentionCount > 0 && (
              <span className="font-mono">{mentionCount}회</span>
            )}
          </div>

          {/* Speech sample */}
          {entry.speechSamples.length > 0 && (
            <div className={cn("space-y-1", isProtagonist ? "max-w-md" : "")}>
              {entry.speechSamples.slice(0, isProtagonist ? 2 : 1).map((sample, i) => (
                <div
                  key={i}
                  className={cn(
                    "px-3 py-1.5 text-xs italic text-ink-light",
                    isProtagonist
                      ? "rounded-[2px_10px_10px_10px] bg-coral-light border border-coral/10"
                      : "border-l-2 border-coral/30 bg-bg-alt rounded-r-lg",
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
                  {relations.slice(0, 4).map((rel) => {
                    const otherId = rel.characterAId === entry.id ? rel.characterBId : rel.characterAId;
                    const otherName = characterNames.get(otherId) ?? "알 수 없음";
                    return (
                      <div key={rel.id} className="flex items-center gap-1.5 text-xs text-ink-light">
                        <span className="h-1 w-1 rounded-full bg-coral/40" />
                        <span className="truncate font-medium text-ink">{otherName}</span>
                        <span className="truncate text-ink-muted">{rel.relationType}</span>
                      </div>
                    );
                  })}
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
                      {change.oldValue != null && change.newValue != null && (
                        <span className="ml-1">
                          <span className="line-through opacity-50">{String(change.oldValue).slice(0, 20)}</span>
                          <span className="mx-0.5">→</span>
                          <span>{String(change.newValue).slice(0, 20)}</span>
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </Link>
  );
}

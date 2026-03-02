"use client";

import Link from "next/link";
import type { CodexEntry } from "@/core/types/codex";
import { GradeBadge } from "@/features/codex/ui/components/grade-badge";
import { CodexStatusBadge } from "@/features/codex/ui/components/codex-status-badge";
import { isInEpRange } from "@/features/codex/ui/codex-utils";
import { cn } from "@/core/utils/cn";

interface CharacterListRowProps {
  entry: CodexEntry;
  workId: string;
  epRange: { from: number | null; to: number | null };
}

export function CharacterListRow({ entry, workId, epRange }: CharacterListRowProps) {
  const attrs = entry.attributes;
  const grade = typeof attrs.grade === "string" ? attrs.grade : undefined;
  const role = typeof attrs.role === "string" ? attrs.role : undefined;
  const affiliation = typeof attrs.affiliation === "string" ? attrs.affiliation : undefined;
  const inRange = isInEpRange(entry, epRange);
  const hasActiveRange = epRange.from !== null || epRange.to !== null;
  const dimmed = hasActiveRange && !inRange;

  return (
    <Link
      href={`/codex/${workId}/${entry.id}`}
      className={cn(
        "group flex w-full items-center gap-3 border-b border-border px-4 py-3 text-left transition-all last:border-b-0",
        entry.status === "draft" && "border-dashed border-warning/50",
        dimmed ? "opacity-40" : "hover:bg-bg-alt",
      )}
    >
      <span className="truncate text-sm font-medium text-ink group-hover:text-coral transition-colors">
        {entry.name}
      </span>
      <GradeBadge grade={grade} />
      {role && (
        <span className="hidden truncate text-xs text-ink-muted sm:inline">{role}</span>
      )}
      {affiliation && (
        <span className="hidden truncate text-xs text-ink-muted sm:inline">{affiliation}</span>
      )}
      <span className="ml-auto shrink-0 text-right text-xs text-ink-muted">
        {(entry.firstEpisode || entry.lastEpisode) &&
          `${entry.firstEpisode ?? "?"}–${entry.lastEpisode ?? "?"}화`}
      </span>
      {entry.status === "draft" && <CodexStatusBadge status="draft" />}
    </Link>
  );
}

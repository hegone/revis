"use client";

import type { CodexEntry, CodexEntryLink, CodexChangelog } from "@/core/types/codex";
import { CategoryIcon, getCategoryLabel } from "@/features/codex/ui/components/category-icon";
import { GradeBadge } from "@/features/codex/ui/components/grade-badge";
import { CodexStatusBadge } from "@/features/codex/ui/components/codex-status-badge";
import { DetailSection } from "@/features/codex/ui/components/detail-section";
import { EntryLinksSection } from "@/features/codex/ui/components/entry-links-section";

interface WorldDetailViewProps {
  entry: CodexEntry;
  entryLinks: CodexEntryLink[];
  allEntries: CodexEntry[];
  workId: string;
  changelog: CodexChangelog[];
  onLinksChange: (links: CodexEntryLink[]) => void;
  onEntryClick: (entryId: string) => void;
}

export function WorldDetailView({
  entry,
  entryLinks,
  allEntries,
  workId,
  changelog,
  onLinksChange,
  onEntryClick,
}: WorldDetailViewProps) {
  const attrs = entry.attributes as Record<string, unknown>;
  const grade = attrs.grade as string | undefined;

  // Collect displayable attribute fields (exclude grade, which is shown in header)
  const displayFields = Object.entries(attrs).filter(
    ([key, value]) => key !== "grade" && typeof value === "string" && value.trim() !== "",
  );

  return (
    <div>
      {/* Header */}
      <div className="mb-5">
        <div className="mb-2 flex items-center gap-2">
          <CategoryIcon category={entry.category} size={20} showBackground />
          <h2 className="text-lg font-bold text-ink">{entry.name}</h2>
          <GradeBadge grade={grade} />
          {entry.status === "draft" && <CodexStatusBadge status="draft" />}
        </div>
        <div className="flex flex-wrap gap-2 text-xs text-ink-muted">
          <span>{getCategoryLabel(entry.category)}</span>
          {(entry.firstEpisode || entry.lastEpisode) && (
            <span>
              · {entry.firstEpisode ?? "?"}–{entry.lastEpisode ?? "?"}화
            </span>
          )}
        </div>
      </div>

      {/* Description */}
      {entry.description && (
        <DetailSection title="설명">
          <p className="text-sm leading-relaxed text-ink-light">{entry.description}</p>
        </DetailSection>
      )}

      {/* Category-specific attributes */}
      {displayFields.length > 0 && (
        <DetailSection title="속성">
          <div className="space-y-2">
            {displayFields.map(([key, value]) => (
              <div key={key} className="flex gap-2">
                <span className="shrink-0 text-xs font-medium text-ink-muted">
                  {key}
                </span>
                <span className="text-sm text-ink-light">{value as string}</span>
              </div>
            ))}
          </div>
        </DetailSection>
      )}

      {/* Entry Links */}
      <EntryLinksSection
        entry={entry}
        links={entryLinks}
        allEntries={allEntries}
        workId={workId}
        onLinksChange={onLinksChange}
        onEntryClick={onEntryClick}
      />

      {/* Changelog */}
      {changelog.length > 0 && (
        <DetailSection title="변경 이력">
          <div className="space-y-2">
            {changelog.map((change) => (
              <div
                key={change.id}
                className="flex items-center gap-2 rounded-lg bg-bg-alt px-3 py-2 text-xs"
              >
                <span className="rounded bg-surface px-1.5 py-0.5 font-mono text-ink-muted">
                  {change.changeType}
                </span>
                {change.fieldName && (
                  <span className="font-medium text-ink-light">{change.fieldName}</span>
                )}
                {!change.confirmedByAuthor && (
                  <span className="rounded bg-info/10 px-1.5 py-0.5 text-info">AI</span>
                )}
                <span className="ml-auto text-ink-muted">
                  {new Date(change.createdAt).toLocaleDateString("ko-KR")}
                </span>
              </div>
            ))}
          </div>
        </DetailSection>
      )}
    </div>
  );
}

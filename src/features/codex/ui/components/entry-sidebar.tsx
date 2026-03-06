"use client";

import { useMemo } from "react";
import type { CodexEntry, CodexEntryLinkWithDetails, RelationPreset } from "@/core/types/codex";
import { CategoryIcon } from "@/features/codex/ui/components/category-icon";
import { cn } from "@/core/utils/cn";

interface EntrySidebarProps {
  entry: CodexEntry;
  links: CodexEntryLinkWithDetails[];
  presets: RelationPreset[];
  allEntries?: CodexEntry[];
  onEntryClick: (entryId: string) => void;
}

function formatRelativeTime(dateString: string): string {
  const now = new Date();
  const date = new Date(dateString);
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return "오늘";
  if (diffDays === 1) return "어제";
  if (diffDays < 7) return `${diffDays}일 전`;
  if (diffDays < 30) return `${Math.floor(diffDays / 7)}주 전`;
  if (diffDays < 365) return `${Math.floor(diffDays / 30)}개월 전`;
  return `${Math.floor(diffDays / 365)}년 전`;
}

export function EntrySidebar({
  entry,
  links,
  presets,
  onEntryClick,
}: EntrySidebarProps) {
  const presetByKey = useMemo(
    () => new Map(presets.map((p) => [p.key, p] as const)),
    [presets],
  );

  // Build linked entries with direction-aware labels
  const linkedEntries = useMemo(() => {
    return links.map((link) => {
      const isOutgoing = link.fromEntryId === entry.id;
      const targetId = isOutgoing ? link.toEntryId : link.fromEntryId;
      const preset = presetByKey.get(link.presetKey);
      const label = isOutgoing ? preset?.label ?? link.presetKey : preset?.reverseLabel ?? link.presetKey;
      const targetEntry = isOutgoing ? link.toEntry : link.fromEntry;
      return {
        linkId: link.id,
        label,
        targetId,
        targetEntry,
      };
    });
  }, [links, entry.id, presetByKey]);

  return (
    <aside className="hidden w-64 shrink-0 overflow-y-auto border-l border-border bg-surface lg:block">
      {/* Timestamps */}
      <div className="border-b border-border px-5 py-4 space-y-2.5">
        <h3 className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">정보</h3>
        <div className="flex items-center justify-between">
          <span className="text-xs text-ink-muted">생성</span>
          <span className="text-xs text-ink-light">{formatRelativeTime(entry.createdAt)}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-xs text-ink-muted">수정</span>
          <span className="text-xs text-ink-light">{formatRelativeTime(entry.updatedAt)}</span>
        </div>
      </div>

      {/* Related Entries — navigation hub */}
      <div className="px-5 py-4 space-y-2.5">
        <h3 className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
          연결된 항목
          {linkedEntries.length > 0 && (
            <span className="ml-1 font-normal">({linkedEntries.length})</span>
          )}
        </h3>

        {linkedEntries.length > 0 ? (
          <div className="space-y-0.5">
            {linkedEntries.map(({ linkId, label, targetId, targetEntry }) => (
              <button
                key={linkId}
                type="button"
                onClick={() => onEntryClick(targetId)}
                className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm transition-colors hover:bg-bg-alt focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/50"
              >
                <CategoryIcon category={targetEntry.category} size={14} />
                <span className="truncate font-medium text-ink">
                  {targetEntry.name}
                </span>
                <span className={cn(
                  "ml-auto shrink-0 rounded-full px-1.5 py-0.5 text-[10px]",
                  "bg-bg-alt text-ink-muted",
                )}>
                  {label}
                </span>
              </button>
            ))}
          </div>
        ) : (
          <p className="text-xs text-ink-muted">연결된 항목이 없습니다</p>
        )}
      </div>
    </aside>
  );
}

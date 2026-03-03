"use client";

import type { CodexEntry } from "@/core/types/codex";
import { CategoryIcon, getCategoryHexColor } from "./category-icon";
import { GradeBadge } from "./grade-badge";
import { CATEGORY_FIELDS } from "../codex-constants";

interface CodexSearchResultCardProps {
  entry: CodexEntry;
  linkCount: number;
  membershipSummary?: string;
  relationContext?: string;
  onClick: (entryId: string) => void;
}

export function CodexSearchResultCard({
  entry,
  linkCount,
  membershipSummary,
  relationContext,
  onClick,
}: CodexSearchResultCardProps) {
  const grade = (entry.attributes.grade as string) ?? undefined;
  const fields = CATEGORY_FIELDS[entry.category];
  const firstField = fields[0];
  const previewValue = firstField
    ? getFieldPreview(entry.attributes, firstField.key)
    : null;

  // relationContext explains WHY this entry appeared (via link expansion / relation match)
  // membershipSummary shows belongs_to info, previewValue shows first attribute
  const subtitle = relationContext ?? membershipSummary ?? previewValue;

  return (
    <button
      type="button"
      onClick={() => onClick(entry.id)}
      className="flex w-full cursor-pointer items-start gap-2.5 rounded-lg border bg-surface p-2.5 text-left transition-colors duration-100 hover:bg-bg-alt focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/50"
      style={{
        borderColor: "var(--border-light)",
        borderLeftWidth: 3,
        borderLeftColor: getCategoryHexColor(entry.category),
      }}
    >
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span
            className="inline-block h-1.5 w-1.5 shrink-0 rounded-full"
            style={{ backgroundColor: getCategoryHexColor(entry.category) }}
          />
          <span className="truncate text-sm font-semibold text-ink">
            {entry.name}
          </span>
          <GradeBadge grade={grade} size="sm" />
        </div>

        {subtitle && (
          <p className={`mt-0.5 truncate text-xs ${relationContext ? "text-coral/80" : "text-ink-muted"}`}>
            {relationContext && "↳ "}
            {subtitle}
          </p>
        )}
      </div>

      <div className="flex shrink-0 flex-col items-end gap-0.5 pt-0.5">
        <CategoryIcon category={entry.category} size={14} />
        {linkCount > 0 && (
          <span className="text-[10px] text-ink-muted">
            관계 {linkCount}
          </span>
        )}
      </div>
    </button>
  );
}

function getFieldPreview(attributes: Record<string, unknown>, fieldKey: string): string | null {
  const value = attributes[fieldKey];
  if (!value) return null;

  if (Array.isArray(value)) {
    return value.length > 0 ? value.join(", ") : null;
  }

  if (typeof value === "string" && value.trim().length > 0) {
    return value;
  }

  return null;
}

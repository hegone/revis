"use client";

import { ArrowLeft } from "lucide-react";
import type { CodexCategory, CodexEntry, CodexEntryLink } from "@/core/types/codex";
import { CategoryIcon } from "./category-icon";
import { GradeBadge } from "./grade-badge";
import { CollapsibleSection } from "./collapsible-section";
import { CATEGORY_FIELDS } from "../codex-constants";
import { getRelationPreset } from "../../relations/relation-presets";

type EntryStub = { name: string; category: CodexCategory };

interface CodexEntrySlidePanelProps {
  entry: CodexEntry | null;
  links: CodexEntryLink[] | null;
  entriesMap: Map<string, EntryStub>;
  isLoading: boolean;
  onClose: () => void;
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

export function CodexEntrySlidePanel({
  entry,
  links,
  entriesMap,
  isLoading,
  onClose,
  onEntryClick,
}: CodexEntrySlidePanelProps) {
  if (isLoading || !entry) {
    return (
      <PanelShell>
        <div className="flex flex-1 items-center justify-center">
          <div
            className="h-6 w-6 animate-spin rounded-full border-2 border-t-transparent"
            style={{ borderColor: "var(--border-light)", borderTopColor: "var(--coral)" }}
          />
        </div>
      </PanelShell>
    );
  }

  const grade = (entry.attributes.grade as string) ?? undefined;
  const fields = CATEGORY_FIELDS[entry.category];
  const quickFields = fields.slice(0, 3);
  const remainingFields = fields.slice(3);

  return (
    <PanelShell>
      {/* Drag handle (visual only) */}
      <div className="flex shrink-0 justify-center py-2">
        <div
          className="h-[3px] w-8 rounded-full"
          style={{ background: "var(--border)" }}
        />
      </div>

      {/* Sticky header */}
      <div
        className="sticky top-0 z-10 flex shrink-0 items-center gap-2 border-b px-3 pb-2.5"
        style={{ background: "var(--surface)", borderColor: "var(--border-light)" }}
      >
        <button
          type="button"
          onClick={onClose}
          className="flex shrink-0 items-center justify-center rounded-md p-1 transition-colors hover:bg-bg-alt focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/50"
          aria-label="패널 닫기"
        >
          <ArrowLeft size={16} className="text-ink-muted" />
        </button>
        <CategoryIcon category={entry.category} size={16} showBackground />
        <span className="min-w-0 truncate text-sm font-semibold text-ink">
          {entry.name}
        </span>
        <GradeBadge grade={grade} size="sm" />
      </div>

      {/* Scrollable body */}
      <div className="flex-1 overflow-y-auto px-3 pb-3">
        {/* Quick status fields */}
        <SectionLabel>현재 상태</SectionLabel>
        <div className="space-y-1.5">
          {quickFields.map((field) => {
            const fieldValue = formatFieldValue(entry.attributes[field.key]);
            return (
              <div key={field.key} className="flex items-baseline justify-between gap-2">
                <span className="shrink-0 text-xs text-ink-muted">{field.label}</span>
                <span className="truncate text-right text-xs text-ink-light">
                  {fieldValue || "—"}
                </span>
              </div>
            );
          })}
        </div>

        {/* Speech samples */}
        {entry.speechSamples.length > 0 && (
          <>
            <SectionLabel>말투</SectionLabel>
            <div className="space-y-1.5">
              {entry.speechSamples.map((sample, idx) => (
                <p
                  key={idx}
                  className="rounded-md border-l-2 py-1 pl-2.5 text-xs italic leading-relaxed text-ink-light"
                  style={{ borderColor: "var(--coral)" }}
                >
                  &ldquo;{sample}&rdquo;
                </p>
              ))}
            </div>
          </>
        )}

        {/* Relations */}
        <SectionLabel>관계</SectionLabel>
        <RelationsSection
          entry={entry}
          links={links}
          entriesMap={entriesMap}
          onEntryClick={onEntryClick}
        />

        {/* Remaining profile fields (collapsible) */}
        {remainingFields.length > 0 && (
          <div className="mt-3">
            <CollapsibleSection
              title="고정 프로필"
              sectionKey="slide-panel-profile"
              storagePrefix={entry.id}
              defaultOpen={false}
            >
              <div className="space-y-1.5">
                {remainingFields.map((field) => {
                  const fieldValue = formatFieldValue(entry.attributes[field.key]);
                  return (
                    <div key={field.key} className="flex items-baseline justify-between gap-2">
                      <span className="shrink-0 text-xs text-ink-muted">{field.label}</span>
                      <span className="truncate text-right text-xs text-ink-light">
                        {fieldValue || "—"}
                      </span>
                    </div>
                  );
                })}
              </div>
            </CollapsibleSection>
          </div>
        )}

        {/* Footer meta */}
        <div
          className="mt-3 flex items-center justify-between border-t pt-2.5"
          style={{ borderColor: "var(--border-light)" }}
        >
          {(entry.firstEpisode !== null || entry.lastEpisode !== null) && (
            <span className="font-mono text-[11px] text-ink-muted">
              {entry.firstEpisode ?? "?"}–{entry.lastEpisode ?? "?"}화
            </span>
          )}
          <span className="ml-auto text-[11px] text-ink-muted">
            수정 {formatRelativeTime(entry.updatedAt)}
          </span>
        </div>
      </div>
    </PanelShell>
  );
}

function PanelShell({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="animate-slide-up-panel absolute inset-x-0 bottom-0 flex flex-col rounded-t-xl border-t shadow-lg"
      style={{
        height: "55%",
        background: "var(--surface)",
        borderColor: "var(--border-light)",
      }}
    >
      {children}
    </div>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <h4 className="mb-1.5 mt-3 font-mono text-[11px] font-medium uppercase tracking-[2px] text-ink-muted">
      {children}
    </h4>
  );
}

function stringifyRelationProperty(key: string, value: unknown): string | null {
  if (value === undefined || value === null || value === "") return null;
  const normalizedValue = String(value).trim();
  if (normalizedValue.length === 0) return null;

  switch (key) {
    case "role":
      return `직책: ${normalizedValue}`;
    case "proficiency":
      return `숙련도: ${normalizedValue}`;
    case "condition":
      return `상태: ${normalizedValue}`;
    default:
      return normalizedValue;
  }
}

function RelationsSection({
  entry,
  links,
  entriesMap,
  onEntryClick,
}: {
  entry: CodexEntry;
  links: CodexEntryLink[] | null;
  entriesMap: Map<string, EntryStub>;
  onEntryClick: (entryId: string) => void;
}) {
  if (links === null) {
    return (
      <p className="text-xs text-ink-muted">관계 불러오기 실패</p>
    );
  }

  if (links.length === 0) {
    return (
      <p className="text-xs text-ink-muted">연결된 항목이 없습니다</p>
    );
  }

  return (
    <div className="space-y-1">
      {links.map((link) => {
        const isOutgoing = link.fromEntryId === entry.id;
        const targetId = isOutgoing ? link.toEntryId : link.fromEntryId;
        const targetStub = entriesMap.get(targetId);

        let label: string;
        try {
          const preset = getRelationPreset(link.presetKey);
          label = isOutgoing ? preset.label : preset.reverseLabel;
        } catch {
          label = link.presetKey;
        }

        const propertyParts = Object.entries(link.properties)
          .map(([key, value]) => stringifyRelationProperty(key, value))
          .filter((part): part is string => Boolean(part));

        return (
          <button
            key={link.id}
            type="button"
            onClick={() => onEntryClick(targetId)}
            className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left transition-colors hover:bg-bg-alt focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/50"
          >
            {targetStub && <CategoryIcon category={targetStub.category} size={14} />}
            <div className="min-w-0 flex-1">
              <span className="truncate text-xs font-medium text-ink">
                {targetStub?.name ?? "알 수 없는 항목"}
              </span>
              {propertyParts.length > 0 && (
                <p className="truncate text-[10px] text-ink-muted">
                  {propertyParts.join(", ")}
                </p>
              )}
            </div>
            <span className="shrink-0 rounded-full bg-bg-alt px-1.5 py-0.5 text-[10px] text-ink-muted">
              {label}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function formatFieldValue(value: unknown): string | null {
  if (!value) return null;

  if (Array.isArray(value)) {
    return value.length > 0 ? value.join(", ") : null;
  }

  if (typeof value === "string" && value.trim().length > 0) {
    return value;
  }

  return null;
}

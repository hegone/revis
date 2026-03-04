"use client";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { Trash2, X, Plus, Check, Quote } from "lucide-react";
import type {
  CodexCategory,
  CodexEntry,
  CodexChangelog,
  CodexEntryLink,
  CodexEntryLinkWithDetails,
  CodexSuggestion,
  RelationPreset,
} from "@/core/types/codex";
import { cn } from "@/core/utils/cn";
import { useCodexAutoSave } from "@/features/codex/ui/hooks/use-codex-auto-save";
import { EditableText, EditableTextarea } from "./editable-field";
import { CollapsibleSection } from "./collapsible-section";
import { PillInput } from "./pill-input";
import { EntryHero } from "./entry-hero";
import { EntrySidebar } from "./entry-sidebar";
import { EntryLinksSection } from "./entry-links-section";
import { LinkSuggestionsSection } from "./link-suggestions-section";
import {
  CATEGORY_FIELDS,
} from "@/features/codex/ui/codex-constants";
import {
  updateCodexEntryFieldAction,
  deleteCodexEntryAction,
} from "@/features/codex/actions";

const LazyQuickCreateModal = dynamic(
  () => import("./quick-create-modal").then((m) => ({ default: m.QuickCreateModal })),
  { ssr: false },
);

// ─── Types ──────────────────────────────────────────────────────────

interface CodexEntryPageContentProps {
  entry: CodexEntry;
  changelog: CodexChangelog[];
  entryLinks: CodexEntryLinkWithDetails[];
  allEntries: CodexEntry[];
  workId: string;
  presets: RelationPreset[];
  pendingSuggestions?: CodexSuggestion[];
}

type EntryFieldUpdate = {
  name?: string;
  description?: string | null;
  attributes?: Record<string, unknown>;
  speechSamples?: string[];
  firstEpisode?: number | null;
  lastEpisode?: number | null;
  status?: "confirmed" | "draft";
};

// ─── Changelog Timeline ─────────────────────────────────────────────

function ChangelogTimeline({ changelog }: { changelog: CodexChangelog[] }) {
  if (changelog.length === 0) {
    return (
      <p className="text-xs text-ink-muted">변경 이력이 없습니다.</p>
    );
  }

  const changeTypeLabel: Record<string, string> = {
    created: "생성",
    updated: "수정",
    archived: "보관",
  };

  return (
    <div className="space-y-2">
      {changelog.map((log) => (
        <div
          key={log.id}
          className="flex items-start gap-2 border-l-2 border-border pl-3 text-xs"
        >
          <div className="flex-1">
            <span className="font-medium text-ink">
              {changeTypeLabel[log.changeType] ?? log.changeType}
            </span>
            {log.fieldName && (
              <span className="ml-1 text-ink-muted">
                — {log.fieldName}
              </span>
            )}
            <div className="mt-0.5 text-ink-muted">
              {new Date(log.createdAt).toLocaleDateString("ko-KR", {
                year: "numeric",
                month: "short",
                day: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </div>
          </div>
          {log.confirmedByAuthor && (
            <Check size={12} className="mt-0.5 shrink-0 text-success" />
          )}
        </div>
      ))}
    </div>
  );
}

// ─── Attribute Card ─────────────────────────────────────────────────

function AttributeCard({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-border bg-surface p-5">
      <div className="mb-3 flex items-center gap-2">
        <span className="text-sm font-semibold text-ink">{label}</span>
      </div>
      {children}
    </div>
  );
}

// ─── Main Component ─────────────────────────────────────────────────

export function CodexEntryPageContent({
  entry: initialEntry,
  changelog,
  entryLinks: initialLinks,
  allEntries: initialAllEntries,
  workId,
  presets,
  pendingSuggestions = [],
}: CodexEntryPageContentProps) {
  const router = useRouter();

  // Local optimistic state
  const [localEntry, setLocalEntry] = useState<CodexEntry>(initialEntry);
  const [links, setLinks] = useState<CodexEntryLinkWithDetails[]>(initialLinks);
  const [allEntries, setAllEntries] = useState<CodexEntry[]>(initialAllEntries);
  const [suggestions, setSuggestions] = useState<CodexSuggestion[]>(pendingSuggestions);
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // Quick-create modal state
  const [quickCreateOpen, setQuickCreateOpen] = useState(false);
  const [quickCreateCategory, setQuickCreateCategory] = useState<CodexCategory | null>(null);
  const [quickCreateAllowedCategories, setQuickCreateAllowedCategories] = useState<CodexCategory[] | null>(null);
  const [preselectedToEntryId, setPreselectedToEntryId] = useState<string | null>(null);

  const handleQuickCreate = useCallback((options?: {
    initialCategory?: CodexCategory;
    allowedCategories?: CodexCategory[];
  }) => {
    setQuickCreateCategory(options?.initialCategory ?? null);
    setQuickCreateAllowedCategories(options?.allowedCategories ?? null);
    setQuickCreateOpen(true);
  }, []);

  // Auto-save hook
  const { saveState, queueSave } = useCodexAutoSave({
    saveFn: async (payload) => {
      const result = await updateCodexEntryFieldAction({
        workId,
        entryId: localEntry.id,
        fields: payload as EntryFieldUpdate,
      });
      return { success: result.success };
    },
  });

  // Field update helper — optimistic update + queue save
  const updateField = useCallback(
    (fields: Partial<CodexEntry>) => {
      setLocalEntry((prev) => ({ ...prev, ...fields }));
      queueSave(fields);
    },
    [queueSave],
  );

  const updateAttribute = useCallback(
    (key: string, attributeValue: unknown) => {
      const newAttributes = { ...localEntry.attributes, [key]: attributeValue };
      setLocalEntry((prev) => ({ ...prev, attributes: newAttributes }));
      queueSave({ attributes: newAttributes });
    },
    [localEntry.attributes, queueSave],
  );

  // ─── Delete Handler ─────────────────────────────────────────────

  const handleDelete = useCallback(async () => {
    setIsDeleting(true);
    const result = await deleteCodexEntryAction({
      workId,
      entryId: localEntry.id,
    });
    if (result.success) {
      router.push(`/codex/${workId}`);
    } else {
      setIsDeleting(false);
      setDeleteConfirm(false);
    }
  }, [workId, localEntry.id, router]);

  // ─── Speech Samples Handlers ────────────────────────────────────

  const updateSpeechSample = useCallback(
    (index: number, newValue: string) => {
      const newSamples = [...localEntry.speechSamples];
      newSamples[index] = newValue;
      updateField({ speechSamples: newSamples });
    },
    [localEntry.speechSamples, updateField],
  );

  const addSpeechSample = useCallback(() => {
    updateField({ speechSamples: [...localEntry.speechSamples, ""] });
  }, [localEntry.speechSamples, updateField]);

  const removeSpeechSample = useCallback(
    (index: number) => {
      const newSamples = localEntry.speechSamples.filter(
        (_, i) => i !== index,
      );
      updateField({ speechSamples: newSamples });
    },
    [localEntry.speechSamples, updateField],
  );

  // ─── Link Suggestion Handler ────────────────────────────────────

  const handleSuggestionResolved = useCallback(
    (
      suggestionId: string,
      _resolution: "approved" | "rejected" | "modified",
      newLink?: CodexEntryLink,
    ) => {
      setSuggestions((prev) => prev.filter((s) => s.id !== suggestionId));
      if (newLink) {
        // The server action returns full link details; cast to match state type
        setLinks((prev) => [newLink as CodexEntryLinkWithDetails, ...prev]);
      }
    },
    [],
  );

  // ─── Derived Data ───────────────────────────────────────────────

  const categoryFields = CATEGORY_FIELDS[localEntry.category] ?? [];
  const isCharacter = localEntry.category === "character";

  return (
    <main className="flex min-h-0 flex-1">
      {/* Main column */}
      <div className="min-w-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-4xl px-8 py-6">
          {/* ─── Entry Hero ───────────────────────────────── */}
          <EntryHero
            entry={localEntry}
            workId={workId}
            saveState={saveState}
            onNameChange={(name) => updateField({ name })}
            onGradeChange={(gradeValue) => updateAttribute("grade", gradeValue)}
            onStatusChange={(status) => updateField({ status })}
            onDescriptionChange={(description) => updateField({ description })}
            onEpisodeRangeChange={(first, last) =>
              updateField({ firstEpisode: first, lastEpisode: last })
            }
            onDeleteClick={() => setDeleteConfirm(true)}
          />

          {/* ─── Delete Confirmation Bar ──────────────────── */}
          {deleteConfirm && (
            <div className="mb-6 flex items-center gap-3 rounded-lg border border-error/50 bg-error/10 px-4 py-3 animate-slide-up">
              <p className="flex-1 text-sm text-error">
                <strong>{localEntry.name}</strong>을(를) 정말 삭제하시겠습니까?
              </p>
              <button
                type="button"
                onClick={() => setDeleteConfirm(false)}
                className="flex items-center gap-1 rounded-md px-3 py-1.5 text-xs text-ink-muted hover:bg-surface"
              >
                <X size={12} />
                취소
              </button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={isDeleting}
                className="flex items-center gap-1 rounded-md bg-error px-3 py-1.5 text-xs text-white hover:bg-error/90 disabled:opacity-50"
              >
                <Trash2 size={12} />
                삭제
              </button>
            </div>
          )}

          {/* ─── Attribute Cards ──────────────────────────── */}
          <div className={cn(
            "gap-4 mb-6",
            isCharacter ? "grid grid-cols-1 md:grid-cols-2" : "space-y-4",
          )}>
            {categoryFields.map((field) => {
                const fieldValue = localEntry.attributes[field.key];

                if (field.pills) {
                  const pillValues = Array.isArray(fieldValue)
                    ? (fieldValue as string[])
                    : typeof fieldValue === "string"
                      ? fieldValue
                          .split(",")
                          .map((s) => s.trim())
                          .filter(Boolean)
                      : [];

                  return (
                    <AttributeCard key={field.key} label={field.label}>
                      <PillInput
                        values={pillValues}
                        onChange={(values) =>
                          updateAttribute(field.key, values)
                        }
                        placeholder={field.placeholder}
                      />
                    </AttributeCard>
                  );
                }

                if (field.multiline) {
                  return (
                    <AttributeCard key={field.key} label={field.label}>
                      <EditableTextarea
                        value={(fieldValue as string) ?? ""}
                        onChange={(val) => updateAttribute(field.key, val)}
                        placeholder={field.placeholder ?? `${field.label}을(를) 입력하세요...`}
                      />
                    </AttributeCard>
                  );
                }

                return (
                  <AttributeCard key={field.key} label={field.label}>
                    <EditableText
                      value={(fieldValue as string) ?? ""}
                      onChange={(val) => updateAttribute(field.key, val)}
                      placeholder={field.placeholder ?? `${field.label}을(를) 입력하세요...`}
                    />
                  </AttributeCard>
                );
              })}
          </div>

          {/* ─── Speech Samples Section (Character only) ─── */}
          {isCharacter && (
            <div className="mt-6 mb-6">
              <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-ink">
                <Quote size={16} className="text-coral/60" />
                대사 샘플
                {localEntry.speechSamples.length > 0 && (
                  <span className="rounded-full bg-bg-alt px-2 py-0.5 text-xs font-normal text-ink-muted">
                    {localEntry.speechSamples.length}
                  </span>
                )}
              </h3>
              <div className="space-y-3">
                {localEntry.speechSamples.map((sample, index) => (
                  <div key={index} className="group flex items-start gap-2">
                    <div className="flex-1 border-l-[3px] border-coral/30 pl-5">
                      <EditableTextarea
                        value={sample}
                        onChange={(val) => updateSpeechSample(index, val)}
                        placeholder="대사를 입력하세요..."
                        rows={2}
                        className="text-base italic leading-relaxed"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => removeSpeechSample(index)}
                      className="mt-1.5 rounded p-1 text-ink-muted opacity-0 transition-opacity hover:bg-error/10 hover:text-error group-hover:opacity-100"
                      aria-label="대사 삭제"
                    >
                      <X size={14} />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={addSpeechSample}
                  className="flex w-full items-center justify-center gap-1 rounded-lg border border-dashed border-border py-3 text-sm text-ink-muted transition-colors duration-150 hover:border-coral hover:text-coral focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/50"
                >
                  <Plus size={16} />
                  대사 추가
                </button>
              </div>
            </div>
          )}

          {/* ─── Entry Links Section ─────────────────────── */}
          <EntryLinksSection
            entry={localEntry}
            links={links}
            allEntries={allEntries}
            workId={workId}
            presets={presets}
            onLinksChange={setLinks}
            onEntryClick={(entryId) =>
              router.push(`/codex/${workId}/${entryId}`)
            }
            onQuickCreate={handleQuickCreate}
            preselectedToEntryId={preselectedToEntryId}
          />

          {/* ─── Link Suggestions Section ────────────────── */}
          {suggestions.length > 0 && (
            <LinkSuggestionsSection
              suggestions={suggestions}
              allEntries={allEntries}
              presets={presets}
              workId={workId}
              onSuggestionResolved={handleSuggestionResolved}
            />
          )}

          {/* ─── Changelog Section (collapsible, default closed) */}
          <CollapsibleSection
            title="변경 이력"
            sectionKey="changelog"
            storagePrefix={localEntry.id}
            defaultOpen={false}
            count={changelog.length}
          >
            <ChangelogTimeline changelog={changelog} />
          </CollapsibleSection>
        </div>
      </div>

      {/* Sidebar — desktop only */}
      <EntrySidebar
        entry={localEntry}
        links={links}
        presets={presets}
        allEntries={allEntries}
        onEntryClick={(entryId) => router.push(`/codex/${workId}/${entryId}`)}
      />

      {/* Quick-create modal — gated to defer chunk load until needed */}
      {quickCreateOpen && (
        <LazyQuickCreateModal
          open
          onClose={() => {
            setQuickCreateOpen(false);
            setQuickCreateCategory(null);
            setQuickCreateAllowedCategories(null);
          }}
          workId={workId}
          redirectOnCreated={false}
          initialCategory={quickCreateCategory ?? undefined}
          allowedCategories={quickCreateAllowedCategories ?? undefined}
          onCreated={(newEntry: CodexEntry) => {
            setAllEntries((prev) => [newEntry, ...prev]);
            setPreselectedToEntryId(newEntry.id);
          }}
        />
      )}
    </main>
  );
}

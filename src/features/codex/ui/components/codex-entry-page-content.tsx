"use client";

import { useState, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { X, Plus, Check, Quote, Trash2 } from "lucide-react";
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
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/core/ui/alert-dialog";
import { useCodexAutoSave } from "@/features/codex/ui/hooks/use-codex-auto-save";
import { logger } from "@/core/utils/logger";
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

// ─── Empty State Onboarding ─────────────────────────────────────────

function EntryOnboarding({
  entry,
  categoryFields,
}: {
  entry: CodexEntry;
  categoryFields: { key: string; label: string }[];
}) {
  const isCharacter = entry.category === "character";

  const filledAttributes = categoryFields.filter((field) => {
    const val = entry.attributes[field.key];
    if (Array.isArray(val)) return val.length > 0;
    return val !== undefined && val !== null && val !== "";
  });

  const hasSpeech = isCharacter && entry.speechSamples.length > 0;
  const hasDescription = !!entry.description;
  const totalSteps = categoryFields.length + (isCharacter ? 1 : 0) + 1;
  const completedSteps = filledAttributes.length + (hasSpeech ? 1 : 0) + (hasDescription ? 1 : 0);

  if (completedSteps >= totalSteps || completedSteps > 0) return null;

  const steps = [
    { label: "한 줄 설명", hint: "이 항목을 한 마디로" },
    ...categoryFields.map((f) => ({ label: f.label, hint: `${f.label}을(를) 설정해보세요` })),
    ...(isCharacter ? [{ label: "대사 샘플", hint: "말투의 기준점" }] : []),
  ];

  return (
    <div className="mb-10 border-l-2 border-coral/30 pl-5">
      <p className="mb-3 text-sm font-semibold text-ink">
        설정을 채워보세요
      </p>
      <div className="space-y-1.5">
        {steps.map((step) => (
          <div key={step.label} className="flex items-center gap-2 text-xs text-ink-muted">
            <div className="h-1.5 w-1.5 rounded-full bg-coral/40" />
            <span className="font-medium text-ink-light">{step.label}</span>
            <span className="text-ink-muted">— {step.hint}</span>
          </div>
        ))}
      </div>
      <p className="mt-3 text-[11px] text-ink-muted">
        각 필드를 클릭해서 바로 작성할 수 있습니다
      </p>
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
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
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
      setDeleteDialogOpen(false);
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
        const fromEntry = newLink.fromEntryId === localEntry.id
          ? localEntry
          : allEntries.find((entry) => entry.id === newLink.fromEntryId);
        const toEntry = allEntries.find((entry) => entry.id === newLink.toEntryId);

        if (!fromEntry || !toEntry) {
          logger.warn("codex_entry_page_content.suggestion_link_missing_details", {
            workId,
            suggestionId,
            fromEntryId: newLink.fromEntryId,
            toEntryId: newLink.toEntryId,
          });
          return;
        }

        setLinks((prev) => [
          {
            ...newLink,
            fromEntry: {
              id: fromEntry.id,
              name: fromEntry.name,
              category: fromEntry.category,
            },
            toEntry: {
              id: toEntry.id,
              name: toEntry.name,
              category: toEntry.category,
            },
          },
          ...prev,
        ]);
      }
    },
    [allEntries, localEntry, workId],
  );

  // ─── Derived Data ───────────────────────────────────────────────

  const categoryFields = useMemo(
    () => CATEGORY_FIELDS[localEntry.category] ?? [],
    [localEntry.category],
  );
  const isCharacter = localEntry.category === "character";

  // Separate short fields (single-line text) from rich fields (pills, multiline)
  const { shortFields, richFields } = useMemo(() => {
    const short: typeof categoryFields = [];
    const rich: typeof categoryFields = [];
    for (const field of categoryFields) {
      if (field.pills || field.multiline) {
        rich.push(field);
      } else {
        short.push(field);
      }
    }
    return { shortFields: short, richFields: rich };
  }, [categoryFields]);

  return (
    <main className="flex min-h-0 flex-1">
      {/* Main column */}
      <div className="min-w-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-3xl px-8 py-8">
          {/* ─── Entry Hero (compact) ──────────────────── */}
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
            onDeleteClick={() => setDeleteDialogOpen(true)}
          />

          {/* ─── Empty State Onboarding ────────────────── */}
          <EntryOnboarding entry={localEntry} categoryFields={categoryFields} />

          {/* ─── Short Fields ────────────────────────────── */}
          {shortFields.length > 0 && (
            <div className="mb-10">
              {shortFields.map((field) => {
                const fieldValue = localEntry.attributes[field.key];
                return (
                  <div
                    key={field.key}
                    className="flex items-baseline gap-6 border-b border-border py-3"
                  >
                    <span className="w-20 shrink-0 text-sm text-ink-muted">
                      {field.label}
                    </span>
                    <div className="min-w-0 flex-1">
                      <EditableText
                        value={(fieldValue as string) ?? ""}
                        onChange={(val) => updateAttribute(field.key, val)}
                        placeholder={field.placeholder ?? `${field.label}을(를) 입력하세요...`}
                        className="text-sm"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* ─── Rich Fields ─────────────────────────────── */}
          {richFields.length > 0 && (
            <div className={cn(
              "gap-6 mb-10",
              isCharacter && richFields.length >= 2
                ? "grid grid-cols-1 md:grid-cols-2"
                : "space-y-6",
            )}>
              {richFields.map((field, fieldIndex) => {
                const fieldValue = localEntry.attributes[field.key];
                const isLastOdd = isCharacter && richFields.length >= 2 && richFields.length % 2 === 1 && fieldIndex === richFields.length - 1;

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
                    <div key={field.key} className={cn(isLastOdd && "md:col-span-2")}>
                      <div className="mb-2.5 flex items-center gap-2">
                        <div className="h-3 w-0.5 rounded-full bg-coral/40" />
                        <span className="text-sm font-medium text-ink-muted">{field.label}</span>
                      </div>
                      <PillInput
                        values={pillValues}
                        onChange={(values) => updateAttribute(field.key, values)}
                        placeholder={field.placeholder}
                      />
                    </div>
                  );
                }

                return (
                  <div key={field.key} className={cn(isLastOdd && "md:col-span-2")}>
                    <div className="mb-2 flex items-center gap-2">
                      <div className="h-3 w-0.5 rounded-full bg-coral/40" />
                      <span className="text-sm font-medium text-ink-muted">{field.label}</span>
                    </div>
                    <EditableTextarea
                      value={(fieldValue as string) ?? ""}
                      onChange={(val) => updateAttribute(field.key, val)}
                      placeholder={field.placeholder ?? `${field.label}을(를) 입력하세요...`}
                    />
                  </div>
                );
              })}
            </div>
          )}

          {/* ─── Speech Samples Section (Character only) ─── */}
          {isCharacter && (
            <div className="mb-10">
              <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold text-ink">
                <Quote size={16} className="text-coral/60" />
                대사 샘플
                {localEntry.speechSamples.length > 0 && (
                  <span className="text-xs font-normal text-ink-muted">
                    ({localEntry.speechSamples.length})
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

      {/* Delete confirmation dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>항목 삭제</AlertDialogTitle>
            <AlertDialogDescription>
              <strong>{localEntry.name}</strong>을(를) 삭제하시겠습니까?
              연결된 관계도 함께 삭제됩니다. 이 작업은 되돌릴 수 없습니다.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>취소</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={isDeleting}
            >
              <Trash2 size={14} />
              {isDeleting ? "삭제 중..." : "삭제"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Quick-create modal */}
      <LazyQuickCreateModal
        open={quickCreateOpen}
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
    </main>
  );
}

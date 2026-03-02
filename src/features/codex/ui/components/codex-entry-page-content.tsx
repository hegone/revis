"use client";

import { useState, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Trash2, ArrowLeft, Check, X, Plus } from "lucide-react";
import type {
  CodexEntry,
  CodexChangelog,
  CodexEntryLink,
  CodexSuggestion,
} from "@/core/types/codex";
import { cn } from "@/core/utils/cn";
import {
  useCodexAutoSave,
  type CodexSaveState,
} from "@/features/codex/ui/hooks/use-codex-auto-save";
import { EditableText, EditableTextarea, EditableSelect } from "./editable-field";
import { CollapsibleSection } from "./collapsible-section";
import { PillInput } from "./pill-input";
import {
  CategoryIcon,
  getCategoryLabel,
} from "./category-icon";
import { EntryLinksSection } from "./entry-links-section";
import { LinkSuggestionsSection } from "./link-suggestions-section";
import {
  CATEGORY_FIELDS,
  GRADE_OPTIONS,
} from "@/features/codex/ui/codex-constants";
import {
  updateCodexEntryFieldAction,
  deleteCodexEntryAction,
} from "@/features/codex/actions";

// ─── Types ──────────────────────────────────────────────────────────

interface CodexEntryPageContentProps {
  entry: CodexEntry;
  changelog: CodexChangelog[];
  entryLinks: CodexEntryLink[];
  allEntries: CodexEntry[];
  workId: string;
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

const GRADE_SELECT_OPTIONS = GRADE_OPTIONS.map((g) => ({
  value: g,
  label: g,
}));

const STATUS_OPTIONS = [
  { value: "confirmed", label: "확정" },
  { value: "draft", label: "초안" },
];

// ─── Save Status Indicator ──────────────────────────────────────────

function SaveStatusIndicator({ saveState }: { saveState: CodexSaveState }) {
  if (saveState === "idle") return null;

  const label: Record<CodexSaveState, string> = {
    idle: "",
    dirty: "변경됨",
    saving: "저장 중...",
    saved: "저장됨",
    error: "오류",
  };

  return (
    <span
      className={cn(
        "text-xs",
        saveState === "saved" && "text-success",
        saveState === "saving" && "text-ink-muted",
        saveState === "dirty" && "text-warning",
        saveState === "error" && "text-error",
      )}
    >
      {label[saveState]}
    </span>
  );
}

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

// ─── Main Component ─────────────────────────────────────────────────

export function CodexEntryPageContent({
  entry: initialEntry,
  changelog,
  entryLinks: initialLinks,
  allEntries,
  workId,
  pendingSuggestions = [],
}: CodexEntryPageContentProps) {
  const router = useRouter();

  // Local optimistic state
  const [localEntry, setLocalEntry] = useState<CodexEntry>(initialEntry);
  const [links, setLinks] = useState<CodexEntryLink[]>(initialLinks);
  const [suggestions, setSuggestions] = useState<CodexSuggestion[]>(pendingSuggestions);
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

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
        setLinks((prev) => [newLink, ...prev]);
      }
    },
    [],
  );

  // ─── Derived Data ───────────────────────────────────────────────

  const categoryFields = CATEGORY_FIELDS[localEntry.category] ?? [];
  const isCharacter = localEntry.category === "character";
  const grade = (localEntry.attributes.grade as string) ?? "?";
  const skills = (localEntry.attributes.skills as string[]) ?? [];

  return (
    <main className="mx-auto max-w-3xl p-7">
      {/* ─── Breadcrumb Bar ─────────────────────────────────── */}
      <div className="mb-6 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Link
            href={`/codex/${workId}`}
            className="flex items-center gap-1 text-sm text-ink-muted transition-colors hover:text-ink"
          >
            <ArrowLeft size={14} />
            <span>코덱스</span>
          </Link>
          <SaveStatusIndicator saveState={saveState} />
        </div>

        <button
          type="button"
          onClick={() => setDeleteConfirm(true)}
          className="rounded-md p-1.5 text-ink-muted transition-colors hover:bg-error/10 hover:text-error"
          aria-label="삭제"
        >
          <Trash2 size={16} />
        </button>
      </div>

      {/* ─── Delete Confirmation Bar ────────────────────────── */}
      {deleteConfirm && (
        <div className="mb-6 flex items-center gap-3 rounded-lg border border-error/30 bg-error/5 px-4 py-3">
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

      {/* ─── Entry Header ───────────────────────────────────── */}
      <div className="mb-6">
        {/* Category chip */}
        <div className="mb-2 flex items-center gap-2">
          <CategoryIcon
            category={localEntry.category}
            size={14}
            showBackground
          />
          <span className="text-xs font-medium text-ink-muted">
            {getCategoryLabel(localEntry.category)}
          </span>
        </div>

        {/* Name */}
        <EditableText
          value={localEntry.name}
          onChange={(name) => updateField({ name })}
          as="h1"
          className="text-2xl font-bold"
          placeholder="항목 이름..."
        />

        {/* Meta row: grade, status, episode range */}
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <EditableSelect
            value={grade}
            options={GRADE_SELECT_OPTIONS}
            onChange={(gradeValue) => updateAttribute("grade", gradeValue)}
          />

          <EditableSelect
            value={localEntry.status}
            options={STATUS_OPTIONS}
            onChange={(status) =>
              updateField({ status: status as "confirmed" | "draft" })
            }
          />

          <div className="flex items-center gap-1 text-xs text-ink-muted">
            <span>등장:</span>
            <input
              type="number"
              value={localEntry.firstEpisode ?? ""}
              onChange={(e) =>
                updateField({
                  firstEpisode: e.target.value
                    ? Number(e.target.value)
                    : null,
                })
              }
              placeholder="시작"
              className="w-16 rounded border border-border bg-surface px-1.5 py-0.5 text-center text-xs text-ink focus:border-coral focus:outline-none"
            />
            <span>–</span>
            <input
              type="number"
              value={localEntry.lastEpisode ?? ""}
              onChange={(e) =>
                updateField({
                  lastEpisode: e.target.value
                    ? Number(e.target.value)
                    : null,
                })
              }
              placeholder="끝"
              className="w-16 rounded border border-border bg-surface px-1.5 py-0.5 text-center text-xs text-ink focus:border-coral focus:outline-none"
            />
            <span>화</span>
          </div>
        </div>
      </div>

      {/* ─── Description Section ────────────────────────────── */}
      <CollapsibleSection
        title="설명"
        sectionKey="description"
        storagePrefix={localEntry.id}
      >
        <EditableTextarea
          value={localEntry.description ?? ""}
          onChange={(description) => updateField({ description })}
          placeholder="설명을 입력하세요..."
          rows={4}
        />
      </CollapsibleSection>

      {/* ─── Category-Specific Attribute Sections ───────────── */}
      {categoryFields
        .filter((field) => field.key !== "skills")
        .map((field) => {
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
              <CollapsibleSection
                key={field.key}
                title={field.label}
                sectionKey={field.key}
                storagePrefix={localEntry.id}
              >
                <PillInput
                  values={pillValues}
                  onChange={(values) =>
                    updateAttribute(field.key, values)
                  }
                  placeholder={field.placeholder}
                />
              </CollapsibleSection>
            );
          }

          if (field.multiline) {
            return (
              <CollapsibleSection
                key={field.key}
                title={field.label}
                sectionKey={field.key}
                storagePrefix={localEntry.id}
              >
                <EditableTextarea
                  value={(fieldValue as string) ?? ""}
                  onChange={(val) => updateAttribute(field.key, val)}
                  placeholder={field.placeholder ?? `${field.label}을(를) 입력하세요...`}
                />
              </CollapsibleSection>
            );
          }

          return (
            <CollapsibleSection
              key={field.key}
              title={field.label}
              sectionKey={field.key}
              storagePrefix={localEntry.id}
            >
              <EditableText
                value={(fieldValue as string) ?? ""}
                onChange={(val) => updateAttribute(field.key, val)}
                placeholder={field.placeholder ?? `${field.label}을(를) 입력하세요...`}
              />
            </CollapsibleSection>
          );
        })}

      {/* ─── Skills Section (Character only) ────────────────── */}
      {isCharacter && (
        <CollapsibleSection
          title="스킬"
          sectionKey="skills"
          storagePrefix={localEntry.id}
          count={skills.length}
        >
          <PillInput
            values={skills}
            onChange={(values) => updateAttribute("skills", values)}
            placeholder="Enter로 추가"
          />
        </CollapsibleSection>
      )}

      {/* ─── Speech Samples Section (Character only) ────────── */}
      {isCharacter && (
        <CollapsibleSection
          title="대사 샘플"
          sectionKey="speechSamples"
          storagePrefix={localEntry.id}
          count={localEntry.speechSamples.length}
        >
          <div className="space-y-2">
            {localEntry.speechSamples.map((sample, index) => (
              <div key={index} className="group flex items-start gap-2">
                <div className="flex-1">
                  <EditableTextarea
                    value={sample}
                    onChange={(val) => updateSpeechSample(index, val)}
                    placeholder="대사를 입력하세요..."
                    rows={2}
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
              className="flex items-center gap-1 rounded-md px-2 py-1 text-xs text-ink-muted transition-colors hover:bg-bg-alt hover:text-ink"
            >
              <Plus size={14} />
              대사 추가
            </button>
          </div>
        </CollapsibleSection>
      )}

      {/* ─── Entry Links Section ────────────────────────────── */}
      <EntryLinksSection
        entry={localEntry}
        links={links}
        allEntries={allEntries}
        workId={workId}
        onLinksChange={setLinks}
        onEntryClick={(entryId) =>
          router.push(`/codex/${workId}/${entryId}`)
        }
      />

      {/* ─── Link Suggestions Section ───────────────────────── */}
      {suggestions.length > 0 && (
        <LinkSuggestionsSection
          suggestions={suggestions}
          allEntries={allEntries}
          workId={workId}
          onSuggestionResolved={handleSuggestionResolved}
        />
      )}

      {/* ─── Changelog Section ──────────────────────────────── */}
      <CollapsibleSection
        title="변경 이력"
        sectionKey="changelog"
        storagePrefix={localEntry.id}
        defaultOpen={false}
        count={changelog.length}
      >
        <ChangelogTimeline changelog={changelog} />
      </CollapsibleSection>
    </main>
  );
}

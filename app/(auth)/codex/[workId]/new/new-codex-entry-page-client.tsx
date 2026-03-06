"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Plus, X, Link2 } from "lucide-react";
import type { CodexCategory, RelationPreset } from "@/core/types/codex";
import type { CodexTemplate } from "@/features/codex/ui/codex-constants";
import {
  CATEGORY_TEMPLATES,
  CATEGORY_GROUPS,
  CATEGORY_HINT,
  CATEGORY_FIELDS,
} from "@/features/codex/ui/codex-constants";
import { CategoryIcon, getCategoryLabel } from "@/features/codex/ui/components/category-icon";
import { PillInput } from "@/features/codex/ui/components/pill-input";
import { EntryLinkForm } from "@/features/codex/ui/components/entry-link-form";
import { createCodexEntryAction, quickCreateEntryAction } from "@/features/codex/actions";
import { Button } from "@/core/ui/button";
import { useToast } from "@/core/ui/toast";
import { cn } from "@/core/utils/cn";
import { useCodexEntryCreationFlow } from "@/features/codex/ui/hooks/use-codex-entry-creation-flow";

interface NewCodexEntryPageClientProps {
  workId: string;
  workName: string;
  presets: RelationPreset[];
}

export function NewCodexEntryPageClient({ workId, workName, presets }: NewCodexEntryPageClientProps) {
  const router = useRouter();
  const { addToast } = useToast();
  const nameInputRef = useRef<HTMLInputElement>(null);

  const [selectedCategory, setSelectedCategory] = useState<CodexCategory | null>(null);
  const [entryName, setEntryName] = useState("");
  const [description, setDescription] = useState("");
  const [attributes, setAttributes] = useState<Record<string, unknown>>({});
  const [selectedTemplate, setSelectedTemplate] = useState<CodexTemplate | null>(null);

  const {
    creating,
    showLinkForm,
    preselectedToEntryId,
    availableEntries,
    resolvedPendingLinks,
    setShowLinkForm,
    addAvailableEntry,
    loadAvailableEntries,
    addPendingLink,
    removePendingLink,
    resetPendingLinkDrafts,
    submitEntryCreation,
  } = useCodexEntryCreationFlow({
    workId,
    presets,
    addToast,
    actionContext: "codex_new_entry_page",
    createEntryAction: createCodexEntryAction,
  });

  useEffect(() => {
    void loadAvailableEntries();
  }, [loadAvailableEntries]);

  useEffect(() => {
    if (selectedCategory && nameInputRef.current) {
      nameInputRef.current.focus();
    }
  }, [selectedCategory]);

  const handleBack = useCallback(() => {
    if (selectedCategory) {
      setSelectedCategory(null);
      setEntryName("");
      setDescription("");
      setAttributes({});
      setSelectedTemplate(null);
      resetPendingLinkDrafts();
    } else {
      router.push(`/codex/${workId}`);
    }
  }, [resetPendingLinkDrafts, router, selectedCategory, workId]);

  const handleInlineCreate = useCallback(async (input: { name: string; category: CodexCategory }) => {
    const result = await quickCreateEntryAction({
      workId,
      name: input.name,
      category: input.category,
    });
    if (!result.success) {
      addToast("항목 생성에 실패했습니다.", "error");
      return null;
    }
    const created = { id: result.data.entry.id, name: result.data.entry.name, category: result.data.entry.category };
    addAvailableEntry(created);
    return created;
  }, [addAvailableEntry, addToast, workId]);

  const updateAttribute = useCallback((key: string, value: unknown) => {
    setAttributes((prev) => ({ ...prev, [key]: value }));
  }, []);

  const handleSubmit = useCallback(async () => {
    await submitEntryCreation({
      selectedCategory,
      entryName,
      mapCreateInput: (baseInput) => {
        const mergedAttributes: Record<string, unknown> = { ...attributes };

        if (selectedTemplate?.defaults.grade) {
          mergedAttributes.grade = selectedTemplate.defaults.grade;
        }
        if (selectedTemplate?.defaults.attributes) {
          Object.assign(mergedAttributes, selectedTemplate.defaults.attributes);
        }

        // Strip empty values
        for (const [key, val] of Object.entries(mergedAttributes)) {
          if (val === "" || (Array.isArray(val) && val.length === 0)) {
            delete mergedAttributes[key];
          }
        }

        return {
          workId: baseInput.workId,
          category: baseInput.category,
          name: baseInput.name,
          description: description.trim() || undefined,
          status: selectedTemplate?.defaults.status ?? "draft",
          attributes: Object.keys(mergedAttributes).length > 0 ? mergedAttributes : undefined,
        };
      },
      onCreated: async (newEntry) => {
        router.push(`/codex/${workId}/${newEntry.id}`);
      },
    });
  }, [attributes, description, entryName, router, selectedCategory, selectedTemplate, submitEntryCreation, workId]);

  const templates = selectedCategory ? (CATEGORY_TEMPLATES[selectedCategory] ?? []) : [];
  const categoryFields = selectedCategory ? (CATEGORY_FIELDS[selectedCategory] ?? []) : [];

  return (
    <main className="flex flex-1 flex-col overflow-y-auto">
      <div className={cn(
        "mx-auto w-full max-w-2xl px-6",
        !selectedCategory && !creating ? "flex flex-1 flex-col justify-center py-10" : "py-10",
      )}>
        <div className="mb-8 flex items-center gap-3">
          <button
            type="button"
            onClick={handleBack}
            className="rounded-lg p-2 text-ink-muted transition-colors hover:bg-bg-alt hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/50"
            aria-label="뒤로가기"
          >
            <ArrowLeft size={18} />
          </button>
          {selectedCategory ? (
            <div className="flex items-center gap-2">
              <CategoryIcon category={selectedCategory} size={20} showBackground />
              <h1 className="text-xl font-bold text-ink">
                {getCategoryLabel(selectedCategory)} 등록
              </h1>
            </div>
          ) : (
            <div className="flex flex-col">
              <h1 className="text-xl font-bold text-ink">새 설정 등록</h1>
              <span className="text-xs text-ink-muted">{workName}</span>
            </div>
          )}
        </div>

        {creating ? (
          <div className="flex flex-col items-center gap-3 py-16 text-ink-muted">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-ink-muted border-t-coral" />
            <p className="text-sm">설정을 생성하는 중...</p>
          </div>
        ) : !selectedCategory ? (
          <div className="space-y-6">
            {CATEGORY_GROUPS.map((group) => (
              <div key={group.label}>
                <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  {group.label}
                </h2>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {group.categories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={cn(
                        "flex flex-col items-center gap-2 rounded-xl border border-border px-3 py-4 transition-all duration-200",
                        "hover:border-coral hover:bg-coral-light/50 hover:-translate-y-0.5 hover:shadow-sm",
                        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/50 focus-visible:ring-offset-2",
                      )}
                    >
                      <CategoryIcon category={cat} size={28} showBackground />
                      <span className="text-sm font-medium text-ink">{getCategoryLabel(cat)}</span>
                      <span className="text-[11px] leading-tight text-ink-muted">{CATEGORY_HINT[cat]}</span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-6">
            {/* Name input */}
            <div>
              <label
                htmlFor="new-codex-entry-name"
                className="mb-2 block text-sm font-medium text-ink"
              >
                이름 <span className="text-coral">*</span>
              </label>
              <input
                id="new-codex-entry-name"
                ref={nameInputRef}
                type="text"
                value={entryName}
                onChange={(e) => setEntryName(e.target.value)}
                placeholder={`${getCategoryLabel(selectedCategory)} 이름을 입력하세요...`}
                className="w-full rounded-lg border border-border bg-surface px-4 py-3 text-lg text-ink placeholder:text-ink-muted focus:border-coral focus:outline-none focus:ring-2 focus:ring-coral/20"
              />
            </div>

            {/* Description */}
            <div>
              <label
                htmlFor="new-codex-entry-description"
                className="mb-2 block text-sm font-medium text-ink-muted"
              >
                한 줄 설명
              </label>
              <textarea
                id="new-codex-entry-description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="이 설정에 대한 간단한 설명..."
                rows={2}
                className="w-full resize-none rounded-lg border border-border bg-surface px-4 py-3 text-sm text-ink placeholder:text-ink-muted focus:border-coral focus:outline-none focus:ring-2 focus:ring-coral/20"
              />
            </div>

            {/* Templates (inline, no toggle) */}
            {templates.length > 0 && (
              <div>
                <h2 className="mb-2 text-sm font-medium text-ink-muted">템플릿</h2>
                <div className="flex gap-2">
                  {templates.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() =>
                        setSelectedTemplate((prev) => (prev?.id === tpl.id ? null : tpl))
                      }
                      className={cn(
                        "rounded-lg border px-3 py-2 text-left transition-colors",
                        selectedTemplate?.id === tpl.id
                          ? "border-coral bg-coral-light/40"
                          : "border-border bg-surface hover:bg-bg-alt",
                      )}
                    >
                      <div className="text-sm font-semibold text-ink">{tpl.label}</div>
                      <div className="text-xs text-ink-muted">{tpl.description}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Category-specific attribute fields */}
            {categoryFields.length > 0 && (
              <div className="rounded-xl border border-border bg-surface p-4">
                <h2 className="mb-3 text-sm font-semibold text-ink">
                  {getCategoryLabel(selectedCategory)} 속성
                  <span className="ml-2 text-xs font-normal text-ink-muted">선택</span>
                </h2>
                <div className="space-y-4">
                  {categoryFields.map((field) => (
                    <div key={field.key}>
                      <label
                        htmlFor={`attr-${field.key}`}
                        className="mb-1.5 block text-xs font-medium text-ink-muted"
                      >
                        {field.label}
                      </label>
                      {field.pills ? (
                        <PillInput
                          values={
                            Array.isArray(attributes[field.key])
                              ? (attributes[field.key] as string[])
                              : []
                          }
                          onChange={(values) => updateAttribute(field.key, values)}
                          placeholder={field.placeholder ?? `${field.label} 입력 후 Enter`}
                        />
                      ) : field.multiline ? (
                        <textarea
                          id={`attr-${field.key}`}
                          value={(attributes[field.key] as string) ?? ""}
                          onChange={(e) => updateAttribute(field.key, e.target.value)}
                          placeholder={field.placeholder ?? `${field.label}을(를) 입력하세요`}
                          rows={2}
                          className="w-full resize-none rounded-lg border border-border bg-bg px-3 py-2 text-sm text-ink placeholder:text-ink-muted focus:border-coral focus:outline-none focus:ring-2 focus:ring-coral/20"
                        />
                      ) : (
                        <input
                          id={`attr-${field.key}`}
                          type="text"
                          value={(attributes[field.key] as string) ?? ""}
                          onChange={(e) => updateAttribute(field.key, e.target.value)}
                          placeholder={field.placeholder ?? `${field.label}을(를) 입력하세요`}
                          className="w-full rounded-lg border border-border bg-bg px-3 py-2 text-sm text-ink placeholder:text-ink-muted focus:border-coral focus:outline-none focus:ring-2 focus:ring-coral/20"
                        />
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Relations */}
            <div className="rounded-xl border border-border bg-surface p-4">
              <div className="mb-2 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-ink">관계 (선택)</h2>
                {!showLinkForm && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowLinkForm(true)}
                    className="gap-1 text-xs"
                  >
                    <Plus size={14} />
                    관계 추가
                  </Button>
                )}
              </div>

              {resolvedPendingLinks.length === 0 && !showLinkForm && (
                <div className="flex items-center gap-2 py-3 text-xs text-ink-muted">
                  <Link2 size={14} />
                  <span>다른 설정과의 관계를 추가할 수 있습니다</span>
                </div>
              )}

              {resolvedPendingLinks.length > 0 && (
                <div className="mb-3 space-y-2">
                  {resolvedPendingLinks.map((link, idx) => (
                    <div key={idx} className="flex items-center gap-2 rounded-lg bg-bg-alt px-3 py-2 text-sm">
                      <span className="rounded bg-surface px-1.5 py-0.5 text-[10px] font-medium text-ink-muted">
                        {link.presetLabel}
                      </span>
                      {link.targetCategory && (
                        <CategoryIcon category={link.targetCategory} size={14} />
                      )}
                      <span className="font-medium text-ink">{link.targetName}</span>
                      <button
                        type="button"
                        onClick={() => removePendingLink(idx)}
                        className="ml-auto rounded p-1 text-ink-muted hover:text-ink"
                        aria-label="관계 제거"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {showLinkForm && (
                <EntryLinkForm
                  key={`pending-link-form:${preselectedToEntryId ?? "none"}`}
                  mode="create"
                  currentEntryCategory={selectedCategory}
                  presets={presets}
                  availableEntries={availableEntries}
                  preselectedToEntryId={preselectedToEntryId}
                  onSubmit={addPendingLink}
                  onCancel={() => setShowLinkForm(false)}
                  inlineCreate={handleInlineCreate}
                />
              )}
            </div>

            {/* Submit */}
            <Button
              variant="coral"
              size="lg"
              onClick={() => void handleSubmit()}
              disabled={!entryName.trim()}
              className="w-full"
            >
              등록하기
            </Button>
          </div>
        )}
      </div>

    </main>
  );
}

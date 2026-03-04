"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Plus, X } from "lucide-react";
import type { CodexCategory, RelationPreset } from "@/core/types/codex";
import type { CodexTemplate } from "@/features/codex/ui/codex-constants";
import { CATEGORY_TEMPLATES } from "@/features/codex/ui/codex-constants";
import { CategoryIcon, getCategoryLabel } from "@/features/codex/ui/components/category-icon";
import { EntryLinkForm } from "@/features/codex/ui/components/entry-link-form";
import { QuickCreateModal } from "@/features/codex/ui/components/quick-create-modal";
import { createCodexEntryAction } from "@/features/codex/actions";
import { Button } from "@/core/ui/button";
import { useToast } from "@/core/ui/toast";
import { cn } from "@/core/utils/cn";
import {
  CODEX_ENTRY_CREATION_CATEGORIES,
  useCodexEntryCreationFlow,
} from "@/features/codex/ui/hooks/use-codex-entry-creation-flow";

interface NewCodexEntryPageClientProps {
  workId: string;
  presets: RelationPreset[];
}

export function NewCodexEntryPageClient({ workId, presets }: NewCodexEntryPageClientProps) {
  const router = useRouter();
  const { addToast } = useToast();
  const nameInputRef = useRef<HTMLInputElement>(null);

  const [selectedCategory, setSelectedCategory] = useState<CodexCategory | null>(null);
  const [entryName, setEntryName] = useState("");
  const [selectedTemplate, setSelectedTemplate] = useState<CodexTemplate | null>(null);
  const [showTemplates, setShowTemplates] = useState(false);

  const [quickCreateOpen, setQuickCreateOpen] = useState(false);
  const [quickCreateCategory, setQuickCreateCategory] = useState<CodexCategory | null>(null);
  const [quickCreateAllowedCategories, setQuickCreateAllowedCategories] = useState<CodexCategory[] | null>(null);
  const {
    creating,
    showLinkForm,
    preselectedToEntryId,
    availableEntries,
    resolvedPendingLinks,
    setShowLinkForm,
    setPreselectedToEntryId,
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
      setSelectedTemplate(null);
      setShowTemplates(false);
      resetPendingLinkDrafts();
    } else {
      router.push(`/codex/${workId}`);
    }
  }, [resetPendingLinkDrafts, router, selectedCategory, workId]);

  const handleQuickCreate = useCallback((options?: {
    initialCategory?: CodexCategory;
    allowedCategories?: CodexCategory[];
  }) => {
    setQuickCreateCategory(options?.initialCategory ?? null);
    setQuickCreateAllowedCategories(options?.allowedCategories ?? null);
    setQuickCreateOpen(true);
  }, []);

  const handleSubmit = useCallback(async () => {
    await submitEntryCreation({
      selectedCategory,
      entryName,
      mapCreateInput: (baseInput) => {
        const attributes: Record<string, unknown> = {};

        if (selectedTemplate?.defaults.grade) {
          attributes.grade = selectedTemplate.defaults.grade;
        }
        if (selectedTemplate?.defaults.attributes) {
          Object.assign(attributes, selectedTemplate.defaults.attributes);
        }

        return {
          workId: baseInput.workId,
          category: baseInput.category,
          name: baseInput.name,
          description: baseInput.description,
          status: selectedTemplate?.defaults.status ?? "draft",
          attributes: Object.keys(attributes).length > 0 ? attributes : undefined,
        };
      },
      onCreated: async (newEntry) => {
        router.push(`/codex/${workId}/${newEntry.id}`);
      },
    });
  }, [entryName, router, selectedCategory, selectedTemplate, submitEntryCreation, workId]);

  const templates = selectedCategory ? (CATEGORY_TEMPLATES[selectedCategory] ?? []) : [];

  return (
    <main className="flex flex-1 flex-col overflow-y-auto">
      <div className="mx-auto w-full max-w-2xl px-6 py-10">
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
            <h1 className="text-xl font-bold text-ink">새 설정 등록</h1>
          )}
        </div>

        {creating ? (
          <div className="flex flex-col items-center gap-3 py-16 text-ink-muted">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-ink-muted border-t-coral" />
            <p className="text-sm">설정을 생성하는 중...</p>
          </div>
        ) : !selectedCategory ? (
          <div>
            <p className="mb-4 text-sm text-ink-muted">카테고리를 선택해주세요.</p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {CODEX_ENTRY_CREATION_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={cn(
                    "flex flex-col items-center gap-2.5 rounded-xl border border-border p-5 transition-all duration-200",
                    "hover:border-coral hover:bg-coral-light/50 hover:-translate-y-0.5 hover:shadow-sm",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/50 focus-visible:ring-offset-2",
                  )}
                >
                  <CategoryIcon category={cat} size={28} showBackground />
                  <span className="text-sm font-medium text-ink">{getCategoryLabel(cat)}</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            <div>
              <label
                htmlFor="new-codex-entry-name"
                className="mb-2 block text-sm font-medium text-ink-muted"
              >
                이름
              </label>
              <input
                id="new-codex-entry-name"
                ref={nameInputRef}
                type="text"
                value={entryName}
                onChange={(e) => setEntryName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void handleSubmit();
                  }
                }}
                placeholder={`${getCategoryLabel(selectedCategory)} 이름을 입력하세요...`}
                className="w-full rounded-lg border border-border bg-surface px-4 py-3 text-lg text-ink placeholder:text-ink-muted focus:border-coral focus:outline-none focus:ring-2 focus:ring-coral/20"
              />
            </div>

            {templates.length > 0 && (
              <div>
                <button
                  type="button"
                  onClick={() => setShowTemplates((prev) => !prev)}
                  className="text-sm font-medium text-ink-muted hover:text-ink"
                >
                  템플릿 {showTemplates ? "숨기기" : "보기"}
                </button>
                {showTemplates && (
                  <div className="mt-2 grid gap-2">
                    {templates.map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() =>
                          setSelectedTemplate((prev) => (prev?.id === tpl.id ? null : tpl))
                        }
                        className={cn(
                          "rounded-lg border border-border bg-surface p-3 text-left transition-colors",
                          selectedTemplate?.id === tpl.id
                            ? "border-coral bg-coral-light/40"
                            : "hover:bg-bg-alt",
                        )}
                      >
                        <div className="text-sm font-semibold text-ink">{tpl.label}</div>
                        <div className="text-xs text-ink-muted">{tpl.description}</div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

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
                  onQuickCreate={handleQuickCreate}
                />
              )}
            </div>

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

      <QuickCreateModal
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
        onCreated={(newEntry) => {
          addAvailableEntry(newEntry);
          setPreselectedToEntryId(newEntry.id);
        }}
      />
    </main>
  );
}

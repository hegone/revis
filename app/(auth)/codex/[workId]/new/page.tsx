"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import { ArrowLeft, Plus, X } from "lucide-react";
import type { CodexCategory, RelationshipPreset } from "@/core/types/codex";
import type { CodexTemplate } from "@/features/codex/ui/codex-constants";
import { CATEGORY_TEMPLATES } from "@/features/codex/ui/codex-constants";
import { CategoryIcon, getCategoryLabel } from "@/features/codex/ui/components/category-icon";
import { EntryLinkForm } from "@/features/codex/ui/components/entry-link-form";
import { QuickCreateModal } from "@/features/codex/ui/components/quick-create-modal";
import {
  createCodexEntryAction,
  createEntryLinkAction,
  listCodexEntriesAction,
  listPresetsAction,
} from "@/features/codex/actions";
import { Button } from "@/core/ui/button";
import { useToast } from "@/core/ui/toast";
import { cn } from "@/core/utils/cn";
import { logger } from "@/core/utils/logger";

const CATEGORIES: CodexCategory[] = [
  "character", "place", "item", "skill", "organization", "event",
  "faction", "race", "rule", "timeline", "quest", "title",
];

type PendingLink = {
  presetId: string;
  toEntryId: string;
  meta: Record<string, unknown>;
  note?: string;
  startEpisode?: number;
  endEpisode?: number;
};

export default function NewCodexEntryPage() {
  const router = useRouter();
  const { workId } = useParams<{ workId: string }>();
  const { addToast } = useToast();
  const nameInputRef = useRef<HTMLInputElement>(null);

  const [selectedCategory, setSelectedCategory] = useState<CodexCategory | null>(null);
  const [entryName, setEntryName] = useState("");
  const [selectedTemplate, setSelectedTemplate] = useState<CodexTemplate | null>(null);
  const [showTemplates, setShowTemplates] = useState(false);
  const [creating, setCreating] = useState(false);

  // Relationship creation state
  const [presets, setPresets] = useState<RelationshipPreset[]>([]);
  const [allEntries, setAllEntries] = useState<Array<{ id: string; name: string; category: CodexCategory }>>([]);
  const [pendingLinks, setPendingLinks] = useState<PendingLink[]>([]);
  const [showLinkForm, setShowLinkForm] = useState(false);

  // Quick-create modal state for creating new target entries
  const [quickCreateOpen, setQuickCreateOpen] = useState(false);
  const [quickCreateCategory, setQuickCreateCategory] = useState<CodexCategory | null>(null);

  // Fetch presets and entries for relationship form
  useEffect(() => {
    async function fetchData() {
      try {
        const [presetsResult, entriesResult] = await Promise.all([
          listPresetsAction({}),
          listCodexEntriesAction({ workId }),
        ]);
        if (presetsResult.success) {
          setPresets(presetsResult.data.presets);
        }
        if (entriesResult.success) {
          setAllEntries(entriesResult.data.entries);
        }
      } catch (error) {
        logger.warn("codex_new_entry_page.relationships_preload_failed", { workId }, error);
      }
    }
    void fetchData();
  }, [workId]);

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
      setPendingLinks([]);
      setShowLinkForm(false);
    } else {
      router.push(`/codex/${workId}`);
    }
  }, [selectedCategory, router, workId]);

  const handleSubmit = useCallback(async () => {
    if (!selectedCategory || !entryName.trim() || creating) return;

    setCreating(true);
    try {
      const attributes: Record<string, unknown> = {};

      if (selectedTemplate?.defaults.grade) {
        attributes.grade = selectedTemplate.defaults.grade;
      }
      if (selectedTemplate?.defaults.attributes) {
        Object.assign(attributes, selectedTemplate.defaults.attributes);
      }

      const actionResult = await createCodexEntryAction({
        workId,
        category: selectedCategory,
        name: entryName.trim(),
        status: selectedTemplate?.defaults.status ?? "draft",
        attributes: Object.keys(attributes).length > 0 ? attributes : undefined,
      });

      if (!actionResult.success) {
        setCreating(false);
        const errorCode = actionResult.error.code;
        if (errorCode === "PLAN_LIMIT_EXCEEDED") {
          addToast("플랜 한도에 도달했습니다.", "error");
        } else {
          addToast(actionResult.error.message, "error");
        }
        return;
      }

      const newEntryId = actionResult.data.entry.id;

      // Create pending links in parallel — count failures to warn the user.
      if (pendingLinks.length > 0) {
        try {
          const linkResults = await Promise.all(
            pendingLinks.map((link) =>
              createEntryLinkAction({
                workId,
                fromEntryId: newEntryId,
                toEntryId: link.toEntryId,
                presetId: link.presetId,
                meta: link.meta,
                note: link.note,
                startEpisode: link.startEpisode,
                endEpisode: link.endEpisode,
              }),
            ),
          );
          const failedCount = linkResults.filter((r) => !r.success).length;
          if (failedCount > 0) {
            addToast(`관계 ${failedCount}개를 추가하지 못했습니다.`, "error");
          }
        } catch (error) {
          logger.warn(
            "codex_new_entry_page.pending_links_create_failed",
            { workId, pendingLinksCount: pendingLinks.length },
            error,
          );
          addToast("관계를 추가하지 못했습니다.", "error");
        }
      }

      addToast("설정이 생성되었습니다.", "success");
      router.push(`/codex/${workId}/${newEntryId}`);
    } catch (error) {
      logger.error(
        "codex_new_entry_page.submit_failed",
        { workId, category: selectedCategory },
        error,
      );
      setCreating(false);
      addToast("설정 생성 중 오류가 발생했습니다.", "error");
    }
  }, [selectedCategory, entryName, creating, selectedTemplate, workId, pendingLinks, router, addToast]);

  const handleAddPendingLink = useCallback(
    (formData: {
      presetId: string;
      toEntryId: string;
      meta: Record<string, unknown>;
      note?: string;
      startEpisode?: number;
      endEpisode?: number;
    }) => {
      setPendingLinks((prev) => [...prev, formData]);
      setShowLinkForm(false);
    },
    [],
  );

  const handleRemovePendingLink = useCallback((index: number) => {
    setPendingLinks((prev) => prev.filter((_, i) => i !== index));
  }, []);

  const templates = selectedCategory ? (CATEGORY_TEMPLATES[selectedCategory] ?? []) : [];

  // Resolve display info for pending links
  const resolvedPendingLinks = pendingLinks.map((link) => {
    const preset = presets.find((p) => p.id === link.presetId);
    const targetEntry = allEntries.find((e) => e.id === link.toEntryId);
    return {
      presetLabel: preset?.label ?? "알 수 없음",
      targetName: targetEntry?.name ?? "알 수 없음",
      targetCategory: targetEntry?.category,
    };
  });

  return (
    <main className="flex flex-1 flex-col overflow-y-auto">
      <div className="mx-auto w-full max-w-2xl px-6 py-10">
        {/* Header */}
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

        {/* Creating spinner */}
        {creating ? (
          <div className="flex flex-col items-center gap-3 py-16 text-ink-muted">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-ink-muted border-t-coral" />
            <p className="text-sm">설정을 생성하는 중...</p>
          </div>
        ) : !selectedCategory ? (
          /* Step 1: Category selection */
          <div>
            <p className="mb-4 text-sm text-ink-muted">카테고리를 선택해주세요.</p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {CATEGORIES.map((cat) => (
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
          /* Step 2: Name + template + relationships + submit */
          <div className="space-y-5">
            {/* Name input */}
            <div>
              <label htmlFor="entry-name" className="mb-1.5 block text-sm font-medium text-ink-light">
                이름
              </label>
              <input
                id="entry-name"
                ref={nameInputRef}
                type="text"
                value={entryName}
                onChange={(e) => setEntryName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !showLinkForm) {
                    e.preventDefault();
                    handleSubmit();
                  }
                }}
                placeholder={`${getCategoryLabel(selectedCategory)} 이름을 입력하세요...`}
                className="w-full rounded-lg border border-border bg-surface px-4 py-3 text-lg text-ink placeholder:text-ink-muted focus:border-coral focus:outline-none focus:ring-2 focus:ring-coral/20"
              />
            </div>

            {/* Template selector (collapsible) */}
            {templates.length > 0 && (
              <div>
                <button
                  type="button"
                  onClick={() => setShowTemplates(!showTemplates)}
                  className="text-sm text-ink-muted transition-colors hover:text-ink"
                >
                  템플릿 선택 (선택사항) {showTemplates ? "▾" : "▸"}
                </button>
                {showTemplates && (
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => setSelectedTemplate(null)}
                      className={cn(
                        "rounded-lg border p-3 text-left text-sm transition-colors",
                        selectedTemplate === null
                          ? "border-coral bg-coral-light/50"
                          : "border-border hover:border-coral/50",
                      )}
                    >
                      <span className="font-medium text-ink">빈 항목</span>
                      <p className="text-xs text-ink-muted">빈 상태로 시작합니다</p>
                    </button>
                    {templates.map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => setSelectedTemplate(tpl)}
                        className={cn(
                          "rounded-lg border p-3 text-left text-sm transition-colors",
                          selectedTemplate?.id === tpl.id
                            ? "border-coral bg-coral-light/50"
                            : "border-border hover:border-coral/50",
                        )}
                      >
                        <span className="font-medium text-ink">{tpl.label}</span>
                        <p className="text-xs text-ink-muted">{tpl.description}</p>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Relationships section (optional) */}
            {presets.length > 0 && (
              <div className="rounded-lg border border-border p-4">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-sm font-medium text-ink">
                    관계 (선택)
                    {pendingLinks.length > 0 && (
                      <span className="ml-1.5 rounded-full bg-bg-alt px-2 py-0.5 text-xs font-normal text-ink-muted">
                        {pendingLinks.length}
                      </span>
                    )}
                  </h3>
                </div>

                {/* Pending links list */}
                {resolvedPendingLinks.length > 0 && (
                  <div className="mb-3 space-y-1.5">
                    {resolvedPendingLinks.map((resolved, index) => (
                      <div
                        key={index}
                        className="group flex items-center gap-2 rounded-lg bg-bg-alt px-3 py-2 text-sm"
                      >
                        {resolved.targetCategory && (
                          <CategoryIcon category={resolved.targetCategory} size={14} />
                        )}
                        <span className="text-[10px] font-medium text-ink-muted">
                          {resolved.presetLabel}
                        </span>
                        <span className="font-medium text-ink">{resolved.targetName}</span>
                        <button
                          type="button"
                          onClick={() => handleRemovePendingLink(index)}
                          className="ml-auto rounded p-0.5 text-ink-muted opacity-0 transition-opacity hover:text-error group-hover:opacity-100"
                          aria-label="관계 제거"
                        >
                          <X size={12} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {/* Link form or add button */}
                {showLinkForm && selectedCategory ? (
                  <EntryLinkForm
                    mode="create"
                    currentEntryCategory={selectedCategory}
                    presets={presets}
                    availableEntries={allEntries}
                    onSubmit={handleAddPendingLink}
                    onCancel={() => setShowLinkForm(false)}
                    onQuickCreate={(targetCat) => {
                      setQuickCreateCategory(targetCat);
                      setQuickCreateOpen(true);
                    }}
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowLinkForm(true)}
                    className="flex w-full items-center justify-center gap-1.5 rounded-md border border-dashed border-border py-2.5 text-xs text-ink-muted transition-colors hover:border-coral hover:text-coral"
                  >
                    <Plus size={14} />
                    관계 추가
                  </button>
                )}
              </div>
            )}

            {/* Submit */}
            <div className="flex items-center justify-between pt-2">
              <span className="text-xs text-ink-muted">
                {pendingLinks.length > 0
                  ? `관계 ${pendingLinks.length}개와 함께 등록`
                  : "Enter로 등록"}
              </span>
              <Button
                variant="coral"
                size="lg"
                onClick={handleSubmit}
                disabled={!entryName.trim() || creating}
              >
                등록하기
              </Button>
            </div>
          </div>
        )}
      </div>

      <QuickCreateModal
        open={quickCreateOpen}
        onClose={() => {
          setQuickCreateOpen(false);
          setQuickCreateCategory(null);
        }}
        workId={workId}
        defaultCategory={quickCreateCategory ?? undefined}
        onCreated={(newEntry) => {
          setAllEntries((prev) => [newEntry, ...prev]);
        }}
      />
    </main>
  );
}

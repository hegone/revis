"use client";

import { useState, useCallback, useRef, useEffect, useMemo, type Dispatch, type SetStateAction } from "react";
import { Plus, X } from "lucide-react";
import type { CodexCategory, CodexEntry, RelationPresetKey } from "@/core/types/codex";
import { Modal } from "@/core/ui/modal";
import { Button } from "@/core/ui/button";
import { logger } from "@/core/utils/logger";
import { CategoryIcon, getCategoryLabel } from "@/features/codex/ui/components/category-icon";
import { EntryLinkForm } from "@/features/codex/ui/components/entry-link-form";
import { RELATION_PRESETS } from "@/features/codex/relations/relation-presets";
import { quickCreateEntryAction, createEntryLinkAction, listCodexEntriesAction } from "@/features/codex/actions";
import { useToast } from "@/core/ui/toast";
import { cn } from "@/core/utils/cn";
import { useRouter } from "next/navigation";

interface QuickCreateModalProps {
  open: boolean;
  onClose: () => void;
  workId: string;
  redirectOnCreated?: boolean;
  initialCategory?: CodexCategory;
  initialName?: string;
  allowedCategories?: CodexCategory[];
  onCreated: (entry: CodexEntry) => void;
  /** Center modal relative to editor writing area (uses CSS var offsets). */
  editorCentered?: boolean;
  /** When true, hides the relations section and prevents further nesting. */
  nested?: boolean;
}

const CATEGORIES: CodexCategory[] = [
  "character", "place", "item", "skill", "organization", "event",
  "faction", "race", "rule", "timeline", "quest", "title",
];

type PendingLink = {
  presetKey: RelationPresetKey;
  toEntryId: string;
  properties: Record<string, unknown>;
  description?: string;
  startEpisode?: number;
  endEpisode?: number;
};

type AvailableEntry = {
  id: string;
  name: string;
  category: CodexCategory;
};

interface QuickCreateModalContentProps extends QuickCreateModalProps {
  availableEntries: AvailableEntry[];
  setAvailableEntries: Dispatch<SetStateAction<AvailableEntry[]>>;
}

export function QuickCreateModal({
  ...props
}: QuickCreateModalProps) {
  const { open, nested = false, workId } = props;
  const [availableEntries, setAvailableEntries] = useState<AvailableEntry[]>([]);

  // Keep entry options cached across open/close so relation form can render immediately on reopen.
  useEffect(() => {
    if (!open || nested) return;
    listCodexEntriesAction({ workId }).then((entriesResult) => {
      if (entriesResult.success) setAvailableEntries(entriesResult.data.entries);
    }).catch((error) => {
      logger.warn("quick_create_modal.load_entries_failed", { workId }, error);
    });
  }, [open, nested, workId]);

  return (
    <QuickCreateModalContent
      key={props.open ? "open" : "closed"}
      availableEntries={availableEntries}
      setAvailableEntries={setAvailableEntries}
      {...props}
    />
  );
}

function QuickCreateModalContent({
  open,
  onClose,
  workId,
  redirectOnCreated = false,
  initialCategory,
  initialName,
  allowedCategories,
  onCreated,
  editorCentered = false,
  nested = false,
  availableEntries,
  setAvailableEntries,
}: QuickCreateModalContentProps) {
  const router = useRouter();
  const { addToast } = useToast();
  const nameInputRef = useRef<HTMLInputElement>(null);
  const descriptionRef = useRef<HTMLTextAreaElement>(null);

  const [userSelectedCategory, setUserSelectedCategory] = useState<CodexCategory | null>(null);
  const [entryName, setEntryName] = useState(initialName ?? "");
  const [description, setDescription] = useState("");
  const [creating, setCreating] = useState(false);

  // Relations state
  const [pendingLinks, setPendingLinks] = useState<PendingLink[]>([]);
  const [showLinkForm, setShowLinkForm] = useState(false);
  const [preselectedToEntryId, setPreselectedToEntryId] = useState<string | null>(null);

  // Nested QuickCreate (for EntryLinkForm "새로 만들기")
  const [nestedCreateOpen, setNestedCreateOpen] = useState(false);
  const [nestedCreateCategory, setNestedCreateCategory] = useState<CodexCategory | undefined>();
  const [nestedCreateAllowedCategories, setNestedCreateAllowedCategories] = useState<CodexCategory[] | undefined>();

  const presets = useMemo(() => [...RELATION_PRESETS], []);

  const presetByKey = useMemo(
    () => new Map(presets.map((p) => [p.key, p] as const)),
    [presets],
  );

  const selectableCategories = useMemo(() => {
    const allowed = allowedCategories && allowedCategories.length > 0 ? allowedCategories : CATEGORIES;
    const allowedSet = new Set<CodexCategory>(allowed);
    if (initialCategory) allowedSet.add(initialCategory);
    return CATEGORIES.filter((category) => allowedSet.has(category));
  }, [allowedCategories, initialCategory]);

  const selectedCategory = initialCategory ?? userSelectedCategory;

  // Focus name input when step 2 appears
  useEffect(() => {
    if (selectedCategory && nameInputRef.current) {
      nameInputRef.current.focus();
    }
  }, [selectedCategory]);

  const resetState = useCallback(() => {
    setUserSelectedCategory(null);
    setEntryName(initialName ?? "");
    setDescription("");
    setCreating(false);
    setPendingLinks([]);
    setShowLinkForm(false);
    setPreselectedToEntryId(null);
  }, [initialName]);

  const handleClose = useCallback(() => {
    resetState();
    onClose();
  }, [resetState, onClose]);

  const handleSubmit = useCallback(async () => {
    if (!selectedCategory || !entryName.trim() || creating) return;

    setCreating(true);

    try {
      const trimmedDescription = description.trim();
      const actionResult = await quickCreateEntryAction({
        workId,
        category: selectedCategory,
        name: entryName.trim(),
        ...(trimmedDescription ? { description: trimmedDescription } : {}),
      });

      if (actionResult.success) {
        const createdEntry = actionResult.data.entry;

        // Best-effort link creation for pending relations
        if (pendingLinks.length > 0) {
          try {
            const linkResults = await Promise.all(
              pendingLinks.map((link) =>
                createEntryLinkAction({
                  workId,
                  fromEntryId: createdEntry.id,
                  toEntryId: link.toEntryId,
                  presetKey: link.presetKey,
                  properties: link.properties,
                  description: link.description,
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
              "codex_quick_create_modal.pending_links_create_failed",
              { workId, pendingLinksCount: pendingLinks.length },
              error,
            );
            addToast("관계를 추가하지 못했습니다.", "error");
          }
        }

        window.dispatchEvent(
          new CustomEvent("codex-entry-created", { detail: { entry: createdEntry } }),
        );
        onCreated(createdEntry);
        addToast("설정이 생성되었습니다.", "success");
        handleClose();
        if (redirectOnCreated) {
          router.push(`/codex/${workId}/${createdEntry.id}`);
        }
      } else {
        setCreating(false);
        const errorCode = actionResult.error.code;
        if (errorCode === "PLAN_LIMIT_EXCEEDED") {
          addToast("플랜 한도에 도달했습니다.", "error");
        } else {
          addToast(actionResult.error.message, "error");
        }
      }
    } catch (error) {
      setCreating(false);
      logger.error(
        "codex_quick_create_modal.submit_failed",
        { workId, category: selectedCategory },
        error,
      );
      addToast("설정 생성 중 오류가 발생했습니다.", "error");
    }
  }, [selectedCategory, entryName, description, creating, workId, pendingLinks, onCreated, addToast, handleClose, redirectOnCreated, router]);

  const handleAddPendingLink = useCallback(
    (formData: PendingLink) => {
      setPendingLinks((prev) => [...prev, formData]);
      setShowLinkForm(false);
      setPreselectedToEntryId(null);
    },
    [],
  );

  const handleRemovePendingLink = useCallback((index: number) => {
    setPendingLinks((prev) => prev.filter((_, i) => i !== index));
  }, []);

  const handleNestedQuickCreate = useCallback((options?: {
    initialCategory?: CodexCategory;
    allowedCategories?: CodexCategory[];
  }) => {
    setNestedCreateCategory(options?.initialCategory);
    setNestedCreateAllowedCategories(options?.allowedCategories);
    setNestedCreateOpen(true);
  }, []);

  const resolvedPendingLinks = pendingLinks.map((link) => {
    const preset = presetByKey.get(link.presetKey);
    const targetEntry = availableEntries.find((e) => e.id === link.toEntryId);
    return {
      presetLabel: preset?.label ?? link.presetKey,
      targetName: targetEntry?.name ?? "알 수 없음",
      targetCategory: targetEntry?.category,
    };
  });

  return (
    <Modal open={open} onClose={handleClose} maxWidth="xl" ariaLabel="새 설정 등록" editorCentered={editorCentered}>
      {/* Header */}
      <div className="px-6 pt-6 pb-4">
        <h2 className="text-xl font-bold text-ink">새 설정 등록</h2>
      </div>

      {!selectedCategory ? (
        /* Step 1: Category selection */
        <div className="grid grid-cols-4 gap-3 px-6 pb-6">
          {selectableCategories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setUserSelectedCategory(cat)}
              className={cn(
                "flex flex-col items-center gap-2 rounded-xl border border-border p-4 transition-all duration-200",
                "hover:border-coral hover:bg-coral-light/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/50 focus-visible:ring-offset-2",
              )}
            >
              <CategoryIcon category={cat} size={28} showBackground />
              <span className="text-sm font-medium text-ink">{getCategoryLabel(cat)}</span>
            </button>
          ))}
        </div>
      ) : (
        /* Step 2: Name + submit */
        <div className="space-y-4 px-6 pb-6">
          {/* Selected category chip — when initialCategory is set, skip category change */}
          {initialCategory ? (
            <div className="inline-flex items-center gap-1.5 rounded-lg bg-bg-alt px-3 py-1.5 text-sm font-medium text-ink">
              <CategoryIcon category={selectedCategory} size={16} showBackground />
              {getCategoryLabel(selectedCategory)}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setUserSelectedCategory(null)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-bg-alt px-3 py-1.5 text-sm font-medium text-ink transition-colors hover:bg-bg-alt/80"
            >
              <CategoryIcon category={selectedCategory} size={16} showBackground />
              {getCategoryLabel(selectedCategory)}
              <span className="ml-1 text-xs text-ink-muted">변경</span>
            </button>
          )}

          {/* Name input */}
          <input
            ref={nameInputRef}
            type="text"
            value={entryName}
            onChange={(e) => setEntryName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleSubmit();
              }
            }}
            placeholder={`${getCategoryLabel(selectedCategory)} 이름을 입력하세요...`}
            className="w-full rounded-lg border border-border bg-surface px-4 py-3 text-lg text-ink placeholder:text-ink-muted focus:border-coral focus:outline-none focus:ring-2 focus:ring-coral/20"
          />

          {/* Description textarea */}
          <textarea
            ref={descriptionRef}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="설명 (선택사항)"
            rows={3}
            className="w-full resize-none rounded-lg border border-border bg-surface px-4 py-3 text-sm text-ink placeholder:text-ink-muted focus:border-coral focus:outline-none focus:ring-2 focus:ring-coral/20"
          />

          {/* 관계 (선택) — hidden in nested mode to prevent recursive nesting */}
          {!nested && (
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
                        onClick={() => handleRemovePendingLink(idx)}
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
                  bare
                  currentEntryCategory={selectedCategory}
                  presets={presets}
                  availableEntries={availableEntries}
                  preselectedToEntryId={preselectedToEntryId}
                  onSubmit={(formData) => handleAddPendingLink(formData)}
                  onCancel={() => setShowLinkForm(false)}
                  onQuickCreate={handleNestedQuickCreate}
                />
              )}
            </div>
          )}

          {/* Submit */}
          <div className="flex items-center justify-between">
            <span className="text-xs text-ink-muted">Enter로 등록</span>
            <Button
              variant="coral"
              size="lg"
              onClick={handleSubmit}
              disabled={!entryName.trim() || creating}
            >
              {creating ? "생성 중..." : "등록하기"}
            </Button>
          </div>
        </div>
      )}

      {/* Nested QuickCreate for EntryLinkForm "새로 만들기" — one level only */}
      {!nested && (
        <QuickCreateModal
          open={nestedCreateOpen}
          onClose={() => setNestedCreateOpen(false)}
          workId={workId}
          initialCategory={nestedCreateCategory}
          allowedCategories={nestedCreateAllowedCategories}
          editorCentered={editorCentered}
          nested
          onCreated={(newEntry) => {
            setAvailableEntries((prev) => [newEntry, ...prev]);
            setPreselectedToEntryId(newEntry.id);
          }}
        />
      )}
    </Modal>
  );
}

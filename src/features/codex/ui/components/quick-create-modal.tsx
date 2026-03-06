"use client";

import {
  useState,
  useCallback,
  useRef,
  useEffect,
  useMemo,
  type Dispatch,
  type SetStateAction,
} from "react";
import { Plus, X } from "lucide-react";
import type { CodexCategory, CodexEntry } from "@/core/types/codex";
import { dispatchEditorCodexEvent } from "@/core/hooks/editor-codex-events";
import { Modal } from "@/core/ui/modal";
import { Button } from "@/core/ui/button";
import { CategoryIcon, getCategoryLabel } from "@/features/codex/ui/components/category-icon";
import { EntryLinkForm } from "@/features/codex/ui/components/entry-link-form";
import { RELATION_PRESETS } from "@/features/codex/relations/relation-presets";
import { quickCreateEntryAction } from "@/features/codex/actions";
import { useToast } from "@/core/ui/toast";
import { cn } from "@/core/utils/cn";
import { useRouter } from "next/navigation";
import { CATEGORY_GROUPS, CATEGORY_HINT } from "@/features/codex/ui/codex-constants";
import {
  CODEX_ENTRY_CREATION_CATEGORIES,
  type CodexEntryCreationAvailableEntry,
  useCodexEntryCreationFlow,
} from "@/features/codex/ui/hooks/use-codex-entry-creation-flow";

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

interface QuickCreateModalContentProps extends QuickCreateModalProps {
  availableEntries: CodexEntryCreationAvailableEntry[];
  setAvailableEntries: Dispatch<SetStateAction<CodexEntryCreationAvailableEntry[]>>;
}

export function QuickCreateModal({
  ...props
}: QuickCreateModalProps) {
  const [availableEntries, setAvailableEntries] = useState<
    CodexEntryCreationAvailableEntry[]
  >([]);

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

  const presets = useMemo(() => [...RELATION_PRESETS], []);
  const {
    creating,
    showLinkForm,
    preselectedToEntryId,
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
    actionContext: "codex_quick_create_modal",
    createEntryAction: quickCreateEntryAction,
    availableEntries,
    setAvailableEntries,
  });

  const selectableCategories = useMemo(() => {
    const allowed =
      allowedCategories && allowedCategories.length > 0
        ? allowedCategories
        : CODEX_ENTRY_CREATION_CATEGORIES;
    const allowedSet = new Set<CodexCategory>(allowed);
    if (initialCategory) allowedSet.add(initialCategory);
    return CODEX_ENTRY_CREATION_CATEGORIES.filter((category) =>
      allowedSet.has(category),
    );
  }, [allowedCategories, initialCategory]);

  const selectableCategoriesSet = useMemo(
    () => new Set(selectableCategories),
    [selectableCategories],
  );

  const selectedCategory = initialCategory ?? userSelectedCategory;

  // Keep entry options cached across open/close so relation form can render immediately on reopen.
  useEffect(() => {
    if (!open || nested) return;
    void loadAvailableEntries();
  }, [loadAvailableEntries, nested, open]);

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
    resetPendingLinkDrafts();
  }, [initialName, resetPendingLinkDrafts]);

  const handleClose = useCallback(() => {
    resetState();
    onClose();
  }, [resetState, onClose]);

  const handleSubmit = useCallback(async () => {
    await submitEntryCreation({
      selectedCategory,
      entryName,
      description,
      onCreated: async (createdEntry) => {
        dispatchEditorCodexEvent("entryCreated", { entry: createdEntry });
        onCreated(createdEntry);
        handleClose();
        if (redirectOnCreated) {
          router.push(`/codex/${workId}/${createdEntry.id}`);
        }
      },
    });
  }, [
    description,
    entryName,
    handleClose,
    onCreated,
    redirectOnCreated,
    router,
    selectedCategory,
    submitEntryCreation,
    workId,
  ]);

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

  return (
    <Modal open={open} onClose={handleClose} maxWidth="xl" ariaLabel="새 설정 등록" editorCentered={editorCentered}>
      {/* Header */}
      <div className="px-6 pt-6 pb-4">
        <h2 className="text-xl font-bold text-ink">새 설정 등록</h2>
      </div>

      {!selectedCategory ? (
        /* Step 1: Category selection with grouping */
        <div className="space-y-5 px-6 pb-6">
          {CATEGORY_GROUPS.map((group) => {
            const groupCats = group.categories.filter((cat) => selectableCategoriesSet.has(cat));
            if (groupCats.length === 0) return null;
            return (
              <div key={group.label}>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  {group.label}
                </h3>
                <div className="grid grid-cols-4 gap-3">
                  {groupCats.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setUserSelectedCategory(cat)}
                      className={cn(
                        "flex flex-col items-center gap-2 rounded-xl border border-border px-3 py-4 transition-all duration-200",
                        "hover:border-coral hover:bg-coral-light/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/50 focus-visible:ring-offset-2",
                      )}
                    >
                      <CategoryIcon category={cat} size={28} showBackground />
                      <span className="text-sm font-medium text-ink">{getCategoryLabel(cat)}</span>
                      <span className="text-[11px] leading-tight text-ink-muted">{CATEGORY_HINT[cat]}</span>
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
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
                  bare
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

    </Modal>
  );
}

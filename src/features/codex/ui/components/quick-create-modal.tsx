"use client";

import { useState, useCallback, useRef, useEffect, useMemo } from "react";
import type { CodexCategory, CodexEntry } from "@/core/types/codex";
import { Modal } from "@/core/ui/modal";
import { Button } from "@/core/ui/button";
import { logger } from "@/core/utils/logger";
import { CategoryIcon, getCategoryLabel } from "@/features/codex/ui/components/category-icon";
import { quickCreateEntryAction } from "@/features/codex/actions";
import { useToast } from "@/core/ui/toast";
import { cn } from "@/core/utils/cn";
import { useRouter } from "next/navigation";

interface QuickCreateModalProps {
  open: boolean;
  onClose: () => void;
  workId: string;
  redirectOnCreated?: boolean;
  initialCategory?: CodexCategory;
  allowedCategories?: CodexCategory[];
  onCreated: (entry: CodexEntry) => void;
}

const CATEGORIES: CodexCategory[] = [
  "character", "place", "item", "skill", "organization", "event",
  "faction", "race", "rule", "timeline", "quest", "title",
];

export function QuickCreateModal({
  open,
  onClose,
  workId,
  redirectOnCreated = false,
  initialCategory,
  allowedCategories,
  onCreated,
}: QuickCreateModalProps) {
  const router = useRouter();
  const { addToast } = useToast();
  const nameInputRef = useRef<HTMLInputElement>(null);

  const [userSelectedCategory, setUserSelectedCategory] = useState<CodexCategory | null>(null);
  const [entryName, setEntryName] = useState("");
  const [creating, setCreating] = useState(false);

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
    setEntryName("");
    setCreating(false);
  }, []);

  const handleClose = useCallback(() => {
    resetState();
    onClose();
  }, [resetState, onClose]);

  const handleSubmit = useCallback(async () => {
    if (!selectedCategory || !entryName.trim() || creating) return;

    setCreating(true);

    try {
      const actionResult = await quickCreateEntryAction({
        workId,
        category: selectedCategory,
        name: entryName.trim(),
      });

      if (actionResult.success) {
        const createdEntry = actionResult.data.entry;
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
  }, [selectedCategory, entryName, creating, workId, onCreated, addToast, handleClose, redirectOnCreated, router]);

  return (
    <Modal open={open} onClose={handleClose} maxWidth="xl" ariaLabel="새 설정 등록">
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

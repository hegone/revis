"use client";

import { useState, useCallback } from "react";
import { useRouter, useParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import type { CodexCategory } from "@/core/types/codex";
import type { CodexTemplate } from "@/features/codex/ui/codex-constants";
import { CategoryPicker } from "@/features/codex/ui/components/category-picker";
import { TemplatePicker } from "@/features/codex/ui/components/template-picker";
import { CategoryIcon, getCategoryLabel } from "@/features/codex/ui/components/category-icon";
import { createCodexEntryAction } from "@/features/codex/actions";
import { useToast } from "@/core/ui/toast";

export default function NewCodexEntryPage() {
  const router = useRouter();
  const { workId } = useParams<{ workId: string }>();
  const { addToast } = useToast();

  const [selectedCategory, setSelectedCategory] = useState<CodexCategory | null>(null);
  const [creating, setCreating] = useState(false);

  const handleCategorySelect = useCallback((category: CodexCategory) => {
    setSelectedCategory(category);
  }, []);

  const handleBack = useCallback(() => {
    if (selectedCategory) {
      setSelectedCategory(null);
    } else {
      router.push(`/codex/${workId}`);
    }
  }, [selectedCategory, router, workId]);

  const handleTemplateSelect = useCallback(
    async (template: CodexTemplate | null) => {
      if (!selectedCategory || creating) return;

      setCreating(true);

      const entryName = `새 ${getCategoryLabel(selectedCategory)}`;
      const attributes: Record<string, unknown> = {};

      if (template?.defaults.grade) {
        attributes.grade = template.defaults.grade;
      }
      if (template?.defaults.attributes) {
        Object.assign(attributes, template.defaults.attributes);
      }

      const actionResult = await createCodexEntryAction({
        workId,
        category: selectedCategory,
        name: entryName,
        status: template?.defaults.status ?? "draft",
        attributes: Object.keys(attributes).length > 0 ? attributes : undefined,
      });

      if (actionResult.success) {
        addToast("설정이 생성되었습니다.", "success");
        router.push(`/codex/${workId}/${actionResult.data.entry.id}`);
      } else {
        setCreating(false);
        const errorCode = actionResult.error.code;
        if (errorCode === "PLAN_LIMIT_EXCEEDED") {
          addToast("플랜 한도에 도달했습니다. 업그레이드를 고려해주세요.", "error");
        } else {
          addToast(actionResult.error.message, "error");
        }
      }
    },
    [selectedCategory, creating, workId, router, addToast],
  );

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      {/* Header */}
      <div className="mb-8 flex items-center gap-3">
        <button
          type="button"
          onClick={handleBack}
          className="rounded-md p-1.5 text-ink-muted transition-colors hover:bg-bg-alt hover:text-ink"
        >
          <ArrowLeft size={18} />
        </button>
        {selectedCategory ? (
          <div className="flex items-center gap-2">
            <CategoryIcon category={selectedCategory} size={18} showBackground />
            <h1 className="text-lg font-bold text-ink">
              {getCategoryLabel(selectedCategory)} 등록
            </h1>
          </div>
        ) : (
          <h1 className="text-lg font-bold text-ink">새 설정 등록</h1>
        )}
      </div>

      {/* Content */}
      {creating ? (
        <div className="flex flex-col items-center gap-3 py-12 text-ink-muted">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-ink-muted border-t-coral" />
          <p className="text-sm">설정을 생성하는 중...</p>
        </div>
      ) : selectedCategory ? (
        <TemplatePicker
          category={selectedCategory}
          onSelect={handleTemplateSelect}
        />
      ) : (
        <div>
          <p className="mb-4 text-sm text-ink-muted">카테고리를 선택해주세요.</p>
          <CategoryPicker onSelect={handleCategorySelect} />
        </div>
      )}
    </div>
  );
}

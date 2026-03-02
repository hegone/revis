"use client";

import { FileText, Sparkles } from "lucide-react";
import type { CodexCategory } from "@/core/types/codex";
import type { CodexTemplate } from "@/features/codex/ui/codex-constants";
import { CATEGORY_TEMPLATES } from "@/features/codex/ui/codex-constants";
import { getCategoryLabel } from "@/features/codex/ui/components/category-icon";
import { cn } from "@/core/utils/cn";

interface TemplatePickerProps {
  category: CodexCategory;
  onSelect: (template: CodexTemplate | null) => void;
}

export function TemplatePicker({ category, onSelect }: TemplatePickerProps) {
  const templates = CATEGORY_TEMPLATES[category] ?? [];

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium text-ink-muted">
        {getCategoryLabel(category)} 템플릿 선택
      </p>
      <div className="grid gap-2 sm:grid-cols-2">
        {/* Blank entry option */}
        <button
          type="button"
          onClick={() => onSelect(null)}
          className={cn(
            "flex items-center gap-3 rounded-xl border border-border bg-surface p-4 text-left transition-all",
            "hover:border-coral hover:shadow-sm",
          )}
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-bg-alt text-ink-muted">
            <FileText size={18} />
          </span>
          <div>
            <span className="text-sm font-medium text-ink">빈 항목</span>
            <p className="text-xs text-ink-muted">빈 상태로 시작합니다</p>
          </div>
        </button>

        {/* Category-specific templates */}
        {templates.map((tpl) => (
          <button
            key={tpl.id}
            type="button"
            onClick={() => onSelect(tpl)}
            className={cn(
              "flex items-center gap-3 rounded-xl border border-border bg-surface p-4 text-left transition-all",
              "hover:border-coral hover:shadow-sm",
            )}
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-coral-light text-coral">
              <Sparkles size={18} />
            </span>
            <div>
              <span className="text-sm font-medium text-ink">{tpl.label}</span>
              <p className="text-xs text-ink-muted">{tpl.description}</p>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

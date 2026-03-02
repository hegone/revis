"use client";

import type { CodexCategory } from "@/core/types/codex";
import { CategoryIcon, getCategoryLabel } from "@/features/codex/ui/components/category-icon";

interface CategoryPickerProps {
  onSelect: (category: CodexCategory) => void;
}

const CATEGORIES: CodexCategory[] = [
  "character", "place", "item", "skill", "organization", "event", "custom",
];

export function CategoryPicker({ onSelect }: CategoryPickerProps) {
  return (
    <div className="grid grid-cols-4 gap-2 p-3 sm:grid-cols-7">
      {CATEGORIES.map((cat) => (
        <button
          key={cat}
          type="button"
          onClick={() => onSelect(cat)}
          className="flex flex-col items-center gap-1.5 rounded-lg p-2 text-ink-muted transition-colors hover:bg-bg-alt hover:text-ink"
        >
          <CategoryIcon category={cat} size={20} showBackground />
          <span className="text-[10px] font-medium">{getCategoryLabel(cat)}</span>
        </button>
      ))}
    </div>
  );
}

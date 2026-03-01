"use client";

import type { WorkStatus } from "@/core/types/work";

export type StatusFilter = "all" | Exclude<WorkStatus, "archived">;

interface StatusFilterTabsProps {
  activeFilter: StatusFilter;
  onFilterChange: (filter: StatusFilter) => void;
  counts: Record<StatusFilter, number>;
}

const TABS: { key: StatusFilter; label: string }[] = [
  { key: "all", label: "전체" },
  { key: "active", label: "집필중" },
  { key: "completed", label: "완결" },
  { key: "hiatus", label: "휴재" },
];

export function StatusFilterTabs({
  activeFilter,
  onFilterChange,
  counts,
}: StatusFilterTabsProps) {
  return (
    <div role="tablist" className="flex gap-1 border-b border-border-light">
      {TABS.map(({ key, label }) => {
        const isActive = activeFilter === key;
        return (
          <button
            key={key}
            role="tab"
            aria-selected={isActive}
            onClick={() => onFilterChange(key)}
            className={`relative px-3 py-2 text-sm transition-colors ${
              isActive
                ? "font-semibold text-ink"
                : "font-normal text-ink-muted hover:text-ink-light"
            }`}
          >
            {label} {counts[key]}
            {isActive && (
              <span className="absolute bottom-0 left-0 right-0 h-0.5 rounded-full bg-coral" />
            )}
          </button>
        );
      })}
    </div>
  );
}

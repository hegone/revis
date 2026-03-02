"use client";

import { useRef, useEffect, useCallback } from "react";
import { Search, Plus, Download } from "lucide-react";
import type { CodexStatus } from "@/core/types/codex";
import { Button } from "@/core/ui/button";
import { cn } from "@/core/utils/cn";

type StatusFilterValue = CodexStatus | "all";

interface CodexHeaderProps {
  search: string;
  onSearchChange: (value: string) => void;
  statusFilter: StatusFilterValue;
  onStatusFilterChange: (value: StatusFilterValue) => void;
  epFrom: string;
  epTo: string;
  onEpFromChange: (value: string) => void;
  onEpToChange: (value: string) => void;
  onCreateClick: () => void;
  entryCount: number;
}

const STATUS_OPTIONS: { value: StatusFilterValue; label: string }[] = [
  { value: "all", label: "전체" },
  { value: "confirmed", label: "확정" },
  { value: "draft", label: "초안" },
];

export function CodexHeader({
  search,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  epFrom,
  epTo,
  onEpFromChange,
  onEpToChange,
  onCreateClick,
  entryCount,
}: CodexHeaderProps) {
  const searchInputRef = useRef<HTMLInputElement>(null);

  const handleKeyboardShortcut = useCallback((event: KeyboardEvent) => {
    if ((event.metaKey || event.ctrlKey) && event.key === "k") {
      event.preventDefault();
      searchInputRef.current?.focus();
    }
  }, []);

  useEffect(() => {
    document.addEventListener("keydown", handleKeyboardShortcut);
    return () => document.removeEventListener("keydown", handleKeyboardShortcut);
  }, [handleKeyboardShortcut]);

  const hasEpRange = epFrom !== "" || epTo !== "";

  return (
    <div className="mb-6 space-y-3">
      {/* Top row: title + actions */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-ink">코덱스</h1>
          <p className="mt-0.5 text-xs text-ink-muted">설정 {entryCount}개</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" disabled className="gap-1.5 opacity-50">
            <Download size={14} />
            내보내기
          </Button>
          <Button variant="coral" size="sm" onClick={onCreateClick} className="gap-1.5">
            <Plus size={14} />
            새 설정
          </Button>
        </div>
      </div>

      {/* Search + filters row */}
      <div className="flex flex-wrap items-center gap-2">
        {/* Search bar */}
        <div className="relative flex-1 min-w-[200px]">
          <Search
            size={16}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted"
          />
          <input
            ref={searchInputRef}
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="설정 검색… (⌘K)"
            className="h-9 w-full rounded-lg border border-border bg-surface pl-9 pr-3 text-sm text-ink placeholder:text-ink-muted focus:border-coral focus:outline-none focus:ring-2 focus:ring-coral/20"
          />
        </div>

        {/* Episode range filter */}
        <div
          className={cn(
            "flex items-center gap-1 rounded-lg border px-2 py-1 text-sm",
            hasEpRange ? "border-coral bg-coral-light" : "border-border bg-surface",
          )}
        >
          <span className="text-xs text-ink-muted">회차</span>
          <input
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            value={epFrom}
            onChange={(e) => onEpFromChange(e.target.value.replace(/\D/g, ""))}
            placeholder="시작"
            className="h-7 w-14 rounded border-none bg-transparent text-center text-xs text-ink outline-none placeholder:text-ink-muted"
          />
          <span className="text-ink-muted">–</span>
          <input
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            value={epTo}
            onChange={(e) => onEpToChange(e.target.value.replace(/\D/g, ""))}
            placeholder="끝"
            className="h-7 w-14 rounded border-none bg-transparent text-center text-xs text-ink outline-none placeholder:text-ink-muted"
          />
        </div>

        {/* Status filter segments */}
        <div className="flex rounded-lg border border-border bg-surface p-0.5">
          {STATUS_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => onStatusFilterChange(option.value)}
              className={cn(
                "rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                statusFilter === option.value
                  ? "bg-ink text-white"
                  : "text-ink-muted hover:text-ink",
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

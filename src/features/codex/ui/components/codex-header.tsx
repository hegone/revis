"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { Search, Plus, Download, X, LayoutGrid, List, Table2 } from "lucide-react";
import type { CodexEntry, CodexStatus } from "@/core/types/codex";
import type { CodexTabValue, CodexViewMode } from "@/features/codex/ui/hooks/use-codex-filters";
import { CategoryIcon, getCategoryLabel } from "@/features/codex/ui/components/category-icon";
import { GradeBadge } from "@/features/codex/ui/components/grade-badge";
import { Button } from "@/core/ui/button";
import { cn } from "@/core/utils/cn";

type StatusFilterValue = CodexStatus | "all";

interface CodexHeaderProps {
  search: string;
  onSearchChange: (value: string) => void;
  statusFilter: StatusFilterValue;
  onStatusFilterChange: (value: StatusFilterValue) => void;
  tab: CodexTabValue;
  onTabChange: (value: CodexTabValue) => void;
  viewMode: CodexViewMode;
  onViewModeChange: (value: CodexViewMode) => void;
  showViewToggle: boolean;
  epFrom: string;
  epTo: string;
  onEpFromChange: (value: string) => void;
  onEpToChange: (value: string) => void;
  onCreateClick: () => void;
  entryCount: number;
  matchingEntries: CodexEntry[];
  onQuickSelect: (entry: CodexEntry) => void;
}

const STATUS_OPTIONS: { value: StatusFilterValue; label: string }[] = [
  { value: "all", label: "전체" },
  { value: "confirmed", label: "확정" },
  { value: "draft", label: "초안" },
];

const CODEX_TABS: { value: CodexTabValue; label: string }[] = [
  { value: "all", label: "전체" },
  { value: "characters", label: "인물" },
  { value: "world", label: "세계관" },
];

const MAX_DROPDOWN_ITEMS = 8;

export function CodexHeader({
  search,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  tab,
  onTabChange,
  viewMode,
  onViewModeChange,
  showViewToggle,
  epFrom,
  epTo,
  onEpFromChange,
  onEpToChange,
  onCreateClick,
  entryCount,
  matchingEntries,
  onQuickSelect,
}: CodexHeaderProps) {
  const searchInputRef = useRef<HTMLInputElement>(null);
  const blurTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [showDropdown, setShowDropdown] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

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
  const dropdownVisible = showDropdown && search.trim().length > 0 && matchingEntries.length > 0;
  const dropdownItems = matchingEntries.slice(0, MAX_DROPDOWN_ITEMS);
  // Clamp activeIndex to valid range (entries may shrink as user types)
  const safeActiveIndex = dropdownItems.length > 0
    ? Math.min(activeIndex, dropdownItems.length - 1)
    : 0;

  const handleSearchKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLInputElement>) => {
      if (!dropdownVisible) return;

      if (event.key === "ArrowDown") {
        event.preventDefault();
        setActiveIndex((prev) => Math.min(prev + 1, dropdownItems.length - 1));
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        setActiveIndex((prev) => Math.max(prev - 1, 0));
      } else if (event.key === "Enter") {
        event.preventDefault();
        onQuickSelect(dropdownItems[safeActiveIndex]);
        setShowDropdown(false);
      } else if (event.key === "Escape") {
        setShowDropdown(false);
        searchInputRef.current?.blur();
      }
    },
    [dropdownVisible, dropdownItems, safeActiveIndex, onQuickSelect],
  );

  const handleSearchFocus = useCallback(() => {
    if (blurTimeoutRef.current) {
      clearTimeout(blurTimeoutRef.current);
    }
    setShowDropdown(true);
  }, []);

  const handleSearchBlur = useCallback(() => {
    // Delay to allow click events on dropdown items to fire
    blurTimeoutRef.current = setTimeout(() => {
      setShowDropdown(false);
    }, 150);
  }, []);

  return (
    <div className="mb-6 space-y-3">
      {/* Top row: title + actions */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-ink">코덱스</h1>
          <p className="mt-0.5 text-xs text-ink-muted">설정 {entryCount}개</p>
        </div>
        <div className="flex items-center gap-2">
          {/* View toggle */}
          {showViewToggle && (
            <div className="flex rounded-lg border border-border bg-surface p-0.5">
              <button
                type="button"
                onClick={() => onViewModeChange("grid")}
                aria-label="카드 보기"
                className={cn(
                  "rounded-md p-1.5 transition-colors",
                  viewMode === "grid" ? "bg-coral-light text-coral" : "text-ink-muted hover:text-ink",
                )}
              >
                <LayoutGrid size={14} />
              </button>
              <button
                type="button"
                onClick={() => onViewModeChange("list")}
                aria-label="목록 보기"
                className={cn(
                  "rounded-md p-1.5 transition-colors",
                  viewMode === "list" ? "bg-coral-light text-coral" : "text-ink-muted hover:text-ink",
                )}
              >
                <List size={14} />
              </button>
              <button
                type="button"
                onClick={() => onViewModeChange("table")}
                aria-label="테이블 보기"
                className={cn(
                  "rounded-md p-1.5 transition-colors",
                  viewMode === "table" ? "bg-coral-light text-coral" : "text-ink-muted hover:text-ink",
                )}
              >
                <Table2 size={14} />
              </button>
            </div>
          )}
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

      {/* Tab bar */}
      <div role="tablist" aria-label="코덱스 섹션" className="flex rounded-lg border border-border bg-surface p-0.5">
        {CODEX_TABS.map((t) => (
          <button
            key={t.value}
            role="tab"
            type="button"
            aria-selected={tab === t.value}
            onClick={() => onTabChange(t.value)}
            className={cn(
              "rounded-md px-4 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/50 focus-visible:ring-offset-1",
              tab === t.value
                ? "bg-coral-light text-coral font-bold"
                : "text-ink-muted hover:text-ink",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Search + filters row */}
      <div className="flex flex-wrap items-center gap-2">
        {/* Search bar */}
        <div className="relative flex-1 min-w-[200px]">
          <Search
            size={16}
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted"
          />
          <input
            ref={searchInputRef}
            type="search"
            name="codex-search"
            value={search}
            onChange={(e) => {
              onSearchChange(e.target.value);
              setActiveIndex(0);
            }}
            onFocus={handleSearchFocus}
            onBlur={handleSearchBlur}
            onKeyDown={handleSearchKeyDown}
            placeholder="설정 검색… (⌘K)"
            aria-label="코덱스 설정 검색"
            autoComplete="off"
            role="combobox"
            aria-expanded={dropdownVisible}
            aria-controls="codex-search-listbox"
            aria-activedescendant={dropdownVisible ? `codex-search-option-${safeActiveIndex}` : undefined}
            className="h-9 w-full rounded-lg border border-border bg-surface pl-9 pr-3 text-sm text-ink placeholder:text-ink-muted focus:border-coral focus:outline-none focus:ring-2 focus:ring-coral/20"
          />

          {/* Quick-jump dropdown */}
          {dropdownVisible && (
            <div
              id="codex-search-listbox"
              role="listbox"
              aria-label="검색 결과 바로가기"
              className="absolute left-0 right-0 top-full z-20 mt-1 overflow-hidden rounded-lg border border-border bg-surface shadow-md"
            >
              {dropdownItems.map((entry, idx) => {
                const grade = typeof entry.attributes.grade === "string" ? entry.attributes.grade : undefined;
                return (
                  <button
                    key={entry.id}
                    id={`codex-search-option-${idx}`}
                    type="button"
                    role="option"
                    aria-selected={idx === safeActiveIndex}
                    onClick={() => {
                      onQuickSelect(entry);
                      setShowDropdown(false);
                    }}
                    onMouseEnter={() => setActiveIndex(idx)}
                    className={cn(
                      "flex w-full items-center gap-2 px-3 py-2 text-left text-sm transition-colors",
                      idx === safeActiveIndex ? "bg-bg-alt" : "hover:bg-bg-alt",
                    )}
                  >
                    <CategoryIcon category={entry.category} size={14} />
                    <span className="truncate font-medium text-ink">{entry.name}</span>
                    <GradeBadge grade={grade} />
                    <span className="ml-auto shrink-0 text-xs text-ink-muted">
                      {getCategoryLabel(entry.category)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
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
            name="ep-from"
            value={epFrom}
            onChange={(e) => onEpFromChange(e.target.value.replace(/\D/g, ""))}
            placeholder="시작"
            aria-label="시작 회차"
            autoComplete="off"
            className="h-7 w-14 rounded border-none bg-transparent text-center text-xs text-ink outline-none focus:ring-2 focus:ring-coral/20 focus:rounded placeholder:text-ink-muted"
          />
          <span className="text-ink-muted">–</span>
          <input
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            name="ep-to"
            value={epTo}
            onChange={(e) => onEpToChange(e.target.value.replace(/\D/g, ""))}
            placeholder="끝"
            aria-label="끝 회차"
            autoComplete="off"
            className="h-7 w-14 rounded border-none bg-transparent text-center text-xs text-ink outline-none focus:ring-2 focus:ring-coral/20 focus:rounded placeholder:text-ink-muted"
          />
          {hasEpRange && (
            <button
              type="button"
              onClick={() => {
                onEpFromChange("");
                onEpToChange("");
              }}
              className="ml-0.5 flex h-5 w-5 items-center justify-center rounded-full text-coral hover:bg-coral/20 transition-colors"
              aria-label="회차 범위 초기화"
            >
              <X size={12} />
            </button>
          )}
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
                  ? "bg-coral-light text-coral font-bold"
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

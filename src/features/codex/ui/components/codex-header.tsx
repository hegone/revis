"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { Search, Plus, X, LayoutGrid, List, Table2, BookOpen, ChevronDown } from "lucide-react";
import type { CodexEntry, CodexStatus } from "@/core/types/codex";
import type { CodexViewMode } from "@/features/codex/ui/hooks/use-codex-filters";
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
  viewMode: CodexViewMode;
  onViewModeChange: (value: CodexViewMode) => void;
  showViewToggle: boolean;
  epFrom: string;
  epTo: string;
  onEpFromChange: (value: string) => void;
  onEpToChange: (value: string) => void;
  onCreateClick: () => void;
  matchingEntries: CodexEntry[];
  onQuickSelect: (entry: CodexEntry) => void;
}

const STATUS_OPTIONS: { value: StatusFilterValue; label: string }[] = [
  { value: "all", label: "전체" },
  { value: "confirmed", label: "확정" },
  { value: "draft", label: "초안" },
];


const MAX_DROPDOWN_ITEMS = 8;

export function CodexHeader({
  search,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  viewMode,
  onViewModeChange,
  showViewToggle,
  epFrom,
  epTo,
  onEpFromChange,
  onEpToChange,
  onCreateClick,
  matchingEntries,
  onQuickSelect,
}: CodexHeaderProps) {
  const searchInputRef = useRef<HTMLInputElement>(null);
  const blurTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [showDropdown, setShowDropdown] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [showEpPopover, setShowEpPopover] = useState(false);
  const epPopoverRef = useRef<HTMLDivElement>(null);

  const handleSearchValueChange = useCallback(
    (value: string) => {
      onSearchChange(value);
      setActiveIndex(0);
    },
    [onSearchChange],
  );

  // Sliding indicator refs
  const statusBtnRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const [statusSlider, setStatusSlider] = useState<{ left: number; width: number } | null>(null);
  const viewBtnRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const [viewSlider, setViewSlider] = useState<{ left: number; width: number } | null>(null);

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

  // Keep the uncontrolled search input in sync when the query changes externally
  // (e.g. clear button, URL sync).
  useEffect(() => {
    const input = searchInputRef.current;
    if (!input) return;
    if (input.value === search) return;
    input.value = search;
  }, [search]);

  // Close episode popover on outside click
  useEffect(() => {
    if (!showEpPopover) return;
    function handleClickOutside(event: MouseEvent) {
      if (epPopoverRef.current && !epPopoverRef.current.contains(event.target as Node)) {
        setShowEpPopover(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [showEpPopover]);

  // Update sliding indicators when active value changes
  useEffect(() => {
    const btn = statusBtnRefs.current.get(statusFilter);
    if (btn) setStatusSlider({ left: btn.offsetLeft, width: btn.offsetWidth });
  }, [statusFilter]);

  useEffect(() => {
    const btn = viewBtnRefs.current.get(viewMode);
    if (btn) setViewSlider({ left: btn.offsetLeft, width: btn.offsetWidth });
  }, [viewMode]);

  const hasEpRange = epFrom !== "" || epTo !== "";
  const hasSearchQuery = showDropdown && search.trim().length > 0;
  const dropdownVisible = hasSearchQuery && matchingEntries.length > 0;
  const dropdownItems = matchingEntries.slice(0, MAX_DROPDOWN_ITEMS);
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
    blurTimeoutRef.current = setTimeout(() => {
      setShowDropdown(false);
    }, 150);
  }, []);

  const handleStatusChange = useCallback(
    (value: StatusFilterValue) => {
      onStatusFilterChange(value);
    },
    [onStatusFilterChange],
  );

  const epRangeLabel = hasEpRange
    ? `${epFrom || "?"}–${epTo || "?"}화`
    : "회차";

  return (
    <div className="sticky top-0 z-20 border-b border-border bg-surface/95 px-6 py-2.5 backdrop-blur-sm">
      <div className="flex items-center gap-2">
        {/* Status filter */}
        <div className="relative flex items-center rounded-lg border border-border p-0.5">
          {statusSlider && (
            <div
              className="absolute top-0.5 bottom-0.5 rounded-md bg-coral-light transition-all duration-200 ease-out"
              style={{ left: statusSlider.left, width: statusSlider.width }}
            />
          )}
          {STATUS_OPTIONS.map((option) => {
            const isActive = statusFilter === option.value;
            return (
              <button
                key={option.value}
                ref={(el) => {
                  if (el) statusBtnRefs.current.set(option.value, el);
                  else statusBtnRefs.current.delete(option.value);
                }}
                type="button"
                onClick={() => handleStatusChange(option.value)}
                className={cn(
                  "relative z-10 rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                  isActive ? "text-coral" : "text-ink-muted hover:text-ink",
                )}
              >
                {option.label}
              </button>
            );
          })}
        </div>

        {/* Episode range popover */}
        <div ref={epPopoverRef} className="relative">
          <button
            type="button"
            onClick={() => setShowEpPopover((prev) => !prev)}
            className={cn(
              "flex h-8 items-center gap-1.5 rounded-lg border px-3 text-sm font-medium transition-colors",
              hasEpRange
                ? "border-coral bg-coral-light text-coral"
                : "border-border text-ink-muted hover:border-ink-muted/30 hover:text-ink",
            )}
          >
            <BookOpen size={14} />
            <span>{epRangeLabel}</span>
            {hasEpRange ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onEpFromChange("");
                  onEpToChange("");
                  setShowEpPopover(false);
                }}
                className="ml-0.5 flex h-4 w-4 items-center justify-center rounded-full transition-colors hover:bg-coral/20"
                aria-label="회차 범위 초기화"
              >
                <X size={10} />
              </button>
            ) : (
              <ChevronDown size={12} className={cn("transition-transform", showEpPopover && "rotate-180")} />
            )}
          </button>

          {/* Popover */}
          {showEpPopover && (
            <div className="absolute left-0 top-full z-30 mt-1.5 rounded-lg border border-border bg-surface p-3 shadow-lg">
              <p className="mb-2 text-xs font-medium text-ink-muted">회차 범위</p>
              <div className="flex items-center gap-2">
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
                  className="w-16 rounded-md border border-border bg-bg px-2 py-1.5 text-center text-sm text-ink outline-none transition-colors focus:border-coral focus:ring-2 focus:ring-coral/20 placeholder:text-ink-muted/50"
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
                  className="w-16 rounded-md border border-border bg-bg px-2 py-1.5 text-center text-sm text-ink outline-none transition-colors focus:border-coral focus:ring-2 focus:ring-coral/20 placeholder:text-ink-muted/50"
                />
              </div>
            </div>
          )}
        </div>

        {/* Search bar */}
        <div className="relative min-w-0 flex-1">
          <Search
            size={16}
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted"
          />
          <input
            ref={searchInputRef}
            type="search"
            name="codex-search"
            defaultValue={search}
            onChange={(e) => {
              handleSearchValueChange(e.target.value);
            }}
            onCompositionUpdate={(e) => {
              handleSearchValueChange(e.currentTarget.value);
            }}
            onCompositionEnd={(e) => {
              handleSearchValueChange(e.currentTarget.value);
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
            className="h-8 w-full rounded-lg border border-border bg-bg pl-9 pr-3 text-sm text-ink placeholder:text-ink-muted focus:border-coral focus:outline-none focus:ring-2 focus:ring-coral/20"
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
                    <CategoryIcon category={entry.category} size={14} showBackground />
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
          {hasSearchQuery && matchingEntries.length === 0 && (
            <div className="absolute left-0 right-0 top-full z-20 mt-1 rounded-lg border border-border bg-surface px-3 py-4 text-center text-sm text-ink-muted shadow-md">
              일치하는 설정이 없습니다.
            </div>
          )}
        </div>

        {/* View toggle */}
        {showViewToggle && (
          <div className="relative flex h-8 items-center rounded-lg border border-border p-0.5">
            {viewSlider && (
              <div
                className="absolute top-0.5 bottom-0.5 rounded-md bg-coral-light transition-all duration-200 ease-out"
                style={{ left: viewSlider.left, width: viewSlider.width }}
              />
            )}
            <button
              ref={(el) => {
                if (el) viewBtnRefs.current.set("grid", el);
                else viewBtnRefs.current.delete("grid");
              }}
              type="button"
              onClick={() => onViewModeChange("grid")}
              aria-label="카드 보기"
              className={cn(
                "relative z-10 rounded-md p-1.5 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/50",
                viewMode === "grid" ? "text-coral" : "text-ink-muted hover:text-ink",
              )}
            >
              <LayoutGrid size={14} />
            </button>
            <button
              ref={(el) => {
                if (el) viewBtnRefs.current.set("list", el);
                else viewBtnRefs.current.delete("list");
              }}
              type="button"
              onClick={() => onViewModeChange("list")}
              aria-label="목록 보기"
              className={cn(
                "relative z-10 rounded-md p-1.5 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/50",
                viewMode === "list" ? "text-coral" : "text-ink-muted hover:text-ink",
              )}
            >
              <List size={14} />
            </button>
            <button
              ref={(el) => {
                if (el) viewBtnRefs.current.set("table", el);
                else viewBtnRefs.current.delete("table");
              }}
              type="button"
              onClick={() => onViewModeChange("table")}
              aria-label="테이블 보기"
              className={cn(
                "relative z-10 rounded-md p-1.5 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/50",
                viewMode === "table" ? "text-coral" : "text-ink-muted hover:text-ink",
              )}
            >
              <Table2 size={14} />
            </button>
          </div>
        )}

        {/* Create button */}
        <Button variant="coral" onClick={onCreateClick} className="h-8 gap-1.5 shrink-0 px-3 text-sm">
          <Plus size={14} />
          새 설정
        </Button>
      </div>
    </div>
  );
}

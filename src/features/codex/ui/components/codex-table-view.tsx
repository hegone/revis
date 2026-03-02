"use client";

import { useState, useCallback, useMemo, useRef } from "react";
import Link from "next/link";
import {
  ArrowUp,
  ArrowDown,
  Trash2,
  Plus,
} from "lucide-react";
import type { CodexEntry, CodexCategory } from "@/core/types/codex";
import { cn } from "@/core/utils/cn";
import { GradeBadge } from "@/features/codex/ui/components/grade-badge";
import { CategoryIcon, getCategoryLabel } from "@/features/codex/ui/components/category-icon";
import { GRADE_OPTIONS } from "@/features/codex/ui/codex-constants";
import {
  updateCodexEntryAction,
  deleteCodexEntryAction,
  createCodexEntryAction,
} from "@/features/codex/actions";
import { logger } from "@/core/utils/logger";

// ─── Types ──────────────────────────────────────────────────────────

type SortColumn = "name" | "category" | "grade" | "status" | "firstEpisode" | "description";
type SortDirection = "asc" | "desc";

interface SortState {
  column: SortColumn;
  direction: SortDirection;
}

interface CodexTableViewProps {
  entries: CodexEntry[];
  workId: string;
  /** Episode range filter passed from parent — reserved for future highlight usage. */
  epRange?: { from: number | null; to: number | null };
  onEntryCreated: (entry: CodexEntry) => void;
  onEntryUpdated: (entry: CodexEntry) => void;
  onEntryDeleted: (entryId: string) => void;
}

// ─── Column Config ──────────────────────────────────────────────────

const COLUMNS: { key: SortColumn | "checkbox" | "linkCount" | "skills"; label: string; sortable: boolean; width: string }[] = [
  { key: "checkbox", label: "", sortable: false, width: "w-10" },
  { key: "name", label: "이름", sortable: true, width: "min-w-[140px]" },
  { key: "category", label: "유형", sortable: true, width: "w-24" },
  { key: "grade", label: "등급", sortable: true, width: "w-20" },
  { key: "status", label: "상태", sortable: true, width: "w-20" },
  { key: "firstEpisode", label: "등장 회차", sortable: true, width: "w-28" },
  { key: "linkCount", label: "연결 수", sortable: false, width: "w-20" },
  { key: "skills", label: "스킬", sortable: false, width: "min-w-[120px]" },
  { key: "description", label: "설명", sortable: true, width: "min-w-[180px] max-w-[300px]" },
];

const STATUS_LABELS: Record<string, string> = {
  confirmed: "확정",
  draft: "초안",
};

// ─── Helpers ────────────────────────────────────────────────────────

function getGrade(entry: CodexEntry): string {
  return (entry.attributes?.grade as string) ?? "";
}

function getSkills(entry: CodexEntry): string[] {
  const skills = entry.attributes?.skills;
  if (Array.isArray(skills)) return skills as string[];
  return [];
}

function sortEntries(entries: CodexEntry[], sort: SortState): CodexEntry[] {
  const sorted = [...entries];
  sorted.sort((a, b) => {
    let cmp = 0;
    switch (sort.column) {
      case "name":
        cmp = a.name.localeCompare(b.name, "ko");
        break;
      case "category":
        cmp = a.category.localeCompare(b.category);
        break;
      case "grade":
        cmp = getGrade(a).localeCompare(getGrade(b));
        break;
      case "status":
        cmp = a.status.localeCompare(b.status);
        break;
      case "firstEpisode":
        cmp = (a.firstEpisode ?? 0) - (b.firstEpisode ?? 0);
        break;
      case "description":
        cmp = (a.description ?? "").localeCompare(b.description ?? "", "ko");
        break;
    }
    return sort.direction === "asc" ? cmp : -cmp;
  });
  return sorted;
}

// ─── Grade Dropdown ─────────────────────────────────────────────────

function GradeDropdown({
  currentGrade,
  onSelect,
}: {
  currentGrade: string;
  onSelect: (grade: string) => void;
}) {
  return (
    <div className="absolute left-0 top-full z-30 mt-1 rounded-lg border border-border bg-surface py-1 shadow-md">
      {GRADE_OPTIONS.map((grade) => (
        <button
          key={grade}
          type="button"
          aria-label={grade}
          onClick={() => onSelect(grade)}
          className={cn(
            "flex w-full px-3 py-1 text-left font-mono text-sm hover:bg-bg-alt",
            grade === currentGrade && "font-bold text-coral",
          )}
        >
          {grade}
        </button>
      ))}
    </div>
  );
}

// ─── Component ──────────────────────────────────────────────────────

export function CodexTableView({
  entries,
  workId,
  onEntryCreated,
  onEntryUpdated,
  onEntryDeleted,
}: CodexTableViewProps) {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [sort, setSort] = useState<SortState>({ column: "name", direction: "asc" });
  const [gradeDropdownId, setGradeDropdownId] = useState<string | null>(null);
  const [createName, setCreateName] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const createInputRef = useRef<HTMLInputElement>(null);

  const sortedEntries = useMemo(() => sortEntries(entries, sort), [entries, sort]);

  const allSelected = entries.length > 0 && selectedIds.size === entries.length;

  // ─── Sort ───────────────────────────────────────────────────────

  const handleSort = useCallback((column: SortColumn) => {
    setSort((prev) => ({
      column,
      direction: prev.column === column && prev.direction === "asc" ? "desc" : "asc",
    }));
  }, []);

  // ─── Selection ──────────────────────────────────────────────────

  const toggleSelect = useCallback((entryId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(entryId)) {
        next.delete(entryId);
      } else {
        next.add(entryId);
      }
      return next;
    });
  }, []);

  const toggleSelectAll = useCallback(() => {
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(entries.map((e) => e.id)));
    }
  }, [allSelected, entries]);

  // ─── Cell Edits ─────────────────────────────────────────────────

  const handleGradeChange = useCallback(
    async (entry: CodexEntry, grade: string) => {
      setGradeDropdownId(null);
      const updatedAttributes = { ...entry.attributes, grade };
      const actionResult = await updateCodexEntryAction({
        workId,
        entryId: entry.id,
        attributes: updatedAttributes,
      });
      if (actionResult.success) {
        onEntryUpdated({ ...entry, attributes: updatedAttributes });
      } else {
        logger.error("codex_table.grade_update_failed", { entryId: entry.id });
      }
    },
    [workId, onEntryUpdated],
  );

  const handleStatusToggle = useCallback(
    async (entry: CodexEntry) => {
      const nextStatus = entry.status === "confirmed" ? "draft" : "confirmed";
      const actionResult = await updateCodexEntryAction({
        workId,
        entryId: entry.id,
        status: nextStatus,
      });
      if (actionResult.success) {
        onEntryUpdated({ ...entry, status: nextStatus });
      } else {
        logger.error("codex_table.status_toggle_failed", { entryId: entry.id });
      }
    },
    [workId, onEntryUpdated],
  );

  // ─── Bulk Actions ───────────────────────────────────────────────

  const handleBulkDelete = useCallback(async () => {
    const ids = Array.from(selectedIds);
    const deleteResults = await Promise.allSettled(
      ids.map((entryId) => deleteCodexEntryAction({ workId, entryId })),
    );

    for (let i = 0; i < ids.length; i++) {
      const settledResult = deleteResults[i];
      if (settledResult.status === "fulfilled" && settledResult.value.success) {
        onEntryDeleted(ids[i]);
      } else {
        logger.error("codex_table.bulk_delete_failed", { entryId: ids[i] });
      }
    }
    setSelectedIds(new Set());
  }, [selectedIds, workId, onEntryDeleted]);

  // ─── Inline Create ─────────────────────────────────────────────

  const handleCreate = useCallback(async () => {
    const trimmed = createName.trim();
    if (!trimmed || isCreating) return;

    setIsCreating(true);
    const actionResult = await createCodexEntryAction({
      workId,
      name: trimmed,
      category: "character" as CodexCategory,
    });

    if (actionResult.success) {
      onEntryCreated(actionResult.data.entry);
      setCreateName("");
    } else {
      logger.error("codex_table.create_failed", { name: trimmed.slice(0, 50) });
    }
    setIsCreating(false);
  }, [createName, isCreating, workId, onEntryCreated]);

  // ─── Render ─────────────────────────────────────────────────────

  return (
    <div className="relative">
      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full text-sm" role="table">
          {/* Sticky header */}
          <thead className="sticky top-0 z-10 border-b border-border bg-bg-alt">
            <tr>
              {COLUMNS.map((col) => {
                if (col.key === "checkbox") {
                  return (
                    <th key={col.key} className={cn("px-3 py-2", col.width)}>
                      <input
                        type="checkbox"
                        checked={allSelected}
                        onChange={toggleSelectAll}
                        className="rounded border-border accent-coral"
                        aria-label="모두 선택"
                      />
                    </th>
                  );
                }

                const isSortable = col.sortable;
                const isActive = sort.column === col.key;

                return (
                  <th
                    key={col.key}
                    className={cn(
                      "px-3 py-2 text-left font-medium text-ink-light",
                      col.width,
                      isSortable && "cursor-pointer select-none hover:text-ink",
                    )}
                    onClick={isSortable ? () => handleSort(col.key as SortColumn) : undefined}
                  >
                    <span className="inline-flex items-center gap-1">
                      {col.label}
                      {isActive && (
                        sort.direction === "asc"
                          ? <ArrowUp size={14} className="text-coral" />
                          : <ArrowDown size={14} className="text-coral" />
                      )}
                    </span>
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody>
            {sortedEntries.map((entry) => (
              <TableRow
                key={entry.id}
                entry={entry}
                workId={workId}
                isSelected={selectedIds.has(entry.id)}
                onToggleSelect={toggleSelect}
                gradeDropdownOpen={gradeDropdownId === entry.id}
                onGradeDropdownToggle={(id) =>
                  setGradeDropdownId((prev) => (prev === id ? null : id))
                }
                onGradeChange={handleGradeChange}
                onStatusToggle={handleStatusToggle}
              />
            ))}

            {/* Inline create row */}
            <tr className="border-t border-border bg-bg-alt/50">
              <td className="px-3 py-2">
                <Plus size={14} className="text-ink-muted" />
              </td>
              <td colSpan={COLUMNS.length - 1} className="px-3 py-2">
                <input
                  ref={createInputRef}
                  type="text"
                  value={createName}
                  onChange={(e) => setCreateName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleCreate();
                    }
                  }}
                  placeholder="새 항목 추가..."
                  disabled={isCreating}
                  className="w-full bg-transparent text-sm text-ink outline-none placeholder:text-ink-muted"
                />
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Bulk action bar */}
      {selectedIds.size > 0 && (
        <div className="fixed inset-x-0 bottom-6 z-40 mx-auto flex w-fit items-center gap-4 rounded-xl border border-border bg-surface px-6 py-3 shadow-lg">
          <span className="text-sm font-medium text-ink">
            {selectedIds.size}개 선택
          </span>
          <button
            type="button"
            onClick={handleBulkDelete}
            className="inline-flex items-center gap-1.5 rounded-lg bg-coral px-3 py-1.5 text-sm font-medium text-white transition-colors hover:bg-coral-dark"
          >
            <Trash2 size={14} />
            삭제
          </button>
        </div>
      )}
    </div>
  );
}

// ─── Table Row ──────────────────────────────────────────────────────

function TableRow({
  entry,
  workId,
  isSelected,
  onToggleSelect,
  gradeDropdownOpen,
  onGradeDropdownToggle,
  onGradeChange,
  onStatusToggle,
}: {
  entry: CodexEntry;
  workId: string;
  isSelected: boolean;
  onToggleSelect: (id: string) => void;
  gradeDropdownOpen: boolean;
  onGradeDropdownToggle: (id: string) => void;
  onGradeChange: (entry: CodexEntry, grade: string) => void;
  onStatusToggle: (entry: CodexEntry) => void;
}) {
  const grade = getGrade(entry);
  const skills = getSkills(entry);
  const statusLabel = STATUS_LABELS[entry.status] ?? entry.status;
  const categoryLabel = getCategoryLabel(entry.category);
  const episodeRange =
    entry.firstEpisode != null
      ? entry.lastEpisode != null
        ? `${entry.firstEpisode}–${entry.lastEpisode}`
        : `${entry.firstEpisode}–`
      : "—";

  return (
    <tr
      className={cn(
        "border-t border-border transition-colors hover:bg-bg-alt/50",
        isSelected && "bg-coral-light/30",
      )}
    >
      {/* Checkbox */}
      <td className="px-3 py-2">
        <input
          type="checkbox"
          checked={isSelected}
          onChange={() => onToggleSelect(entry.id)}
          className="rounded border-border accent-coral"
        />
      </td>

      {/* Name (Link) */}
      <td className="px-3 py-2">
        <Link
          href={`/codex/${workId}/${entry.id}`}
          className="font-medium text-ink transition-colors hover:text-coral"
        >
          {entry.name}
        </Link>
      </td>

      {/* Category */}
      <td className="px-3 py-2">
        <span className="inline-flex items-center gap-1.5 text-xs">
          <CategoryIcon category={entry.category} size={14} />
          <span className="text-ink-light">{categoryLabel}</span>
        </span>
      </td>

      {/* Grade (dropdown) */}
      <td className="relative px-3 py-2">
        <button
          type="button"
          aria-label={grade || "등급 없음"}
          onClick={() => onGradeDropdownToggle(entry.id)}
          className="rounded px-1 py-0.5 transition-colors hover:bg-bg-alt"
        >
          {grade ? <GradeBadge grade={grade} /> : <span className="text-ink-muted">—</span>}
        </button>
        {gradeDropdownOpen && (
          <GradeDropdown
            currentGrade={grade}
            onSelect={(g) => onGradeChange(entry, g)}
          />
        )}
      </td>

      {/* Status (toggle) */}
      <td className="px-3 py-2">
        <button
          type="button"
          aria-label={statusLabel}
          onClick={() => onStatusToggle(entry)}
          className={cn(
            "rounded-full px-2.5 py-0.5 text-xs font-medium transition-colors",
            entry.status === "confirmed"
              ? "bg-success/10 text-success hover:bg-success/20"
              : "bg-ink-muted/10 text-ink-muted hover:bg-ink-muted/20",
          )}
        >
          {statusLabel}
        </button>
      </td>

      {/* Episode range */}
      <td className="px-3 py-2 text-xs text-ink-light">
        {episodeRange}
      </td>

      {/* Link count */}
      <td className="px-3 py-2 text-center text-xs text-ink-light">
        0
      </td>

      {/* Skills */}
      <td className="px-3 py-2">
        {skills.length > 0 ? (
          <div className="flex flex-wrap gap-1">
            {skills.map((skill) => (
              <span
                key={skill}
                className="inline-flex rounded-full bg-coral-light px-2 py-0.5 text-xs font-medium text-coral"
              >
                {skill}
              </span>
            ))}
          </div>
        ) : (
          <span className="text-xs text-ink-muted">—</span>
        )}
      </td>

      {/* Description */}
      <td className="max-w-[300px] truncate px-3 py-2 text-xs text-ink-light">
        {entry.description || <span className="text-ink-muted">—</span>}
      </td>
    </tr>
  );
}

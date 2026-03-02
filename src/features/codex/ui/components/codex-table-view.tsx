"use client";

import { useState, useCallback, useMemo, useRef } from "react";
import Link from "next/link";
import {
  ArrowUp,
  ArrowDown,
  Trash2,
  Plus,
  GripVertical,
} from "lucide-react";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { CodexEntry, CodexCategory } from "@/core/types/codex";
import { useEntrySortOrder } from "@/features/codex/ui/hooks/use-entry-sort-order";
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
  /** Link count per entry ID */
  linkCountMap?: Map<string, number>;
  onEntryCreated: (entry: CodexEntry) => void;
  onEntryUpdated: (entry: CodexEntry) => void;
  onEntryDeleted: (entryId: string) => void;
}

// ─── Column Config ──────────────────────────────────────────────────

const COLUMNS: { key: SortColumn | "checkbox" | "linkCount" | "skills"; label: string; sortable: boolean; width: string; align?: "center" }[] = [
  { key: "checkbox", label: "", sortable: false, width: "w-10" },
  { key: "name", label: "이름", sortable: true, width: "w-[14%]" },
  { key: "category", label: "유형", sortable: true, width: "w-[9%]" },
  { key: "grade", label: "등급", sortable: true, width: "w-[6%]", align: "center" },
  { key: "status", label: "상태", sortable: true, width: "w-[7%]", align: "center" },
  { key: "firstEpisode", label: "등장 회차", sortable: true, width: "w-[9%]", align: "center" },
  { key: "linkCount", label: "연결 수", sortable: false, width: "w-[7%]", align: "center" },
  { key: "skills", label: "특징", sortable: false, width: "w-[12%]" },
  { key: "description", label: "설명", sortable: true, width: "" },
];

const STATUS_LABELS: Record<string, string> = {
  confirmed: "확정",
  draft: "초안",
};

// ─── Helpers ────────────────────────────────────────────────────────

function getGrade(entry: CodexEntry): string {
  return (entry.attributes?.grade as string) ?? "";
}

function getTraits(entry: CodexEntry): string[] {
  const traits = entry.attributes?.traits;
  if (Array.isArray(traits)) return traits as string[];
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
  linkCountMap,
  onEntryCreated,
  onEntryUpdated,
  onEntryDeleted,
}: CodexTableViewProps) {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [sort, setSort] = useState<SortState>({ column: "name", direction: "asc" });
  const [gradeDropdownId, setGradeDropdownId] = useState<string | null>(null);
  const [createName, setCreateName] = useState("");
  const [createCategory, setCreateCategory] = useState<CodexCategory>("character");
  const [isCreating, setIsCreating] = useState(false);
  const createInputRef = useRef<HTMLInputElement>(null);

  // Compute algorithmic sort first so DnD baseline matches visual order
  const algorithmicSorted = useMemo(
    () => sortEntries(entries, sort),
    [entries, sort],
  );

  // Per-section DnD order — pass sorted entries so first drag preserves visual order
  const { orderedEntries: dndOrdered, handleReorder, hasCustomOrder, clearCustomOrder } =
    useEntrySortOrder(workId, algorithmicSorted, "table");

  const entryIds = useMemo(() => {
    const source = hasCustomOrder ? dndOrdered : algorithmicSorted;
    return source.map((e) => e.id);
  }, [algorithmicSorted, dndOrdered, hasCustomOrder]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
  );

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event;
      if (over && active.id !== over.id) {
        handleReorder(active.id as string, over.id as string);
      }
    },
    [handleReorder],
  );

  const sortedEntries = useMemo(
    () => hasCustomOrder ? dndOrdered : algorithmicSorted,
    [algorithmicSorted, dndOrdered, hasCustomOrder],
  );

  const allSelected = entries.length > 0 && selectedIds.size === entries.length;

  // ─── Sort ───────────────────────────────────────────────────────

  const handleSort = useCallback((column: SortColumn) => {
    clearCustomOrder();
    setSort((prev) => ({
      column,
      direction: prev.column === column && prev.direction === "asc" ? "desc" : "asc",
    }));
  }, [clearCustomOrder]);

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
      category: createCategory,
    });

    if (actionResult.success) {
      onEntryCreated(actionResult.data.entry);
      setCreateName("");
    } else {
      logger.error("codex_table.create_failed", { name: trimmed.slice(0, 50) });
    }
    setIsCreating(false);
  }, [createName, createCategory, isCreating, workId, onEntryCreated]);

  // ─── Render ─────────────────────────────────────────────────────

  return (
    <div className="relative">
     <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
      <div className="overflow-x-auto rounded-lg border border-border shadow-sm">
        <table className="w-full table-fixed text-sm" role="table">
          {/* Sticky header */}
          <thead className="sticky top-0 z-10 border-b border-border bg-bg-alt">
            <tr>
              <th className="w-8 px-1 py-2" />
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
                    role="columnheader"
                    aria-sort={isActive ? (sort.direction === "asc" ? "ascending" : "descending") : undefined}
                    tabIndex={isSortable ? 0 : undefined}
                    className={cn(
                      "px-3 py-2 font-medium text-ink-light transition-colors duration-150",
                      col.align === "center" ? "text-center" : "text-left",
                      col.width,
                      isSortable && "cursor-pointer select-none hover:bg-bg-alt/50 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/50 focus-visible:ring-inset",
                    )}
                    onClick={isSortable ? () => handleSort(col.key as SortColumn) : undefined}
                    onKeyDown={isSortable ? (e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        handleSort(col.key as SortColumn);
                      }
                    } : undefined}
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

          <SortableContext items={entryIds} strategy={verticalListSortingStrategy}>
          <tbody>
            {sortedEntries.length === 0 && (
              <tr>
                <td colSpan={COLUMNS.length + 1} className="px-3 py-8 text-center text-sm text-ink-muted">
                  등록된 항목이 없습니다. 아래에서 새 항목을 추가해보세요.
                </td>
              </tr>
            )}
            {sortedEntries.map((entry) => (
              <SortableTableRow
                key={entry.id}
                entry={entry}
                workId={workId}
                linkCount={linkCountMap?.get(entry.id) ?? 0}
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
            <tr className="border-t-2 border-border bg-bg-alt/30">
              <td className="w-8" />
              <td className="px-3 py-3">
                <Plus size={16} className="text-coral" />
              </td>
              <td colSpan={COLUMNS.length - 1} className="px-3 py-3">
                <div className="flex items-center gap-3">
                  <select
                    value={createCategory}
                    onChange={(e) => setCreateCategory(e.target.value as CodexCategory)}
                    aria-label="새 항목 카테고리"
                    className="shrink-0 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-sm text-ink focus:border-coral focus:outline-none focus:ring-2 focus:ring-coral/20"
                  >
                    {(["character", "place", "item", "skill", "organization", "event", "faction", "race", "rule", "timeline", "quest", "title"] as CodexCategory[]).map((cat) => (
                      <option key={cat} value={cat}>
                        {getCategoryLabel(cat)}
                      </option>
                    ))}
                  </select>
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
                    placeholder="새 항목 이름을 입력하세요… (Enter로 추가)"
                    disabled={isCreating}
                    className="min-w-0 flex-1 rounded-lg border border-border bg-surface px-3 py-1.5 text-sm text-ink outline-none placeholder:text-ink-muted focus:border-coral focus:ring-2 focus:ring-coral/20"
                  />
                  <button
                    type="button"
                    onClick={handleCreate}
                    disabled={!createName.trim() || isCreating}
                    className="shrink-0 rounded-lg bg-coral px-4 py-1.5 text-sm font-medium text-white transition-colors hover:bg-coral-dark disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/50"
                  >
                    추가
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
          </SortableContext>
        </table>
      </div>
     </DndContext>

      {/* Bulk action bar */}
      {selectedIds.size > 0 && (
        <div className="fixed inset-x-0 bottom-6 z-40 mx-auto flex w-fit items-center gap-4 rounded-xl border border-border bg-surface px-6 py-3 shadow-lg animate-slide-up">
          <span className="text-sm font-medium text-ink">
            {selectedIds.size}개 선택
          </span>
          <button
            type="button"
            onClick={handleBulkDelete}
            className="inline-flex items-center gap-1.5 rounded-lg bg-coral px-3 py-1.5 text-sm font-medium text-white transition-colors duration-150 hover:bg-coral-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/50 focus-visible:ring-offset-2"
          >
            <Trash2 size={14} />
            삭제
          </button>
        </div>
      )}
    </div>
  );
}

// ─── Sortable Table Row ──────────────────────────────────────────────

function SortableTableRow({
  entry,
  workId,
  linkCount,
  isSelected,
  onToggleSelect,
  gradeDropdownOpen,
  onGradeDropdownToggle,
  onGradeChange,
  onStatusToggle,
}: {
  entry: CodexEntry;
  workId: string;
  linkCount: number;
  isSelected: boolean;
  onToggleSelect: (id: string) => void;
  gradeDropdownOpen: boolean;
  onGradeDropdownToggle: (id: string) => void;
  onGradeChange: (entry: CodexEntry, grade: string) => void;
  onStatusToggle: (entry: CodexEntry) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: entry.id });
  const grade = getGrade(entry);
  const skills = getTraits(entry);
  const statusLabel = STATUS_LABELS[entry.status] ?? entry.status;
  const categoryLabel = getCategoryLabel(entry.category);
  const episodeRange =
    entry.firstEpisode != null
      ? entry.lastEpisode != null
        ? `${entry.firstEpisode} – ${entry.lastEpisode}`
        : `${entry.firstEpisode} –`
      : "—";

  const rowStyle: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <tr
      ref={setNodeRef}
      style={rowStyle}
      className={cn(
        "group/row border-t border-border transition-colors duration-200 hover:bg-bg-alt/50 cursor-grab active:cursor-grabbing",
        isSelected && "bg-coral-light/50",
        isDragging && "z-10 opacity-50 bg-surface shadow-lg",
      )}
      {...attributes}
      {...listeners}
    >
      {/* Drag handle indicator */}
      <td className="w-8 px-1 py-3 text-center">
        <GripVertical size={14} className="mx-auto text-ink-muted/0 transition-colors group-hover/row:text-ink-muted/40" />
      </td>
      {/* Checkbox */}
      <td className="px-3 py-3">
        <input
          type="checkbox"
          checked={isSelected}
          onChange={() => onToggleSelect(entry.id)}
          className="rounded border-border accent-coral"
          aria-label={`${entry.name} 선택`}
        />
      </td>

      {/* Name (Link) */}
      <td className="px-3 py-3">
        <Link
          href={`/codex/${workId}/${entry.id}`}
          className="rounded text-sm font-semibold text-ink transition-colors duration-150 hover:text-coral focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/50"
        >
          {entry.name}
        </Link>
      </td>

      {/* Category */}
      <td className="px-3 py-3">
        <span className="inline-flex items-center gap-1.5 text-sm">
          <CategoryIcon category={entry.category} size={14} showBackground />
          <span className="text-ink-light">{categoryLabel}</span>
        </span>
      </td>

      {/* Grade (dropdown) */}
      <td className="relative px-3 py-3 text-center">
        <button
          type="button"
          aria-label={grade || "등급 없음"}
          onClick={() => onGradeDropdownToggle(entry.id)}
          className="rounded px-1 py-0.5 transition-colors duration-150 hover:bg-bg-alt hover:text-coral focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/50"
        >
          {grade ? <GradeBadge grade={grade} /> : <span className="text-sm text-ink-muted">—</span>}
        </button>
        {gradeDropdownOpen && (
          <GradeDropdown
            currentGrade={grade}
            onSelect={(g) => onGradeChange(entry, g)}
          />
        )}
      </td>

      {/* Status (toggle) */}
      <td className="px-3 py-3 text-center">
        <button
          type="button"
          aria-label={statusLabel}
          onClick={() => onStatusToggle(entry)}
          className={cn(
            "rounded-full px-2.5 py-0.5 text-sm font-medium transition-colors",
            entry.status === "confirmed"
              ? "bg-success/10 text-success hover:bg-success/20"
              : "bg-ink-muted/10 text-ink-muted hover:bg-ink-muted/20",
          )}
        >
          {statusLabel}
        </button>
      </td>

      {/* Episode range */}
      <td className="px-3 py-3 text-center">
        {episodeRange !== "—" ? (
          <span className="font-mono text-sm font-medium text-ink">{episodeRange}</span>
        ) : (
          <span className="text-sm text-ink-muted">—</span>
        )}
      </td>

      {/* Link count */}
      <td className="px-3 py-3 text-center">
        {linkCount > 0 ? (
          <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-info/10 px-1.5 font-mono text-xs font-semibold text-info">
            {linkCount}
          </span>
        ) : (
          <span className="text-sm text-ink-muted">—</span>
        )}
      </td>

      {/* Skills */}
      <td className="px-3 py-3">
        {skills.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {skills.map((skill) => (
              <span
                key={skill}
                className="inline-flex rounded-full bg-coral-light px-2.5 py-0.5 text-xs font-medium text-coral"
              >
                {skill}
              </span>
            ))}
          </div>
        ) : (
          <span className="text-sm text-ink-muted">—</span>
        )}
      </td>

      {/* Description */}
      <td className="px-3 py-3 text-sm leading-relaxed text-ink-light">
        <span className="line-clamp-2">
          {entry.description || <span className="text-ink-muted">—</span>}
        </span>
      </td>
    </tr>
  );
}

"use client";

import Link from "next/link";
import { ArrowLeft, Trash2 } from "lucide-react";
import type { CodexEntry } from "@/core/types/codex";
import { CategoryIcon, getCategoryLabel } from "@/features/codex/ui/components/category-icon";
import { EditableText, EditableSelect } from "@/features/codex/ui/components/editable-field";
import { GRADE_OPTIONS } from "@/features/codex/ui/codex-constants";
import type { CodexSaveState } from "@/features/codex/ui/hooks/use-codex-auto-save";
import { cn } from "@/core/utils/cn";

interface EntryHeroProps {
  entry: CodexEntry;
  workId: string;
  saveState: CodexSaveState;
  onNameChange: (name: string) => void;
  onGradeChange: (grade: string) => void;
  onStatusChange: (status: "confirmed" | "draft") => void;
  onDescriptionChange: (description: string) => void;
  onEpisodeRangeChange: (first: number | null, last: number | null) => void;
  onDeleteClick: () => void;
}

const GRADE_GRADIENT_COLORS: Record<string, string> = {
  F: "from-ink-muted/5 to-transparent",
  E: "from-info/5 to-transparent",
  D: "from-success/8 to-transparent",
  C: "from-info/8 to-transparent",
  B: "from-purple/8 to-transparent",
  A: "from-warning/10 to-transparent",
  S: "from-coral/10 to-transparent",
  SS: "from-coral/15 to-transparent",
  SSS: "from-coral/20 to-transparent",
};

function getGradientColor(grade: string | undefined): string {
  if (!grade) return "from-border/20 to-transparent";
  return GRADE_GRADIENT_COLORS[grade] ?? "from-border/20 to-transparent";
}

const GRADE_SELECT_OPTIONS = GRADE_OPTIONS.map((g) => ({
  value: g,
  label: g,
}));

const STATUS_OPTIONS = [
  { value: "confirmed", label: "확정" },
  { value: "draft", label: "초안" },
];

function SaveStatusIndicator({ saveState }: { saveState: CodexSaveState }) {
  if (saveState === "idle") return null;

  const label: Record<CodexSaveState, string> = {
    idle: "",
    dirty: "변경됨",
    saving: "저장 중...",
    saved: "저장됨",
    error: "오류",
  };

  return (
    <span
      className={cn(
        "text-xs transition-opacity duration-300",
        saveState === "saved" && "text-success",
        saveState === "saving" && "text-ink-muted",
        saveState === "dirty" && "text-warning",
        saveState === "error" && "text-error",
      )}
    >
      {label[saveState]}
    </span>
  );
}

export function EntryHero({
  entry,
  workId,
  saveState,
  onNameChange,
  onGradeChange,
  onStatusChange,
  onDescriptionChange,
  onEpisodeRangeChange,
  onDeleteClick,
}: EntryHeroProps) {
  const grade = (entry.attributes.grade as string) ?? "?";

  return (
    <div className="mb-8">
      {/* Gradient strip */}
      <div className={cn("relative h-28 rounded-t-xl bg-gradient-to-b", getGradientColor(grade !== "?" ? grade : undefined))}>
        {/* Save status + delete in top-right */}
        <div className="absolute right-4 top-4 flex items-center gap-2">
          <SaveStatusIndicator saveState={saveState} />
          <button
            type="button"
            onClick={onDeleteClick}
            className="rounded-md p-1.5 text-ink-muted transition-colors duration-150 hover:bg-error/10 hover:text-error focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/50"
            aria-label={`${entry.name} 삭제`}
          >
            <Trash2 size={16} />
          </button>
        </div>

        {/* Avatar at bottom edge */}
        <div className="absolute -bottom-10 left-8">
          <div className="flex h-20 w-20 items-center justify-center rounded-2xl border-4 border-surface bg-surface shadow-lg">
            <CategoryIcon category={entry.category} size={36} showBackground />
          </div>
        </div>
      </div>

      {/* Content below gradient */}
      <div className="pt-14 px-8">
        {/* Breadcrumb */}
        <div className="mb-3 flex items-center gap-1.5 text-sm text-ink-muted">
          <Link
            href={`/codex/${workId}`}
            className="flex items-center gap-1 rounded transition-colors duration-150 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/50"
          >
            <ArrowLeft size={14} />
            코덱스
          </Link>
          <span>·</span>
          <span>{getCategoryLabel(entry.category)}</span>
        </div>

        {/* Name */}
        <EditableText
          value={entry.name}
          onChange={onNameChange}
          as="h1"
          className="text-3xl font-bold font-serif"
          placeholder="항목 이름..."
        />

        {/* Badges row */}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <EditableSelect
            value={grade}
            options={GRADE_SELECT_OPTIONS}
            onChange={onGradeChange}
          />

          <EditableSelect
            value={entry.status}
            options={STATUS_OPTIONS}
            onChange={(status) => onStatusChange(status as "confirmed" | "draft")}
          />

          {/* Episode range chip */}
          <div className="flex items-center gap-1 rounded-lg border border-border bg-surface px-2.5 py-1 text-sm">
            <input
              type="number"
              value={entry.firstEpisode ?? ""}
              onChange={(e) =>
                onEpisodeRangeChange(
                  e.target.value ? Number(e.target.value) : null,
                  entry.lastEpisode ?? null,
                )
              }
              placeholder="시작"
              aria-label="시작 회차"
              className="w-14 rounded border-none bg-transparent text-center text-sm text-ink outline-none focus:ring-2 focus:ring-coral/20 focus:rounded placeholder:text-ink-muted"
            />
            <span className="text-ink-muted">–</span>
            <input
              type="number"
              value={entry.lastEpisode ?? ""}
              onChange={(e) =>
                onEpisodeRangeChange(
                  entry.firstEpisode ?? null,
                  e.target.value ? Number(e.target.value) : null,
                )
              }
              placeholder="끝"
              aria-label="끝 회차"
              className="w-14 rounded border-none bg-transparent text-center text-sm text-ink outline-none focus:ring-2 focus:ring-coral/20 focus:rounded placeholder:text-ink-muted"
            />
            <span className="text-ink-muted">화</span>
          </div>
        </div>

        {/* Description — always visible */}
        <div className="mt-4">
          <EditableText
            value={entry.description ?? ""}
            onChange={onDescriptionChange}
            placeholder="설명을 입력하세요..."
            className="text-base leading-relaxed text-ink-light"
          />
        </div>
      </div>
    </div>
  );
}

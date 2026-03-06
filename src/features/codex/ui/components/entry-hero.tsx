"use client";

import { useCallback } from "react";
import Link from "next/link";
import { ArrowLeft, MoreHorizontal, Trash2, Loader2, Check, AlertTriangle } from "lucide-react";
import type { CodexEntry } from "@/core/types/codex";
import { CategoryIcon, getCategoryLabel } from "@/features/codex/ui/components/category-icon";
import { EditableText, EditableSelect } from "@/features/codex/ui/components/editable-field";
import { GRADE_OPTIONS } from "@/features/codex/ui/codex-constants";
import type { CodexSaveState } from "@/features/codex/ui/hooks/use-codex-auto-save";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/core/ui/dropdown-menu";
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

const GRADE_SELECT_OPTIONS = GRADE_OPTIONS.map((g) => ({
  value: g,
  label: g,
}));

const STATUS_OPTIONS = [
  { value: "confirmed", label: "확정" },
  { value: "draft", label: "초안" },
];

const GRADE_TEXT_COLORS: Record<string, string> = {
  F: "text-ink-muted",
  E: "text-info",
  D: "text-success",
  C: "text-info",
  B: "text-purple",
  A: "text-warning",
  S: "text-coral",
  SS: "text-warning",
  SSS: "text-coral-dark",
  "?": "text-ink-muted",
};

function SaveStatusIndicator({ saveState }: { saveState: CodexSaveState }) {
  if (saveState === "idle") return null;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 text-xs transition-opacity duration-300",
        saveState === "saved" && "text-success",
        saveState === "saving" && "text-ink-muted",
        saveState === "dirty" && "text-warning",
        saveState === "error" && "text-error",
      )}
    >
      {saveState === "saving" && <Loader2 size={12} className="animate-spin" />}
      {saveState === "saved" && <Check size={12} />}
      {saveState === "error" && <AlertTriangle size={12} />}
      {saveState === "dirty" && "변경됨"}
      {saveState === "saving" && "저장 중..."}
      {saveState === "saved" && "저장됨"}
      {saveState === "error" && "저장 오류"}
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
  const parseEpisodeInput = useCallback((value: string): number | null => {
    const digitsOnly = value.replace(/\D/g, "");
    return digitsOnly ? Number(digitsOnly) : null;
  }, []);

  return (
    <div className="mb-12">
      {/* Navigation + actions */}
      <div className="mb-8 flex items-center justify-between">
        <Link
          href={`/codex/${workId}`}
          className="flex items-center gap-1 rounded text-sm text-ink-muted transition-colors duration-150 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/50"
        >
          <ArrowLeft size={14} />
          코덱스
        </Link>

        <div className="flex items-center gap-3">
          <SaveStatusIndicator saveState={saveState} />

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="rounded-md p-1.5 text-ink-muted transition-colors duration-150 hover:bg-bg-alt hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/50"
                aria-label="더보기"
              >
                <MoreHorizontal size={16} />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem
                onClick={onDeleteClick}
                className="text-error focus:text-error"
              >
                <Trash2 size={14} />
                삭제
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Category overline */}
      <div className="mb-3 flex items-center gap-2">
        <CategoryIcon category={entry.category} size={14} />
        <span className="text-[11px] font-medium uppercase tracking-[0.15em] text-ink-muted">
          {getCategoryLabel(entry.category)}
        </span>
      </div>

      {/* Name */}
      <EditableText
        value={entry.name}
        onChange={onNameChange}
        as="h1"
        className="text-3xl font-bold font-serif tracking-tight"
        placeholder="항목 이름..."
      />

      {/* Accent stroke */}
      <div className="mt-3 h-[2px] w-12 rounded-full bg-coral/30" />

      {/* Description */}
      <div className="mt-5">
        <EditableText
          value={entry.description ?? ""}
          onChange={onDescriptionChange}
          placeholder="한 줄 설명을 입력하세요..."
          className="text-[15px] leading-relaxed text-ink-light"
        />
      </div>

      {/* Meta line — inline, typographic */}
      <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm">
        <EditableSelect
          value={grade}
          options={GRADE_SELECT_OPTIONS}
          onChange={onGradeChange}
          renderTrigger={() => (
            <span className="inline-flex items-center gap-1 transition-opacity hover:opacity-70">
              <span className={cn("font-mono font-bold", GRADE_TEXT_COLORS[grade] ?? "text-ink-muted")}>
                {grade}
              </span>
              <span className="text-ink-muted">등급</span>
            </span>
          )}
        />

        <span className="text-ink-muted" aria-hidden>·</span>

        <EditableSelect
          value={entry.status}
          options={STATUS_OPTIONS}
          onChange={(status) => onStatusChange(status as "confirmed" | "draft")}
          renderTrigger={() => (
            <span className="inline-flex items-center gap-1.5 transition-opacity hover:opacity-70">
              <span className={cn(
                "h-1.5 w-1.5 rounded-full",
                entry.status === "confirmed" ? "bg-success" : "bg-warning",
              )} />
              <span className={cn(
                "font-medium",
                entry.status === "confirmed" ? "text-success" : "text-warning",
              )}>
                {entry.status === "confirmed" ? "확정" : "초안"}
              </span>
            </span>
          )}
        />

        <span className="text-ink-muted" aria-hidden>·</span>

        <div className="flex items-center gap-1 text-ink-muted">
          <input
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            value={entry.firstEpisode ?? ""}
            onChange={(e) => {
              onEpisodeRangeChange(
                parseEpisodeInput(e.target.value),
                entry.lastEpisode ?? null,
              );
            }}
            placeholder="?"
            aria-label="시작 회차"
            className="w-8 bg-transparent text-center font-mono text-sm text-ink outline-none border-b border-transparent transition-colors hover:border-ink-muted focus:border-coral placeholder:text-ink-muted"
          />
          <span>–</span>
          <input
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            value={entry.lastEpisode ?? ""}
            onChange={(e) => {
              onEpisodeRangeChange(
                entry.firstEpisode ?? null,
                parseEpisodeInput(e.target.value),
              );
            }}
            placeholder="?"
            aria-label="끝 회차"
            className="w-8 bg-transparent text-center font-mono text-sm text-ink outline-none border-b border-transparent transition-colors hover:border-ink-muted focus:border-coral placeholder:text-ink-muted"
          />
          <span className="text-sm">화</span>
        </div>
      </div>
    </div>
  );
}

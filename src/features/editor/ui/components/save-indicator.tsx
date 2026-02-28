"use client";

import { CheckCircle, Loader, AlertCircle, Edit } from "lucide-react";
import type { EditorSaveState } from "@/features/editor/types";

interface SaveIndicatorProps {
  saveState: EditorSaveState;
  lastSavedAt: Date | null;
  onRetry?: () => void;
}

export function SaveIndicator({
  saveState,
  lastSavedAt,
  onRetry,
}: SaveIndicatorProps) {
  const timeStr = lastSavedAt
    ? lastSavedAt.toLocaleTimeString("ko-KR", {
        hour: "2-digit",
        minute: "2-digit",
      })
    : null;

  switch (saveState) {
    case "saved":
      return (
        <div className="flex items-center gap-2 text-[15px] text-[var(--success)]">
          <CheckCircle size={18} />
          <span>저장됐어요</span>
          {timeStr && <span className="text-ink-muted">{timeStr}</span>}
        </div>
      );
    case "saving":
      return (
        <div className="flex items-center gap-2 text-[15px] text-ink-muted">
          <Loader size={18} className="animate-spin" />
          <span>저장 중...</span>
        </div>
      );
    case "error":
      return (
        <div className="flex items-center gap-2 text-[15px] text-[var(--error)]">
          <AlertCircle size={18} />
          <span>저장 실패</span>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="ml-1 underline hover:no-underline"
            >
              재시도
            </button>
          )}
        </div>
      );
    case "dirty":
      return (
        <div className="flex items-center gap-2 text-[15px] text-ink-muted">
          <Edit size={18} />
          <span>변경사항 있음</span>
        </div>
      );
    case "idle":
    default:
      return null;
  }
}

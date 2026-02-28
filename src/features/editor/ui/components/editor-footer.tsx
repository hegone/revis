"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { Clock, Pause, Play } from "lucide-react";

interface EditorFooterProps {
  charCount: number;
  charCountWithSpaces: number;
  paragraphCount: number;
  targetChars: number;
  timerSeconds: number;
  timerRunning: boolean;
  focusMode: boolean;
  onToggleTimer: () => void;
  onTargetChange: (target: number) => void;
}

/**
 * Formats seconds into HH:MM:SS string.
 */
function formatTimer(totalSeconds: number): string {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return [hours, minutes, seconds]
    .map((v) => String(v).padStart(2, "0"))
    .join(":");
}

/** Thin vertical divider between stat groups. */
function StatDivider() {
  return (
    <div
      className="h-[15px] w-px shrink-0"
      style={{ background: "var(--border)" }}
    />
  );
}

export function EditorFooter({
  charCount,
  charCountWithSpaces,
  paragraphCount,
  targetChars,
  timerSeconds,
  timerRunning,
  focusMode,
  onToggleTimer,
  onTargetChange,
}: EditorFooterProps) {
  const percentage = Math.min(
    100,
    targetChars > 0 ? Math.round((charCount / targetChars) * 100) : 0,
  );
  const reachedTarget = percentage >= 100;

  // Editable target
  const [editingTarget, setEditingTarget] = useState(false);
  const [targetDraft, setTargetDraft] = useState(String(targetChars));
  const targetInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editingTarget) {
      targetInputRef.current?.focus();
      targetInputRef.current?.select();
    }
  }, [editingTarget]);

  const commitTarget = useCallback(() => {
    setEditingTarget(false);
    const parsed = parseInt(targetDraft.replace(/,/g, ""), 10);
    if (!Number.isNaN(parsed) && parsed > 0 && parsed !== targetChars) {
      onTargetChange(parsed);
    } else {
      setTargetDraft(String(targetChars));
    }
  }, [targetDraft, targetChars, onTargetChange]);

  function handleTargetKeyDown(event: React.KeyboardEvent) {
    if (event.key === "Enter") {
      commitTarget();
    } else if (event.key === "Escape") {
      setTargetDraft(String(targetChars));
      setEditingTarget(false);
    }
  }

  return (
    <footer
      className="flex h-10 shrink-0 items-center gap-[15px] border-t px-[22px] transition-opacity duration-300"
      style={{
        background: "var(--bg-alt)",
        borderColor: "var(--border-light)",
        opacity: focusMode ? 0.4 : 1,
      }}
      data-testid="editor-footer"
    >
      {/* ── Stats ── */}
      <div className="flex items-center gap-3">
        {/* Char count (excl. spaces) */}
        <span className="flex items-center gap-[5px]">
          <span
            className="font-mono text-[15px] font-semibold"
            style={{ color: "var(--coral)" }}
          >
            {charCount.toLocaleString()}
          </span>
          <span className="text-sm" style={{ color: "var(--ink-muted)" }}>
            자
          </span>
        </span>

        <StatDivider />

        {/* Char count (incl. spaces) */}
        <span className="flex items-center gap-[5px] text-sm" style={{ color: "var(--ink-muted)" }}>
          <span>공백 포함</span>
          <span
            className="font-mono font-medium"
            style={{ color: "var(--ink-light)" }}
          >
            {charCountWithSpaces.toLocaleString()}
          </span>
        </span>

        <StatDivider />

        {/* Paragraph count */}
        <span className="flex items-center gap-[5px] text-sm" style={{ color: "var(--ink-muted)" }}>
          <span>문단</span>
          <span
            className="font-mono font-medium"
            style={{ color: "var(--ink-light)" }}
          >
            {paragraphCount.toLocaleString()}
          </span>
        </span>
      </div>

      {/* Divider */}
      <div
        className="h-[18px] w-px"
        style={{ background: "var(--border-light)" }}
      />

      {/* ── Target progress ── */}
      <div className="flex items-center gap-2.5">
        <div
          className="h-[8px] w-[88px] overflow-hidden rounded-sm"
          style={{ background: "var(--border-light)" }}
          data-testid="progress-bar-track"
        >
          <div
            className="h-full rounded-sm transition-[width] duration-400"
            style={{
              width: `${percentage}%`,
              background: reachedTarget ? "var(--success)" : "var(--coral)",
            }}
            data-testid="progress-bar-fill"
          />
        </div>
        <span
          className="font-mono text-[13px] font-semibold"
          style={{
            color: reachedTarget ? "var(--success)" : "var(--ink-muted)",
          }}
        >
          {percentage}%
        </span>

        {/* Editable target */}
        {editingTarget ? (
          <span className="flex items-center gap-[3px] text-sm" style={{ color: "var(--ink-muted)" }}>
            <input
              ref={targetInputRef}
              type="text"
              inputMode="numeric"
              value={targetDraft}
              onChange={(event) => setTargetDraft(event.target.value)}
              onBlur={commitTarget}
              onKeyDown={handleTargetKeyDown}
              className="w-[75px] rounded border border-coral bg-surface px-[5px] py-px text-center font-mono text-sm font-semibold text-ink outline-none"
            />
            <span>자 목표</span>
          </span>
        ) : (
          <button
            type="button"
            onClick={() => {
              setTargetDraft(String(targetChars));
              setEditingTarget(true);
            }}
            className="border-b border-dashed border-transparent text-sm transition-colors hover:border-ink-muted"
            style={{ color: "var(--ink-muted)" }}
            title="목표 글자수 변경"
          >
            {targetChars.toLocaleString()}자 목표
          </button>
        )}
      </div>

      {/* Spacer */}
      <div className="flex-1" />

      {/* ── Timer ── */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          className="inline-flex h-7 w-7 items-center justify-center rounded-[6px]"
          style={{
            background: timerRunning ? "none" : "rgba(245, 158, 11, 0.08)",
            color: timerRunning ? "var(--ink-muted)" : "var(--warning)",
          }}
          onClick={onToggleTimer}
          aria-label={timerRunning ? "타이머 일시정지" : "타이머 시작"}
        >
          {timerRunning ? (
            <Pause size={16} />
          ) : (
            <Play size={16} />
          )}
        </button>
        <span className="flex items-center gap-[5px]">
          <Clock
            size={16}
            style={{
              color: timerRunning ? "var(--ink-muted)" : "var(--warning)",
            }}
          />
          <span
            className="font-mono text-sm font-medium"
            style={{
              color: timerRunning ? "var(--ink-light)" : "var(--warning)",
            }}
          >
            {formatTimer(timerSeconds)}
          </span>
        </span>
        {!timerRunning && (
          <span
            className="text-[11px] font-semibold"
            style={{ color: "var(--warning)" }}
          >
            일시정지
          </span>
        )}
      </div>
    </footer>
  );
}

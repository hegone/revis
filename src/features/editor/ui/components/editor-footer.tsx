"use client";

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

export function EditorFooter({
  charCount,
  charCountWithSpaces,
  paragraphCount,
  targetChars,
  timerSeconds,
  timerRunning,
  focusMode,
  onToggleTimer,
}: EditorFooterProps) {
  const percentage = Math.min(
    100,
    targetChars > 0 ? Math.round((charCount / targetChars) * 100) : 0,
  );
  const reachedTarget = percentage >= 100;

  return (
    <footer
      className="flex h-10 shrink-0 items-center gap-3.5 border-t px-[18px] transition-opacity duration-300"
      style={{
        background: "var(--bg-alt)",
        borderColor: "var(--border-light)",
        opacity: focusMode ? 0.4 : 1,
      }}
      data-testid="editor-footer"
    >
      {/* Character counts */}
      <div className="flex items-center gap-2.5">
        <span className="flex items-center gap-[3px]">
          <span
            className="font-mono text-xs font-semibold"
            style={{ color: "var(--coral)" }}
          >
            {charCount.toLocaleString()}
          </span>
          <span className="text-[11px]" style={{ color: "var(--ink-muted)" }}>
            자
          </span>
        </span>
        <span className="text-[11px]" style={{ color: "var(--ink-muted)" }}>
          공백 포함{" "}
          <span
            className="font-mono font-medium"
            style={{ color: "var(--ink-light)" }}
          >
            {charCountWithSpaces.toLocaleString()}
          </span>
        </span>
        <span className="text-[11px]" style={{ color: "var(--ink-muted)" }}>
          <span
            className="font-mono font-medium"
            style={{ color: "var(--ink-light)" }}
          >
            {paragraphCount.toLocaleString()}
          </span>{" "}
          문단
        </span>
      </div>

      {/* Divider */}
      <div
        className="h-3.5 w-px"
        style={{ background: "var(--border-light)" }}
      />

      {/* Target progress */}
      <div className="flex items-center gap-1.5">
        <div
          className="h-1.5 w-[70px] overflow-hidden rounded-sm"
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
          className="font-mono text-[10px] font-semibold"
          style={{
            color: reachedTarget ? "var(--success)" : "var(--ink-muted)",
          }}
        >
          {percentage}%
        </span>
        <span className="text-[11px]" style={{ color: "var(--ink-muted)" }}>
          · {targetChars.toLocaleString()}자 목표
        </span>
      </div>

      {/* Spacer */}
      <div className="flex-1" />

      {/* Timer */}
      <div className="flex items-center gap-1">
        <button
          type="button"
          className="inline-flex h-[26px] w-[26px] items-center justify-center rounded-[5px]"
          style={{
            background: timerRunning ? "none" : "rgba(245, 158, 11, 0.08)",
            color: timerRunning ? "var(--ink-muted)" : "var(--warning)",
          }}
          onClick={onToggleTimer}
          aria-label={timerRunning ? "타이머 일시정지" : "타이머 시작"}
        >
          {timerRunning ? (
            <Pause size={15} />
          ) : (
            <Play size={15} />
          )}
        </button>
        <span className="flex items-center gap-[3px]">
          <Clock
            size={15}
            style={{
              color: timerRunning ? "var(--ink-muted)" : "var(--warning)",
            }}
          />
          <span
            className="font-mono text-[12px] font-medium"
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

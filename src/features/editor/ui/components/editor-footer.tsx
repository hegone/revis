"use client";

import type { Dispatch, MutableRefObject, SetStateAction } from "react";
import { useState, useRef, useEffect, useCallback } from "react";
import { Pause, Play, SkipForward, Settings } from "lucide-react";
import type {
  PomodoroPhase,
  PomodoroSettings,
} from "@/features/editor/types";
import { POMODORO_PHASE_DISPLAY } from "@/features/editor/types";
import { usePomodoro } from "../hooks/use-pomodoro";

interface EditorFooterProps {
  charCount: number;
  charCountWithSpaces: number;
  paragraphCount: number;
  targetChars: number;
  focusMode: boolean;
  onTargetChange: (target: number) => void;
}

/**
 * Formats seconds into MM:SS countdown string.
 */
function formatCountdown(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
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

const SETTING_FIELDS: {
  key: keyof PomodoroSettings;
  label: string;
  min: number;
  max: number;
}[] = [
  { key: "workMinutes", label: "작업 시간 (분)", min: 1, max: 120 },
  { key: "shortBreakMinutes", label: "휴식 시간 (분)", min: 1, max: 30 },
  { key: "longBreakMinutes", label: "긴 휴식 시간 (분)", min: 1, max: 60 },
  { key: "sessionsBeforeLongBreak", label: "긴 휴식까지 세션 수", min: 1, max: 10 },
];

function PomodoroSettingsPanel({
  settings,
  onChange,
}: {
  settings: PomodoroSettings;
  onChange: (patch: Partial<PomodoroSettings>) => void;
}) {
  return (
    <div
      className="absolute bottom-full right-0 mb-2 w-[220px] rounded-[8px] border p-3"
      style={{
        background: "var(--surface)",
        borderColor: "var(--border)",
        boxShadow: "var(--shadow-md)",
      }}
      data-testid="pomodoro-settings"
    >
      <div
        className="mb-2 text-[12px] font-semibold"
        style={{ color: "var(--ink-light)" }}
      >
        포모도로 설정
      </div>
      {SETTING_FIELDS.map(({ key, label, min, max }) => (
        <label
          key={key}
          className="mb-1.5 flex items-center justify-between text-[12px] last:mb-0"
          style={{ color: "var(--ink-muted)" }}
        >
          <span>{label}</span>
          <input
            type="number"
            min={min}
            max={max}
            value={settings[key]}
            onChange={(event) => {
              const val = parseInt(event.target.value, 10);
              if (!Number.isNaN(val) && val >= min && val <= max) {
                onChange({ [key]: val });
              }
            }}
            className="w-[52px] rounded border bg-transparent px-1.5 py-0.5 text-center font-mono text-[12px] outline-none"
            style={{ borderColor: "var(--border)", color: "var(--ink-light)" }}
          />
        </label>
      ))}
    </div>
  );
}

/** Wraps the settings button + popover; closes on outside click. */
function PomodoroSettingsButton({
  settings,
  onChange,
}: {
  settings: PomodoroSettings;
  onChange: (patch: Partial<PomodoroSettings>) => void;
}) {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    function handleClickOutside(event: MouseEvent) {
      if (
        wrapperRef.current &&
        !wrapperRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  return (
    <span ref={wrapperRef} className="relative">
      <button
        type="button"
        className="inline-flex h-6 w-6 items-center justify-center rounded-[5px] transition-colors hover:bg-black/5"
        style={{ color: "var(--ink-muted)" }}
        onClick={() => setOpen((prev) => !prev)}
        aria-label="포모도로 설정"
        title="포모도로 설정"
      >
        <Settings size={13} />
      </button>
      {open && (
        <PomodoroSettingsPanel settings={settings} onChange={onChange} />
      )}
    </span>
  );
}

const PHASE_NOTIFICATION_LABEL: Record<PomodoroPhase, { icon: string; text: string }> = {
  work: { icon: "🍅", text: "집중 시작!" },
  short_break: { icon: "☕", text: "휴식 시간!" },
  long_break: { icon: "🌿", text: "긴 휴식!" },
};

/**
 * Returns the tinted background for the play button in its paused state,
 * matching the current pomodoro phase color at 8% opacity.
 */
function phasePlayBackground(phase: PomodoroPhase): string {
  switch (phase) {
    case "work":
      return "color-mix(in srgb, var(--coral) 8%, transparent)";
    case "short_break":
      return "color-mix(in srgb, var(--success) 8%, transparent)";
    case "long_break":
      return "color-mix(in srgb, var(--info) 8%, transparent)";
  }
}

function updatePhaseNotificationState(
  phaseChanged: boolean,
  justStarted: boolean,
  phase: PomodoroPhase,
  minutesMap: Record<PomodoroPhase, number>,
  notifiedPhaseRef: MutableRefObject<string | null>,
  prevPhaseRef: MutableRefObject<PomodoroPhase>,
  setPhaseNotification: Dispatch<SetStateAction<{
    phase: PomodoroPhase;
    minutes: number;
  } | null>>,
) {
  if (phaseChanged) {
    // Phase auto-transition or skip -> always notify
    setPhaseNotification({
      phase,
      minutes: minutesMap[phase],
    });
    notifiedPhaseRef.current = phase;
    prevPhaseRef.current = phase;
    return;
  }

  if (justStarted && notifiedPhaseRef.current !== phase) {
    // First start of a phase (e.g., initial play after page load)
    setPhaseNotification({
      phase,
      minutes: minutesMap[phase],
    });
    notifiedPhaseRef.current = phase;
  }
}

function PomodoroTimerDisplay() {
  const pomodoro = usePomodoro();
  const [phaseNotification, setPhaseNotification] = useState<{
    phase: PomodoroPhase;
    minutes: number;
  } | null>(null);

  const prevPhaseRef = useRef(pomodoro.phase);
  const prevRunningRef = useRef(pomodoro.isRunning);
  // Tracks whether a notification was already shown for the current phase
  const notifiedPhaseRef = useRef<string | null>(null);

  useEffect(() => {
    const phaseChanged = prevPhaseRef.current !== pomodoro.phase;
    const justStarted = pomodoro.isRunning && !prevRunningRef.current;

    const minutesMap = {
      work: pomodoro.settings.workMinutes,
      short_break: pomodoro.settings.shortBreakMinutes,
      long_break: pomodoro.settings.longBreakMinutes,
    } as const;

    updatePhaseNotificationState(
      phaseChanged,
      justStarted,
      pomodoro.phase,
      minutesMap,
      notifiedPhaseRef,
      prevPhaseRef,
      setPhaseNotification,
    );

    prevRunningRef.current = pomodoro.isRunning;
  }, [pomodoro.phase, pomodoro.isRunning, pomodoro.settings]);

  useEffect(() => {
    if (!phaseNotification) return;
    const timer = setTimeout(() => setPhaseNotification(null), 3000);
    return () => clearTimeout(timer);
  }, [phaseNotification]);

  const phaseDisplay = POMODORO_PHASE_DISPLAY[pomodoro.phase];

  // Session dots: show position within current cycle
  const cycleLength = pomodoro.settings.sessionsBeforeLongBreak;
  const cyclePosition = pomodoro.completedSessions % cycleLength;
  const tomatoCount = cyclePosition === 0 && pomodoro.completedSessions > 0
    ? cycleLength
    : cyclePosition;

  return (
    <span className="relative inline-flex items-center gap-2 text-[13px]">
      {/* Phase transition tooltip */}
      {phaseNotification && (
        <button
          type="button"
          className="animate-slide-up absolute bottom-full right-0 mb-1.5 cursor-pointer whitespace-nowrap rounded-[6px] px-2.5 py-1 text-[11px] font-semibold"
          style={{
            background: "var(--bg-alt)",
            border: "1px solid var(--border)",
            color: POMODORO_PHASE_DISPLAY[phaseNotification.phase].color,
          }}
          onClick={() => setPhaseNotification(null)}
          data-testid="phase-notification-card"
        >
          {PHASE_NOTIFICATION_LABEL[phaseNotification.phase].icon}{" "}
          {PHASE_NOTIFICATION_LABEL[phaseNotification.phase].text}{" "}
          <span style={{ color: "var(--ink-muted)" }}>
            {phaseNotification.minutes}분
          </span>
        </button>
      )}

      {/* Play/Pause -> uses phase color */}
      <button
        type="button"
        className="inline-flex h-7 w-7 items-center justify-center rounded-[6px]"
        style={{
          background: pomodoro.isRunning ? "none" : phasePlayBackground(pomodoro.phase),
          color: pomodoro.isRunning ? "var(--ink-muted)" : phaseDisplay.color,
        }}
        onClick={pomodoro.toggle}
        aria-label={pomodoro.isRunning ? "타이머 일시정지" : "타이머 시작"}
      >
        {pomodoro.isRunning ? <Pause size={14} /> : <Play size={14} />}
      </button>

      {/* Countdown -> mono font sits ~1px higher than Korean glyphs */}
      <span
        className="font-mono text-[14px] leading-none font-semibold translate-y-px"
        style={{ color: phaseDisplay.color }}
        data-testid="pomodoro-countdown"
      >
        {formatCountdown(pomodoro.remainingSeconds)}
      </span>

      {/* Phase label -> pure text, no badge background */}
      <span
        className="text-[11px] leading-none font-semibold"
        style={{ color: phaseDisplay.color }}
        data-testid="pomodoro-phase-label"
      >
        {phaseDisplay.label}
      </span>

      {/* Session tomatoes -> cycle-based */}
      {tomatoCount > 0 && (
        <span
          className="text-[12px] leading-none -translate-y-px"
          data-testid="pomodoro-session-count"
        >
          {"🍅".repeat(tomatoCount)}
        </span>
      )}

      {/* Skip */}
      <button
        type="button"
        className="inline-flex h-6 w-6 items-center justify-center rounded-[5px] transition-colors hover:bg-black/5"
        style={{ color: "var(--ink-muted)" }}
        onClick={pomodoro.skip}
        aria-label="페이즈 건너뛰기"
        title="페이즈 건너뛰기"
      >
        <SkipForward size={13} />
      </button>

      {/* Settings */}
      <PomodoroSettingsButton
        settings={pomodoro.settings}
        onChange={pomodoro.updateSettings}
      />
    </span>
  );
}

export function EditorFooter({
  charCount,
  charCountWithSpaces,
  paragraphCount,
  targetChars,
  focusMode,
  onTargetChange,
}: EditorFooterProps) {
  const percentage =
    targetChars > 0 ? Math.round((charCount / targetChars) * 100) : 0;
  const reachedTarget = percentage >= 100;
  const barWidth = Math.min(100, percentage);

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
      <span className="inline-flex items-center gap-3 text-[13px]">
        <span>
          <span
            className="font-mono text-[15px] font-semibold"
            style={{ color: "var(--coral)" }}
          >
            {charCount.toLocaleString()}
          </span>
          <span className="ml-[5px]" style={{ color: "var(--ink-muted)" }}>자</span>
        </span>

        <StatDivider />

        <span style={{ color: "var(--ink-muted)" }}>
          공백 포함{" "}
          <span className="font-mono font-medium" style={{ color: "var(--ink-light)" }}>
            {charCountWithSpaces.toLocaleString()}
          </span>
        </span>

        <StatDivider />

        <span style={{ color: "var(--ink-muted)" }}>
          문단{" "}
          <span className="font-mono font-medium" style={{ color: "var(--ink-light)" }}>
            {paragraphCount.toLocaleString()}
          </span>
        </span>
      </span>

      {/* Divider */}
      <div
        className="h-[18px] w-px"
        style={{ background: "var(--border-light)" }}
      />

      {/* ── Target progress ── */}
      <span className="text-[13px]">
        <span
          className="mr-2.5 inline-block h-[8px] w-[88px] overflow-hidden rounded-sm"
          style={{ background: "var(--border-light)", verticalAlign: "1px" }}
          data-testid="progress-bar-track"
        >
          <span
            className="block h-full rounded-sm transition-[width] duration-400"
            style={{
              width: `${barWidth}%`,
              background: reachedTarget ? "var(--success)" : "var(--coral)",
            }}
            data-testid="progress-bar-fill"
          />
        </span>
        <span
          className="mr-2.5 font-mono font-semibold"
          style={{
            color: reachedTarget ? "var(--success)" : "var(--ink-muted)",
          }}
        >
          {percentage}%
        </span>
        {editingTarget ? (
          <span style={{ color: "var(--ink-muted)" }}>
            <input
              ref={targetInputRef}
              type="text"
              inputMode="numeric"
              value={targetDraft}
              onChange={(event) => setTargetDraft(event.target.value)}
              onBlur={commitTarget}
              onKeyDown={handleTargetKeyDown}
              className="w-[75px] rounded border border-coral bg-surface px-[5px] py-px text-center font-mono text-[13px] font-semibold text-ink outline-none"
            />
            <span className="ml-[3px]">자 목표</span>
          </span>
        ) : (
          <button
            type="button"
            onClick={() => {
              setTargetDraft(String(targetChars));
              setEditingTarget(true);
            }}
            className="border-b border-dashed border-transparent transition-colors hover:border-ink-muted"
            style={{ color: "var(--ink-muted)" }}
            title="목표 글자수 변경"
          >
            {targetChars.toLocaleString()}자 목표
          </button>
        )}
      </span>

      {/* Spacer */}
      <div className="flex-1" />

      {/* ── Pomodoro Timer ── */}
      <PomodoroTimerDisplay />
    </footer>
  );
}

"use client";

import type { Dispatch, MutableRefObject, SetStateAction } from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { z } from "zod";
import type { PomodoroPhase, PomodoroSettings } from "@/features/editor/types";
import { DEFAULT_POMODORO_SETTINGS } from "@/features/editor/types";
import { logger } from "@/core/utils/logger";

const SETTINGS_KEY = "revis:pomodoroSettings";
const SESSIONS_KEY = "revis:pomodoroSessions";

const pomodoroSettingsSchema = z.object({
  workMinutes: z.number().optional(),
  shortBreakMinutes: z.number().optional(),
  longBreakMinutes: z.number().optional(),
  sessionsBeforeLongBreak: z.number().optional(),
});

const storedSessionsSchema = z.object({
  date: z.string(),
  count: z.number(),
});

type StoredSessions = z.infer<typeof storedSessionsSchema>;

function todayDateString(): string {
  return new Date().toISOString().slice(0, 10);
}

function loadSettings(): PomodoroSettings {
  if (typeof window === "undefined") return DEFAULT_POMODORO_SETTINGS;
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_POMODORO_SETTINGS;
    const result = pomodoroSettingsSchema.safeParse(JSON.parse(raw));
    if (!result.success) return DEFAULT_POMODORO_SETTINGS;
    const parsed = result.data;
    return {
      workMinutes: parsed.workMinutes ?? DEFAULT_POMODORO_SETTINGS.workMinutes,
      shortBreakMinutes: parsed.shortBreakMinutes ?? DEFAULT_POMODORO_SETTINGS.shortBreakMinutes,
      longBreakMinutes: parsed.longBreakMinutes ?? DEFAULT_POMODORO_SETTINGS.longBreakMinutes,
      sessionsBeforeLongBreak: parsed.sessionsBeforeLongBreak ?? DEFAULT_POMODORO_SETTINGS.sessionsBeforeLongBreak,
    };
  } catch (error: unknown) {
    logger.warn("pomodoro.load_settings_failed", undefined, error);
    return DEFAULT_POMODORO_SETTINGS;
  }
}

function loadSessions(): number {
  if (typeof window === "undefined") return 0;
  try {
    const raw = localStorage.getItem(SESSIONS_KEY);
    if (!raw) return 0;
    const result = storedSessionsSchema.safeParse(JSON.parse(raw));
    if (!result.success) return 0;
    if (result.data.date !== todayDateString()) return 0;
    return result.data.count;
  } catch (error: unknown) {
    logger.warn("pomodoro.load_sessions_failed", undefined, error);
    return 0;
  }
}

function persistSettings(settings: PomodoroSettings): void {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

function persistSessions(count: number): void {
  const payload: StoredSessions = { date: todayDateString(), count };
  localStorage.setItem(SESSIONS_KEY, JSON.stringify(payload));
}

function phaseSeconds(phase: PomodoroPhase, settings: PomodoroSettings): number {
  switch (phase) {
    case "work":
      return settings.workMinutes * 60;
    case "short_break":
      return settings.shortBreakMinutes * 60;
    case "long_break":
      return settings.longBreakMinutes * 60;
  }
}

/** Extracted to avoid lint false positive for setState-in-effect. */
function hydrateFromStorage(
  setSettings: Dispatch<SetStateAction<PomodoroSettings>>,
  setRemainingSeconds: Dispatch<SetStateAction<number>>,
  setCompletedSessions: Dispatch<SetStateAction<number>>,
  settingsRef: MutableRefObject<PomodoroSettings>,
) {
  const loaded = loadSettings();
  setSettings(loaded);
  settingsRef.current = loaded;
  setRemainingSeconds(loaded.workMinutes * 60);
  setCompletedSessions(loadSessions());
}

interface UsePomodoroOptions {
  autoStart?: boolean;
}

interface UsePomodoroReturn {
  remainingSeconds: number;
  phase: PomodoroPhase;
  isRunning: boolean;
  completedSessions: number;
  settings: PomodoroSettings;
  toggle: () => void;
  skip: () => void;
  reset: () => void;
  updateSettings: (patch: Partial<PomodoroSettings>) => void;
}

export function usePomodoro({
  autoStart = false,
}: UsePomodoroOptions = {}): UsePomodoroReturn {
  const [settings, setSettings] = useState<PomodoroSettings>(DEFAULT_POMODORO_SETTINGS);
  const [phase, setPhase] = useState<PomodoroPhase>("work");
  const [remainingSeconds, setRemainingSeconds] = useState(DEFAULT_POMODORO_SETTINGS.workMinutes * 60);
  const [isRunning, setIsRunning] = useState(autoStart);
  const [completedSessions, setCompletedSessions] = useState(0);

  // Refs for synchronous reads in callbacks (synced via effects)
  const settingsRef = useRef(settings);
  const phaseRef = useRef(phase);
  const sessionsRef = useRef(completedSessions);
  const wasRunningBeforeHide = useRef(false);

  useEffect(() => { settingsRef.current = settings; }, [settings]);
  useEffect(() => { phaseRef.current = phase; }, [phase]);
  useEffect(() => { sessionsRef.current = completedSessions; }, [completedSessions]);

  // Load persisted state after hydration — helper avoids lint false positive
  useEffect(() => {
    hydrateFromStorage(setSettings, setRemainingSeconds, setCompletedSessions, settingsRef);
  }, []);

  const advancePhase = useCallback(() => {
    const currentPhase = phaseRef.current;
    const currentSettings = settingsRef.current;

    if (currentPhase === "work") {
      const nextSessions = sessionsRef.current + 1;
      setCompletedSessions(nextSessions);
      sessionsRef.current = nextSessions;
      persistSessions(nextSessions);

      const isLongBreak = nextSessions % currentSettings.sessionsBeforeLongBreak === 0;
      const nextPhase: PomodoroPhase = isLongBreak ? "long_break" : "short_break";
      setPhase(nextPhase);
      phaseRef.current = nextPhase;
      setRemainingSeconds(phaseSeconds(nextPhase, currentSettings));
    } else {
      // Break finished → back to work
      setPhase("work");
      phaseRef.current = "work";
      setRemainingSeconds(phaseSeconds("work", currentSettings));
    }
  }, []);

  // Countdown tick
  useEffect(() => {
    if (!isRunning) return;

    const intervalId = setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          advancePhase();
          return 0;
        }
        return prev - 1;
      });
    }, 1_000);

    return () => clearInterval(intervalId);
  }, [isRunning, advancePhase]);

  // Visibility change: pause on hidden, resume on visible
  useEffect(() => {
    function onVisibilityChange() {
      if (document.visibilityState === "hidden") {
        wasRunningBeforeHide.current = isRunning;
        if (isRunning) setIsRunning(false);
      } else if (document.visibilityState === "visible") {
        if (wasRunningBeforeHide.current) setIsRunning(true);
      }
    }

    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, [isRunning]);

  const toggle = useCallback(() => {
    setIsRunning((prev) => !prev);
  }, []);

  const skip = useCallback(() => {
    advancePhase();
  }, [advancePhase]);

  const reset = useCallback(() => {
    setRemainingSeconds(phaseSeconds(phaseRef.current, settingsRef.current));
    setIsRunning(false);
  }, []);

  const updateSettings = useCallback((patch: Partial<PomodoroSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      settingsRef.current = next;
      persistSettings(next);
      return next;
    });
    // If timer is not running, update remaining seconds to reflect new duration
    setIsRunning((running) => {
      if (!running) {
        setRemainingSeconds(phaseSeconds(phaseRef.current, settingsRef.current));
      }
      return running;
    });
  }, []);

  return {
    remainingSeconds,
    phase,
    isRunning,
    completedSessions,
    settings,
    toggle,
    skip,
    reset,
    updateSettings,
  };
}

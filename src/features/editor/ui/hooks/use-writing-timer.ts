"use client";

import { useCallback, useEffect, useRef, useState } from "react";

interface UseWritingTimerOptions {
  initialSeconds: number;
  autoStart?: boolean;
}

interface UseWritingTimerReturn {
  isRunning: boolean;
  toggle: () => void;
  consumeDelta: () => number;
  reset: (seconds: number) => void;
}

/**
 * Tracks cumulative writing time with pause/resume and visibility awareness.
 *
 * - Ticks every second while running
 * - Auto-pauses when the page becomes hidden, resumes when visible
 * - `consumeDelta()` returns seconds since last consume (for autosave payloads)
 */
export function useWritingTimer({
  initialSeconds,
  autoStart = true,
}: UseWritingTimerOptions): UseWritingTimerReturn {
  const [isRunning, setIsRunning] = useState(autoStart);
  const elapsedRef = useRef(initialSeconds);

  // Tracks whether the timer was running before a visibility hide
  const wasRunningBeforeHide = useRef(false);

  // Accumulates seconds since the last `consumeDelta()` call
  const deltaRef = useRef(0);

  const toggle = useCallback(() => {
    setIsRunning((prev) => !prev);
  }, []);

  const consumeDelta = useCallback((): number => {
    const accumulated = deltaRef.current;
    deltaRef.current = 0;
    return accumulated;
  }, []);

  // Tick interval
  useEffect(() => {
    if (!isRunning) return;

    const intervalId = setInterval(() => {
      elapsedRef.current += 1;
      deltaRef.current += 1;
    }, 1_000);

    return () => clearInterval(intervalId);
  }, [isRunning]);

  // Visibility change: pause on hidden, resume on visible
  useEffect(() => {
    function onVisibilityChange() {
      if (document.visibilityState === "hidden") {
        wasRunningBeforeHide.current = isRunning;
        if (isRunning) {
          setIsRunning(false);
        }
      } else if (document.visibilityState === "visible") {
        if (wasRunningBeforeHide.current) {
          setIsRunning(true);
        }
      }
    }

    document.addEventListener("visibilitychange", onVisibilityChange);
    return () =>
      document.removeEventListener("visibilitychange", onVisibilityChange);
  }, [isRunning]);

  const reset = useCallback((seconds: number) => {
    elapsedRef.current = seconds;
    deltaRef.current = 0;
  }, []);

  return { isRunning, toggle, consumeDelta, reset };
}

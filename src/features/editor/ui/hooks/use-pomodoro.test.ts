import { renderHook, act } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { usePomodoro } from "./use-pomodoro";

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("usePomodoro", () => {
  it("initializes with default work phase", () => {
    const { result } = renderHook(() => usePomodoro());

    expect(result.current.phase).toBe("work");
    expect(result.current.remainingSeconds).toBe(25 * 60);
    expect(result.current.isRunning).toBe(false);
    expect(result.current.completedSessions).toBe(0);
  });

  it("counts down when running", () => {
    const { result } = renderHook(() => usePomodoro());

    act(() => result.current.toggle());
    expect(result.current.isRunning).toBe(true);

    act(() => vi.advanceTimersByTime(3_000));
    expect(result.current.remainingSeconds).toBe(25 * 60 - 3);
  });

  it("does not count down when paused", () => {
    const { result } = renderHook(() => usePomodoro());

    // Start then pause
    act(() => result.current.toggle());
    act(() => vi.advanceTimersByTime(2_000));
    act(() => result.current.toggle());

    const afterPause = result.current.remainingSeconds;
    act(() => vi.advanceTimersByTime(5_000));
    expect(result.current.remainingSeconds).toBe(afterPause);
  });

  it("transitions from work to short_break", () => {
    const { result } = renderHook(() =>
      usePomodoro({ autoStart: true }),
    );

    // Advance through the entire 25-minute work phase
    act(() => vi.advanceTimersByTime(25 * 60 * 1_000));

    expect(result.current.phase).toBe("short_break");
    expect(result.current.completedSessions).toBe(1);
    expect(result.current.remainingSeconds).toBe(5 * 60);
  });

  it("transitions to long_break after N sessions", () => {
    const { result } = renderHook(() =>
      usePomodoro({ autoStart: true }),
    );

    // Complete 4 work+break cycles (default sessionsBeforeLongBreak = 4)
    for (let i = 0; i < 3; i++) {
      // Work phase
      act(() => vi.advanceTimersByTime(25 * 60 * 1_000));
      // Short break phase
      act(() => vi.advanceTimersByTime(5 * 60 * 1_000));
    }

    // 4th work phase
    act(() => vi.advanceTimersByTime(25 * 60 * 1_000));

    expect(result.current.phase).toBe("long_break");
    expect(result.current.completedSessions).toBe(4);
    expect(result.current.remainingSeconds).toBe(15 * 60);
  });

  it("transitions from break back to work", () => {
    const { result } = renderHook(() =>
      usePomodoro({ autoStart: true }),
    );

    // Complete work → enter short_break
    act(() => vi.advanceTimersByTime(25 * 60 * 1_000));
    expect(result.current.phase).toBe("short_break");

    // Complete short break → back to work
    act(() => vi.advanceTimersByTime(5 * 60 * 1_000));
    expect(result.current.phase).toBe("work");
    expect(result.current.remainingSeconds).toBe(25 * 60);
  });

  it("skip() advances to next phase immediately", () => {
    const { result } = renderHook(() => usePomodoro());

    act(() => result.current.toggle());
    act(() => vi.advanceTimersByTime(5_000));

    // Skip remaining work time
    act(() => result.current.skip());

    expect(result.current.phase).toBe("short_break");
    expect(result.current.completedSessions).toBe(1);
  });

  it("reset() resets current phase timer and pauses", () => {
    const { result } = renderHook(() => usePomodoro());

    act(() => result.current.toggle());
    act(() => vi.advanceTimersByTime(10_000));

    act(() => result.current.reset());

    expect(result.current.remainingSeconds).toBe(25 * 60);
    expect(result.current.isRunning).toBe(false);
    expect(result.current.phase).toBe("work");
  });

  it("persists settings to localStorage", () => {
    const { result } = renderHook(() => usePomodoro());

    act(() => result.current.updateSettings({ workMinutes: 30 }));

    const stored = JSON.parse(localStorage.getItem("revis:pomodoroSettings")!);
    expect(stored.workMinutes).toBe(30);
  });

  it("loads settings from localStorage", () => {
    localStorage.setItem(
      "revis:pomodoroSettings",
      JSON.stringify({ workMinutes: 50, shortBreakMinutes: 10, longBreakMinutes: 20, sessionsBeforeLongBreak: 3 }),
    );

    const { result } = renderHook(() => usePomodoro());

    expect(result.current.settings.workMinutes).toBe(50);
    expect(result.current.remainingSeconds).toBe(50 * 60);
  });

  it("persists completed sessions per day", () => {
    renderHook(() => usePomodoro({ autoStart: true }));

    // Complete one work phase
    act(() => vi.advanceTimersByTime(25 * 60 * 1_000));

    const stored = JSON.parse(localStorage.getItem("revis:pomodoroSessions")!);
    expect(stored.count).toBe(1);
    expect(stored.date).toBe(new Date().toISOString().slice(0, 10));
  });

  it("resets session count when date changes", () => {
    // Store sessions from yesterday
    const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
    localStorage.setItem(
      "revis:pomodoroSessions",
      JSON.stringify({ date: yesterday, count: 5 }),
    );

    const { result } = renderHook(() => usePomodoro());

    expect(result.current.completedSessions).toBe(0);
  });

  it("pauses on visibility hidden and resumes on visible", () => {
    const { result } = renderHook(() => usePomodoro());

    act(() => result.current.toggle());
    expect(result.current.isRunning).toBe(true);

    // Simulate tab hidden
    act(() => {
      Object.defineProperty(document, "visibilityState", {
        value: "hidden",
        writable: true,
      });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(result.current.isRunning).toBe(false);

    // Simulate tab visible
    act(() => {
      Object.defineProperty(document, "visibilityState", {
        value: "visible",
        writable: true,
      });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(result.current.isRunning).toBe(true);
  });

  it("updateSettings resets remaining when paused", () => {
    const { result } = renderHook(() => usePomodoro());

    // Not running — update work minutes
    act(() => result.current.updateSettings({ workMinutes: 45 }));
    expect(result.current.remainingSeconds).toBe(45 * 60);
  });
});

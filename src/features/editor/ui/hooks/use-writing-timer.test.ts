import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useWritingTimer } from "./use-writing-timer";

describe("useWritingTimer", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("increments elapsed seconds while running", () => {
    const { result } = renderHook(() =>
      useWritingTimer({ initialSeconds: 0, autoStart: true }),
    );

    expect(result.current.elapsedSeconds).toBe(0);
    expect(result.current.isRunning).toBe(true);

    act(() => {
      vi.advanceTimersByTime(3_000);
    });

    expect(result.current.elapsedSeconds).toBe(3);
  });

  it("starts from initialSeconds", () => {
    const { result } = renderHook(() =>
      useWritingTimer({ initialSeconds: 120, autoStart: true }),
    );

    expect(result.current.elapsedSeconds).toBe(120);

    act(() => {
      vi.advanceTimersByTime(5_000);
    });

    expect(result.current.elapsedSeconds).toBe(125);
  });

  it("does not auto-start when autoStart is false", () => {
    const { result } = renderHook(() =>
      useWritingTimer({ initialSeconds: 0, autoStart: false }),
    );

    expect(result.current.isRunning).toBe(false);

    act(() => {
      vi.advanceTimersByTime(5_000);
    });

    expect(result.current.elapsedSeconds).toBe(0);
  });

  it("toggle() pauses and resumes the timer", () => {
    const { result } = renderHook(() =>
      useWritingTimer({ initialSeconds: 0, autoStart: true }),
    );

    act(() => {
      vi.advanceTimersByTime(2_000);
    });
    expect(result.current.elapsedSeconds).toBe(2);

    // Pause
    act(() => {
      result.current.toggle();
    });
    expect(result.current.isRunning).toBe(false);

    act(() => {
      vi.advanceTimersByTime(3_000);
    });
    // Should not have advanced while paused
    expect(result.current.elapsedSeconds).toBe(2);

    // Resume
    act(() => {
      result.current.toggle();
    });
    expect(result.current.isRunning).toBe(true);

    act(() => {
      vi.advanceTimersByTime(2_000);
    });
    expect(result.current.elapsedSeconds).toBe(4);
  });

  it("consumeDelta() returns accumulated seconds and resets", () => {
    const { result } = renderHook(() =>
      useWritingTimer({ initialSeconds: 0, autoStart: true }),
    );

    act(() => {
      vi.advanceTimersByTime(5_000);
    });

    let delta: number;
    act(() => {
      delta = result.current.consumeDelta();
    });
    expect(delta!).toBe(5);

    // After consuming, delta resets to 0
    act(() => {
      delta = result.current.consumeDelta();
    });
    expect(delta!).toBe(0);

    // Continue accumulating
    act(() => {
      vi.advanceTimersByTime(3_000);
    });
    act(() => {
      delta = result.current.consumeDelta();
    });
    expect(delta!).toBe(3);
  });

  it("pauses on document hidden event", () => {
    const { result } = renderHook(() =>
      useWritingTimer({ initialSeconds: 0, autoStart: true }),
    );

    act(() => {
      vi.advanceTimersByTime(2_000);
    });
    expect(result.current.elapsedSeconds).toBe(2);

    // Simulate page hidden
    act(() => {
      Object.defineProperty(document, "visibilityState", {
        value: "hidden",
        writable: true,
        configurable: true,
      });
      document.dispatchEvent(new Event("visibilitychange"));
    });

    expect(result.current.isRunning).toBe(false);

    act(() => {
      vi.advanceTimersByTime(5_000);
    });
    // Should not increment while hidden
    expect(result.current.elapsedSeconds).toBe(2);
  });

  it("resumes on document visible if it was running before hide", () => {
    const { result } = renderHook(() =>
      useWritingTimer({ initialSeconds: 0, autoStart: true }),
    );

    act(() => {
      vi.advanceTimersByTime(2_000);
    });

    // Hide
    act(() => {
      Object.defineProperty(document, "visibilityState", {
        value: "hidden",
        writable: true,
        configurable: true,
      });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(result.current.isRunning).toBe(false);

    // Show
    act(() => {
      Object.defineProperty(document, "visibilityState", {
        value: "visible",
        writable: true,
        configurable: true,
      });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(result.current.isRunning).toBe(true);

    act(() => {
      vi.advanceTimersByTime(3_000);
    });
    expect(result.current.elapsedSeconds).toBe(5);
  });

  it("does not resume on visible if timer was manually paused before hide", () => {
    const { result } = renderHook(() =>
      useWritingTimer({ initialSeconds: 0, autoStart: true }),
    );

    // Manually pause
    act(() => {
      result.current.toggle();
    });
    expect(result.current.isRunning).toBe(false);

    // Hide
    act(() => {
      Object.defineProperty(document, "visibilityState", {
        value: "hidden",
        writable: true,
        configurable: true,
      });
      document.dispatchEvent(new Event("visibilitychange"));
    });

    // Show — should NOT resume because it was manually paused
    act(() => {
      Object.defineProperty(document, "visibilityState", {
        value: "visible",
        writable: true,
        configurable: true,
      });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(result.current.isRunning).toBe(false);
  });
});

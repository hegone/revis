// src/features/codex/ui/hooks/__tests__/use-codex-auto-save.dom.test.ts
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useCodexAutoSave } from "../use-codex-auto-save";

describe("useCodexAutoSave", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns idle state initially", () => {
    const saveFn = vi.fn().mockResolvedValue({ success: true });
    const { result } = renderHook(() => useCodexAutoSave({ saveFn }));
    expect(result.current.saveState).toBe("idle");
  });

  it("debounces save calls by 1 second", async () => {
    const saveFn = vi.fn().mockResolvedValue({ success: true });
    const { result } = renderHook(() => useCodexAutoSave({ saveFn }));

    act(() => {
      result.current.queueSave({ name: "test" });
    });
    expect(result.current.saveState).toBe("dirty");
    expect(saveFn).not.toHaveBeenCalled();

    await act(async () => {
      vi.advanceTimersByTime(1000);
    });
    expect(saveFn).toHaveBeenCalledWith({ name: "test" });
  });

  it("coalesces rapid updates into one save", async () => {
    const saveFn = vi.fn().mockResolvedValue({ success: true });
    const { result } = renderHook(() => useCodexAutoSave({ saveFn }));

    act(() => {
      result.current.queueSave({ name: "a" });
    });
    act(() => {
      result.current.queueSave({ name: "ab" });
    });
    act(() => {
      result.current.queueSave({ name: "abc" });
    });

    await act(async () => {
      vi.advanceTimersByTime(1000);
    });
    expect(saveFn).toHaveBeenCalledTimes(1);
    expect(saveFn).toHaveBeenCalledWith({ name: "abc" });
  });

  it("transitions to saved state on success", async () => {
    const saveFn = vi.fn().mockResolvedValue({ success: true });
    const { result } = renderHook(() => useCodexAutoSave({ saveFn }));

    act(() => {
      result.current.queueSave({ name: "test" });
    });
    await act(async () => {
      vi.advanceTimersByTime(1000);
    });
    expect(result.current.saveState).toBe("saved");
  });

  it("transitions to error state on failure", async () => {
    const saveFn = vi.fn().mockResolvedValue({ success: false, error: { message: "fail" } });
    const { result } = renderHook(() => useCodexAutoSave({ saveFn }));

    act(() => {
      result.current.queueSave({ name: "test" });
    });
    await act(async () => {
      vi.advanceTimersByTime(1000);
    });
    expect(result.current.saveState).toBe("error");
  });

  it("flushes immediately when requested", async () => {
    const saveFn = vi.fn().mockResolvedValue({ success: true });
    const { result } = renderHook(() => useCodexAutoSave({ saveFn }));

    act(() => {
      result.current.queueSave({ name: "test" });
    });
    await act(async () => {
      await result.current.flush();
    });
    expect(saveFn).toHaveBeenCalledTimes(1);
  });
});

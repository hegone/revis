import { renderHook, act } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAutosave } from "./use-autosave";
import { AUTOSAVE_DEBOUNCE_MS } from "@/features/editor/types";

function createMockEditor() {
  const listeners = new Map<string, Set<() => void>>();

  return {
    getJSON: vi.fn(() => ({ type: "doc", content: [] })),
    getText: vi.fn(() => "테스트 텍스트"),
    on: vi.fn((event: string, callback: () => void) => {
      if (!listeners.has(event)) {
        listeners.set(event, new Set());
      }
      listeners.get(event)!.add(callback);
    }),
    off: vi.fn((event: string, callback: () => void) => {
      listeners.get(event)?.delete(callback);
    }),
    /** Simulate an editor content change */
    _emitUpdate() {
      listeners.get("update")?.forEach((cb) => cb());
    },
  };
}

type MockEditor = ReturnType<typeof createMockEditor>;

function createSuccessAutosave(savedAt = "2026-02-28T12:00:00Z", version = 2) {
  return vi.fn().mockResolvedValue({
    success: true,
    data: { savedAt, version },
  });
}

function createErrorAutosave(code = "CONCURRENT_UPDATE", message = "충돌 발생") {
  return vi.fn().mockResolvedValue({
    success: false,
    error: { code, message },
  });
}

describe("useAutosave", () => {
  let mockEditor: MockEditor;

  beforeEach(() => {
    vi.useFakeTimers();
    mockEditor = createMockEditor();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("starts in idle state", () => {
    const autosaveFn = createSuccessAutosave();

    const { result } = renderHook(() =>
      useAutosave({
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        editor: mockEditor as any,
        workId: "w1",
        episodeId: "e1",
        initialVersion: 1,
        autosaveFn,
        autosaveEndpoint: "/api/works/w1/episodes/e1",
      }),
    );

    expect(result.current.saveState).toBe("idle");
    expect(result.current.lastSavedAt).toBeNull();
    expect(result.current.currentVersion).toBe(1);
  });

  it("transitions to dirty on editor update", () => {
    const autosaveFn = createSuccessAutosave();

    const { result } = renderHook(() =>
      useAutosave({
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        editor: mockEditor as any,
        workId: "w1",
        episodeId: "e1",
        initialVersion: 1,
        autosaveFn,
        autosaveEndpoint: "/api/works/w1/episodes/e1",
      }),
    );

    act(() => {
      mockEditor._emitUpdate();
    });

    expect(result.current.saveState).toBe("dirty");
  });

  it("fires autosave after debounce period", async () => {
    const autosaveFn = createSuccessAutosave("2026-02-28T12:00:00Z", 2);

    const { result } = renderHook(() =>
      useAutosave({
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        editor: mockEditor as any,
        workId: "w1",
        episodeId: "e1",
        initialVersion: 1,
        autosaveFn,
        autosaveEndpoint: "/api/works/w1/episodes/e1",
      }),
    );

    act(() => {
      mockEditor._emitUpdate();
    });

    expect(autosaveFn).not.toHaveBeenCalled();

    // Advance past debounce
    await act(async () => {
      vi.advanceTimersByTime(AUTOSAVE_DEBOUNCE_MS);
    });

    expect(autosaveFn).toHaveBeenCalledTimes(1);
    expect(autosaveFn).toHaveBeenCalledWith({
      contentJson: { type: "doc", content: [] },
      contentText: "테스트 텍스트",
      writingTimeDeltaSeconds: 0,
      clientVersion: 1,
    });
    expect(result.current.saveState).toBe("saved");
    expect(result.current.currentVersion).toBe(2);
    expect(result.current.lastSavedAt).toEqual(new Date("2026-02-28T12:00:00Z"));
  });

  it("resets debounce timer on rapid changes (only one save)", async () => {
    const autosaveFn = createSuccessAutosave("2026-02-28T12:00:00Z", 2);

    renderHook(() =>
      useAutosave({
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        editor: mockEditor as any,
        workId: "w1",
        episodeId: "e1",
        initialVersion: 1,
        autosaveFn,
        autosaveEndpoint: "/api/works/w1/episodes/e1",
      }),
    );

    // Simulate rapid typing: emit updates every 5s, 4 times
    for (let i = 0; i < 4; i++) {
      act(() => {
        mockEditor._emitUpdate();
        vi.advanceTimersByTime(5_000);
      });
    }

    // Not enough time since last update
    expect(autosaveFn).not.toHaveBeenCalled();

    // Advance remaining time after last update (30s total)
    await act(async () => {
      vi.advanceTimersByTime(AUTOSAVE_DEBOUNCE_MS);
    });

    expect(autosaveFn).toHaveBeenCalledTimes(1);
  });

  it("transitions to error state on save failure", async () => {
    const autosaveFn = createErrorAutosave("CONCURRENT_UPDATE", "충돌 발생");
    const onSaveError = vi.fn();

    const { result } = renderHook(() =>
      useAutosave({
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        editor: mockEditor as any,
        workId: "w1",
        episodeId: "e1",
        initialVersion: 1,
        autosaveFn,
        autosaveEndpoint: "/api/works/w1/episodes/e1",
        onSaveError,
      }),
    );

    act(() => {
      mockEditor._emitUpdate();
    });

    await act(async () => {
      vi.advanceTimersByTime(AUTOSAVE_DEBOUNCE_MS);
    });

    expect(result.current.saveState).toBe("error");
    expect(onSaveError).toHaveBeenCalledWith("CONCURRENT_UPDATE", "충돌 발생");
  });

  it("calls onSaveSuccess callback on successful save", async () => {
    const autosaveFn = createSuccessAutosave("2026-02-28T14:30:00Z", 5);
    const onSaveSuccess = vi.fn();

    renderHook(() =>
      useAutosave({
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        editor: mockEditor as any,
        workId: "w1",
        episodeId: "e1",
        initialVersion: 4,
        autosaveFn,
        autosaveEndpoint: "/api/works/w1/episodes/e1",
        onSaveSuccess,
      }),
    );

    act(() => {
      mockEditor._emitUpdate();
    });

    await act(async () => {
      vi.advanceTimersByTime(AUTOSAVE_DEBOUNCE_MS);
    });

    expect(onSaveSuccess).toHaveBeenCalledWith("2026-02-28T14:30:00Z", 5);
  });

  it("manual save cancels debounce, fires immediately, and returns success", async () => {
    const autosaveFn = createSuccessAutosave("2026-02-28T12:00:00Z", 2);
    const createSnapshotFn = vi.fn().mockResolvedValue(undefined);

    const { result } = renderHook(() =>
      useAutosave({
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        editor: mockEditor as any,
        workId: "w1",
        episodeId: "e1",
        initialVersion: 1,
        autosaveFn,
        autosaveEndpoint: "/api/works/w1/episodes/e1",
        createSnapshotFn,
      }),
    );

    // Start typing → dirty → debounce starts
    act(() => {
      mockEditor._emitUpdate();
    });

    expect(result.current.saveState).toBe("dirty");

    // Manual save before debounce fires
    let saveSucceeded = false;
    await act(async () => {
      saveSucceeded = await result.current.triggerManualSave();
    });

    expect(saveSucceeded).toBe(true);
    expect(autosaveFn).toHaveBeenCalledTimes(1);
    expect(createSnapshotFn).toHaveBeenCalledWith("manual");

    // Advance past original debounce — should NOT fire a second save
    await act(async () => {
      vi.advanceTimersByTime(AUTOSAVE_DEBOUNCE_MS);
    });

    expect(autosaveFn).toHaveBeenCalledTimes(1);
  });

  it("manual save returns false when save fails", async () => {
    const autosaveFn = createErrorAutosave("NETWORK_ERROR", "저장 실패");

    const { result } = renderHook(() =>
      useAutosave({
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        editor: mockEditor as any,
        workId: "w1",
        episodeId: "e1",
        initialVersion: 1,
        autosaveFn,
        autosaveEndpoint: "/api/works/w1/episodes/e1",
      }),
    );

    let saveSucceeded = true;
    await act(async () => {
      saveSucceeded = await result.current.triggerManualSave();
    });

    expect(saveSucceeded).toBe(false);
    expect(result.current.saveState).toBe("error");
  });

  it("does not create snapshot for debounced autosave", async () => {
    const autosaveFn = createSuccessAutosave("2026-02-28T12:00:00Z", 2);
    const createSnapshotFn = vi.fn().mockResolvedValue(undefined);

    renderHook(() =>
      useAutosave({
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        editor: mockEditor as any,
        workId: "w1",
        episodeId: "e1",
        initialVersion: 1,
        autosaveFn,
        autosaveEndpoint: "/api/works/w1/episodes/e1",
        createSnapshotFn,
      }),
    );

    act(() => {
      mockEditor._emitUpdate();
    });

    await act(async () => {
      vi.advanceTimersByTime(AUTOSAVE_DEBOUNCE_MS);
    });

    expect(autosaveFn).toHaveBeenCalledTimes(1);
    expect(createSnapshotFn).not.toHaveBeenCalled();
  });

  it("retrySave clears error state and retries", async () => {
    let callCount = 0;
    const autosaveFn = vi.fn().mockImplementation(() => {
      callCount++;
      if (callCount === 1) {
        return Promise.resolve({
          success: false,
          error: { code: "NETWORK_ERROR", message: "네트워크 오류" },
        });
      }
      return Promise.resolve({
        success: true,
        data: { savedAt: "2026-02-28T12:00:00Z", version: 2 },
      });
    });

    const { result } = renderHook(() =>
      useAutosave({
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        editor: mockEditor as any,
        workId: "w1",
        episodeId: "e1",
        initialVersion: 1,
        autosaveFn,
        autosaveEndpoint: "/api/works/w1/episodes/e1",
      }),
    );

    // Trigger save → error
    act(() => {
      mockEditor._emitUpdate();
    });

    await act(async () => {
      vi.advanceTimersByTime(AUTOSAVE_DEBOUNCE_MS);
    });

    expect(result.current.saveState).toBe("error");

    // Retry → success
    await act(async () => {
      result.current.retrySave();
    });

    expect(result.current.saveState).toBe("saved");
    expect(result.current.currentVersion).toBe(2);
  });

  it("consumes writing time delta on save", async () => {
    const autosaveFn = createSuccessAutosave();
    const consumeTimerDelta = vi.fn().mockReturnValue(45);

    renderHook(() =>
      useAutosave({
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        editor: mockEditor as any,
        workId: "w1",
        episodeId: "e1",
        initialVersion: 1,
        autosaveFn,
        autosaveEndpoint: "/api/works/w1/episodes/e1",
        consumeTimerDelta,
      }),
    );

    act(() => {
      mockEditor._emitUpdate();
    });

    await act(async () => {
      vi.advanceTimersByTime(AUTOSAVE_DEBOUNCE_MS);
    });

    expect(consumeTimerDelta).toHaveBeenCalled();
    expect(autosaveFn).toHaveBeenCalledWith(
      expect.objectContaining({ writingTimeDeltaSeconds: 45 }),
    );
  });

  it("unsubscribes from editor on unmount", () => {
    const autosaveFn = createSuccessAutosave();

    const { unmount } = renderHook(() =>
      useAutosave({
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        editor: mockEditor as any,
        workId: "w1",
        episodeId: "e1",
        initialVersion: 1,
        autosaveFn,
        autosaveEndpoint: "/api/works/w1/episodes/e1",
      }),
    );

    expect(mockEditor.on).toHaveBeenCalledWith("update", expect.any(Function));

    unmount();

    expect(mockEditor.off).toHaveBeenCalledWith("update", expect.any(Function));
  });

  it("flushes via keepalive fetch on unmount when dirty", () => {
    const autosaveFn = createSuccessAutosave();
    const fetchSpy = vi.fn().mockResolvedValue(new Response());
    vi.stubGlobal("fetch", fetchSpy);

    const { unmount } = renderHook(() =>
      useAutosave({
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        editor: mockEditor as any,
        workId: "w1",
        episodeId: "e1",
        initialVersion: 1,
        autosaveFn,
        autosaveEndpoint: "/api/works/w1/episodes/e1",
      }),
    );

    act(() => {
      mockEditor._emitUpdate();
    });

    unmount();

    expect(fetchSpy).toHaveBeenCalledWith(
      "/api/works/w1/episodes/e1",
      expect.objectContaining({
        method: "PATCH",
        keepalive: true,
      }),
    );

    vi.unstubAllGlobals();
  });

  it("does not flush on unmount when idle", () => {
    const autosaveFn = createSuccessAutosave();
    const fetchSpy = vi.fn().mockResolvedValue(new Response());
    vi.stubGlobal("fetch", fetchSpy);

    const { unmount } = renderHook(() =>
      useAutosave({
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        editor: mockEditor as any,
        workId: "w1",
        episodeId: "e1",
        initialVersion: 1,
        autosaveFn,
        autosaveEndpoint: "/api/works/w1/episodes/e1",
      }),
    );

    unmount();

    expect(fetchSpy).not.toHaveBeenCalled();

    vi.unstubAllGlobals();
  });

  it("does nothing when editor is null", () => {
    const autosaveFn = createSuccessAutosave();

    const { result } = renderHook(() =>
      useAutosave({
        editor: null,
        workId: "w1",
        episodeId: "e1",
        initialVersion: 1,
        autosaveFn,
        autosaveEndpoint: "/api/works/w1/episodes/e1",
      }),
    );

    expect(result.current.saveState).toBe("idle");
    expect(autosaveFn).not.toHaveBeenCalled();
  });

  it("uses new initial version after switching episodes", async () => {
    const autosaveFn = createSuccessAutosave("2026-02-28T12:00:00Z", 8);

    const { rerender } = renderHook(
      ({
        episodeId,
        initialVersion,
      }: {
        episodeId: string;
        initialVersion: number;
      }) =>
        useAutosave({
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          editor: mockEditor as any,
          workId: "w1",
          episodeId,
          initialVersion,
          autosaveFn,
          autosaveEndpoint: `/api/works/w1/episodes/${episodeId}`,
        }),
      {
        initialProps: {
          episodeId: "e1",
          initialVersion: 7,
        },
      },
    );

    rerender({
      episodeId: "e2",
      initialVersion: 3,
    });

    act(() => {
      mockEditor._emitUpdate();
    });

    await act(async () => {
      vi.advanceTimersByTime(AUTOSAVE_DEBOUNCE_MS);
    });

    expect(autosaveFn).toHaveBeenCalledTimes(1);
    expect(autosaveFn).toHaveBeenCalledWith(
      expect.objectContaining({
        clientVersion: 3,
      }),
    );
  });

  it("flushes via keepalive fetch on unmount when save state is error", async () => {
    const autosaveFn = createErrorAutosave("NETWORK_ERROR", "저장 실패");
    const fetchSpy = vi.fn().mockResolvedValue(new Response());
    vi.stubGlobal("fetch", fetchSpy);

    const { unmount } = renderHook(() =>
      useAutosave({
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        editor: mockEditor as any,
        workId: "w1",
        episodeId: "e1",
        initialVersion: 1,
        autosaveFn,
        autosaveEndpoint: "/api/works/w1/episodes/e1",
      }),
    );

    act(() => {
      mockEditor._emitUpdate();
    });

    await act(async () => {
      vi.advanceTimersByTime(AUTOSAVE_DEBOUNCE_MS);
    });

    expect(fetchSpy).not.toHaveBeenCalled();

    unmount();

    expect(fetchSpy).toHaveBeenCalledWith(
      "/api/works/w1/episodes/e1",
      expect.objectContaining({
        method: "PATCH",
        keepalive: true,
      }),
    );

    vi.unstubAllGlobals();
  });
});

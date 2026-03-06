import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useLocalBackup } from "./use-local-backup";

const EPISODE_ID = "ep-test-123";
const STORAGE_KEY = `revis:editor:backup:${EPISODE_ID}`;

function makeMockContent() {
  return {
    contentJson: { type: "doc", content: [{ type: "paragraph" }] },
    contentText: "테스트 본문 텍스트",
  };
}

function makeMockBackup(
  version = 1,
  savedAt = new Date(Date.now() - 5 * 60 * 1000).toISOString(),
) {
  return {
    contentJson: { type: "doc", content: [{ type: "paragraph" }] },
    contentText: "복구 대상 텍스트",
    savedAt,
    version,
  };
}

describe("useLocalBackup", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("saves backup at 60-second intervals when enabled", () => {
    const getContent = vi.fn().mockReturnValue(makeMockContent());

    renderHook(() =>
      useLocalBackup({
        episodeId: EPISODE_ID,
        enabled: true,
        getContent,
        currentVersion: 1,
      }),
    );

    // Nothing saved yet (interval hasn't fired)
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();

    act(() => {
      vi.advanceTimersByTime(60_000);
    });

    expect(getContent).toHaveBeenCalled();

    const stored = localStorage.getItem(STORAGE_KEY);
    expect(stored).not.toBeNull();

    const parsed = JSON.parse(stored!);
    expect(parsed.contentText).toBe("테스트 본문 텍스트");
    expect(parsed.version).toBe(1);
    expect(parsed.savedAt).toBeDefined();
  });

  it("sets hasBackup to true when localStorage has existing data", () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(makeMockBackup()));

    const { result } = renderHook(() =>
      useLocalBackup({
        episodeId: EPISODE_ID,
        enabled: false,
        getContent: () => null,
        currentVersion: 1,
      }),
    );

    expect(result.current.hasBackup).toBe(true);
    expect(result.current.backupEntry).not.toBeNull();
    expect(result.current.backupEntry?.contentText).toBe("복구 대상 텍스트");
  });

  it("restoreBackup() returns stored content and resets hasBackup", () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(makeMockBackup(3)));

    const { result } = renderHook(() =>
      useLocalBackup({
        episodeId: EPISODE_ID,
        enabled: false,
        getContent: () => null,
        currentVersion: 3,
      }),
    );

    expect(result.current.hasBackup).toBe(true);

    let restored: ReturnType<typeof result.current.restoreBackup>;
    act(() => {
      restored = result.current.restoreBackup();
    });

    expect(restored!).not.toBeNull();
    expect(restored!.contentText).toBe("복구 대상 텍스트");
    expect(restored!.version).toBe(3);
    expect(result.current.hasBackup).toBe(false);
  });

  it("clearBackup() removes from localStorage and resets state", () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(makeMockBackup()));

    const { result } = renderHook(() =>
      useLocalBackup({
        episodeId: EPISODE_ID,
        enabled: false,
        getContent: () => null,
        currentVersion: 1,
      }),
    );

    expect(result.current.hasBackup).toBe(true);

    act(() => {
      result.current.clearBackup();
    });

    expect(result.current.hasBackup).toBe(false);
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it("does not run backup when enabled is false", () => {
    const getContent = vi.fn().mockReturnValue(makeMockContent());

    renderHook(() =>
      useLocalBackup({
        episodeId: EPISODE_ID,
        enabled: false,
        getContent,
        currentVersion: 1,
      }),
    );

    act(() => {
      vi.advanceTimersByTime(120_000);
    });

    expect(getContent).not.toHaveBeenCalled();
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it("handles corrupted localStorage gracefully", () => {
    localStorage.setItem(STORAGE_KEY, "not-valid-json{{{");

    const { result } = renderHook(() =>
      useLocalBackup({
        episodeId: EPISODE_ID,
        enabled: false,
        getContent: () => null,
        currentVersion: 1,
      }),
    );

    // Should not crash; corrupted entry gets cleaned up
    expect(result.current.hasBackup).toBe(false);
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it("expires stale backups older than 24 hours", () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(
        makeMockBackup(
          1,
          new Date(Date.now() - 24 * 60 * 60 * 1000 - 1_000).toISOString(),
        ),
      ),
    );

    const { result } = renderHook(() =>
      useLocalBackup({
        episodeId: EPISODE_ID,
        enabled: false,
        getContent: () => null,
        currentVersion: 1,
      }),
    );

    expect(result.current.hasBackup).toBe(false);
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it("removes entries that do not include savedAt", () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        contentJson: { type: "doc", content: [{ type: "paragraph" }] },
        contentText: "복구 대상 텍스트",
        version: 1,
      }),
    );

    const { result } = renderHook(() =>
      useLocalBackup({
        episodeId: EPISODE_ID,
        enabled: false,
        getContent: () => null,
        currentVersion: 1,
      }),
    );

    expect(result.current.hasBackup).toBe(false);
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it("skips saving when getContent returns null", () => {
    const getContent = vi.fn().mockReturnValue(null);

    renderHook(() =>
      useLocalBackup({
        episodeId: EPISODE_ID,
        enabled: true,
        getContent,
        currentVersion: 1,
      }),
    );

    act(() => {
      vi.advanceTimersByTime(60_000);
    });

    expect(getContent).toHaveBeenCalled();
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });
});

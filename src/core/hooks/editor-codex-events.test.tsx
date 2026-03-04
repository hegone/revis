import { renderHook } from "@testing-library/react";
import {
  dispatchEditorCodexEvent,
  subscribeEditorCodexEvent,
  useEditorCodexEvent,
} from "./editor-codex-events";

describe("editor-codex-events", () => {
  it("dispatches detail payloads to typed subscribers", () => {
    const handler = vi.fn();
    const unsubscribe = subscribeEditorCodexEvent("openEntry", handler);

    dispatchEditorCodexEvent("openEntry", { entryId: "entry-1" });

    expect(handler).toHaveBeenCalledWith({ entryId: "entry-1" });
    unsubscribe();
  });

  it("dispatches no-detail events as undefined detail", () => {
    const handler = vi.fn();
    const unsubscribe = subscribeEditorCodexEvent("searchFocus", handler);

    dispatchEditorCodexEvent("searchFocus");

    expect(handler).toHaveBeenCalledWith(undefined);
    unsubscribe();
  });

  it("keeps listener subscription stable across rerenders and cleans up on unmount", () => {
    const addEventListenerSpy = vi.spyOn(window, "addEventListener");
    const removeEventListenerSpy = vi.spyOn(window, "removeEventListener");
    const firstHandler = vi.fn();
    const secondHandler = vi.fn();

    const { rerender, unmount } = renderHook(
      ({ handler }: { handler: (detail: { text: string }) => void }) => {
        useEditorCodexEvent("searchText", handler);
      },
      { initialProps: { handler: firstHandler } },
    );

    expect(
      addEventListenerSpy.mock.calls.filter(([name]) => name === "codex-search-text"),
    ).toHaveLength(1);
    expect(
      removeEventListenerSpy.mock.calls.filter(([name]) => name === "codex-search-text"),
    ).toHaveLength(0);

    dispatchEditorCodexEvent("searchText", { text: "첫 검색" });
    expect(firstHandler).toHaveBeenCalledWith({ text: "첫 검색" });

    rerender({ handler: secondHandler });
    expect(
      addEventListenerSpy.mock.calls.filter(([name]) => name === "codex-search-text"),
    ).toHaveLength(1);
    expect(
      removeEventListenerSpy.mock.calls.filter(([name]) => name === "codex-search-text"),
    ).toHaveLength(0);

    dispatchEditorCodexEvent("searchText", { text: "두 번째 검색" });
    expect(secondHandler).toHaveBeenCalledWith({ text: "두 번째 검색" });

    unmount();
    expect(
      removeEventListenerSpy.mock.calls.filter(([name]) => name === "codex-search-text"),
    ).toHaveLength(1);

    dispatchEditorCodexEvent("searchText", { text: "언마운트 이후" });
    expect(secondHandler).toHaveBeenCalledTimes(1);

    addEventListenerSpy.mockRestore();
    removeEventListenerSpy.mockRestore();
  });
});

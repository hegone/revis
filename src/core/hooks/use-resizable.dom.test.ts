import { renderHook, act } from "@testing-library/react";
import { useResizable } from "./use-resizable";

const DEFAULT_OPTIONS = {
  defaultWidth: 210,
  minWidth: 180,
  maxWidth: 360,
  direction: "left" as const,
};

describe("useResizable", () => {
  it("returns the default width initially", () => {
    const { result } = renderHook(() => useResizable(DEFAULT_OPTIONS));
    expect(result.current.width).toBe(210);
    expect(result.current.isDragging).toBe(false);
  });

  it("clamps setWidth to min/max bounds", () => {
    const { result } = renderHook(() => useResizable(DEFAULT_OPTIONS));

    act(() => result.current.setWidth(100));
    expect(result.current.width).toBe(180);

    act(() => result.current.setWidth(999));
    expect(result.current.width).toBe(360);

    act(() => result.current.setWidth(250));
    expect(result.current.width).toBe(250);
  });

  it("adjusts width on ArrowRight key for left direction", () => {
    const { result } = renderHook(() => useResizable(DEFAULT_OPTIONS));

    act(() => {
      result.current.handleProps.onKeyDown({
        key: "ArrowRight",
        preventDefault: vi.fn(),
      } as unknown as React.KeyboardEvent);
    });

    expect(result.current.width).toBe(220);
  });

  it("adjusts width on ArrowLeft key for left direction", () => {
    const { result } = renderHook(() => useResizable(DEFAULT_OPTIONS));

    act(() => {
      result.current.handleProps.onKeyDown({
        key: "ArrowLeft",
        preventDefault: vi.fn(),
      } as unknown as React.KeyboardEvent);
    });

    expect(result.current.width).toBe(200);
  });

  it("reverses keyboard direction for right panels", () => {
    const { result } = renderHook(() =>
      useResizable({ ...DEFAULT_OPTIONS, direction: "right" }),
    );

    act(() => {
      result.current.handleProps.onKeyDown({
        key: "ArrowRight",
        preventDefault: vi.fn(),
      } as unknown as React.KeyboardEvent);
    });

    // ArrowRight on a right panel should shrink
    expect(result.current.width).toBe(200);
  });

  it("does not respond to keyboard when disabled", () => {
    const { result } = renderHook(() =>
      useResizable({ ...DEFAULT_OPTIONS, enabled: false }),
    );

    act(() => {
      result.current.handleProps.onKeyDown({
        key: "ArrowRight",
        preventDefault: vi.fn(),
      } as unknown as React.KeyboardEvent);
    });

    expect(result.current.width).toBe(210);
  });

  it("sets isDragging on mousedown and clears on mouseup", () => {
    const { result } = renderHook(() => useResizable(DEFAULT_OPTIONS));

    act(() => {
      result.current.handleProps.onMouseDown({
        clientX: 200,
        preventDefault: vi.fn(),
      } as unknown as React.MouseEvent);
    });

    expect(result.current.isDragging).toBe(true);

    // Simulate mouseup
    act(() => {
      document.dispatchEvent(new MouseEvent("mouseup"));
    });

    expect(result.current.isDragging).toBe(false);
  });

  it("provides ARIA attributes on handleProps", () => {
    const { result } = renderHook(() => useResizable(DEFAULT_OPTIONS));

    expect(result.current.handleProps.role).toBe("separator");
    expect(result.current.handleProps["aria-orientation"]).toBe("vertical");
    expect(result.current.handleProps["aria-valuenow"]).toBe(210);
    expect(result.current.handleProps["aria-valuemin"]).toBe(180);
    expect(result.current.handleProps["aria-valuemax"]).toBe(360);
    expect(result.current.handleProps.tabIndex).toBe(0);
  });

  it("sets tabIndex to -1 when disabled", () => {
    const { result } = renderHook(() =>
      useResizable({ ...DEFAULT_OPTIONS, enabled: false }),
    );
    expect(result.current.handleProps.tabIndex).toBe(-1);
  });
});

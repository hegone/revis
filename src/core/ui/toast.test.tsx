import { render, screen, act } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook } from "@testing-library/react";
import { ToastProvider, useToast } from "./toast";

function TestConsumer() {
  const { addToast } = useToast();
  return (
    <>
      <button onClick={() => addToast("성공 메시지")}>success</button>
      <button onClick={() => addToast("오류 메시지", "error")}>error</button>
      <button onClick={() => addToast("경고 메시지", "warning")}>warning</button>
    </>
  );
}

describe("ToastProvider", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("renders a toast when addToast is called", async () => {
    render(
      <ToastProvider>
        <TestConsumer />
      </ToastProvider>,
    );

    await act(async () => {
      screen.getByText("success").click();
    });

    expect(screen.getByText("성공 메시지")).toBeInTheDocument();
  });

  it("auto-dismisses toast after 2500ms", async () => {
    render(
      <ToastProvider>
        <TestConsumer />
      </ToastProvider>,
    );

    await act(async () => {
      screen.getByText("success").click();
    });

    expect(screen.getByText("성공 메시지")).toBeInTheDocument();

    await act(async () => {
      vi.advanceTimersByTime(2500);
    });

    expect(screen.queryByText("성공 메시지")).not.toBeInTheDocument();
  });

  it("stacks multiple toasts", async () => {
    render(
      <ToastProvider>
        <TestConsumer />
      </ToastProvider>,
    );

    await act(async () => {
      screen.getByText("success").click();
    });
    await act(async () => {
      screen.getByText("error").click();
    });

    expect(screen.getByText("성공 메시지")).toBeInTheDocument();
    expect(screen.getByText("오류 메시지")).toBeInTheDocument();
  });

  it("renders a warning toast variant", async () => {
    render(
      <ToastProvider>
        <TestConsumer />
      </ToastProvider>,
    );

    await act(async () => {
      screen.getByText("warning").click();
    });

    expect(screen.getByText("경고 메시지")).toBeInTheDocument();
  });
});

describe("useToast", () => {
  it("throws when used outside ToastProvider", () => {
    expect(() => {
      renderHook(() => useToast());
    }).toThrow("useToast must be used within a ToastProvider");
  });
});

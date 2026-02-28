import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi } from "vitest";
import { EditorFooter } from "./editor-footer";

const defaultProps = {
  charCount: 5000,
  charCountWithSpaces: 6200,
  paragraphCount: 42,
  targetChars: 6000,
  timerSeconds: 3661,
  timerRunning: true,
  focusMode: false,
  onToggleTimer: vi.fn(),
  onTargetChange: vi.fn(),
};

describe("EditorFooter", () => {
  it("renders character counts correctly", () => {
    render(<EditorFooter {...defaultProps} />);

    expect(screen.getByText("5,000")).toBeInTheDocument();
    expect(screen.getByText("6,200")).toBeInTheDocument();
    expect(screen.getByText("42")).toBeInTheDocument();
  });

  it("renders progress bar width matching percentage", () => {
    render(<EditorFooter {...defaultProps} />);

    const fill = screen.getByTestId("progress-bar-fill");
    // 5000 / 6000 * 100 = 83%
    expect(fill).toHaveStyle({ width: "83%" });
  });

  it("shows success color when target is reached", () => {
    render(
      <EditorFooter {...defaultProps} charCount={6500} targetChars={6000} />,
    );

    const fill = screen.getByTestId("progress-bar-fill");
    expect(fill).toHaveStyle({
      width: "100%",
      background: "var(--success)",
    });
    expect(screen.getByText("100%")).toBeInTheDocument();
  });

  it("fires onToggleTimer when timer button is clicked", async () => {
    const onToggleTimer = vi.fn();
    render(<EditorFooter {...defaultProps} onToggleTimer={onToggleTimer} />);

    await userEvent.click(
      screen.getByRole("button", { name: "타이머 일시정지" }),
    );
    expect(onToggleTimer).toHaveBeenCalledOnce();
  });

  it('shows "일시정지" when timer is paused', () => {
    render(<EditorFooter {...defaultProps} timerRunning={false} />);

    expect(screen.getByText("일시정지")).toBeInTheDocument();
  });

  it('does not show "일시정지" when timer is running', () => {
    render(<EditorFooter {...defaultProps} timerRunning={true} />);

    expect(screen.queryByText("일시정지")).not.toBeInTheDocument();
  });

  it("reduces opacity in focus mode", () => {
    render(<EditorFooter {...defaultProps} focusMode={true} />);

    const footer = screen.getByTestId("editor-footer");
    expect(footer).toHaveStyle({ opacity: "0.4" });
  });

  it("has full opacity when not in focus mode", () => {
    render(<EditorFooter {...defaultProps} focusMode={false} />);

    const footer = screen.getByTestId("editor-footer");
    expect(footer).toHaveStyle({ opacity: "1" });
  });

  it("formats timer as HH:MM:SS", () => {
    // 3661 seconds = 01:01:01
    render(<EditorFooter {...defaultProps} timerSeconds={3661} />);

    expect(screen.getByText("01:01:01")).toBeInTheDocument();
  });

  it("formats zero timer as 00:00:00", () => {
    render(<EditorFooter {...defaultProps} timerSeconds={0} />);

    expect(screen.getByText("00:00:00")).toBeInTheDocument();
  });

  it("enters edit mode when target is clicked and commits on Enter", async () => {
    const onTargetChange = vi.fn();
    render(
      <EditorFooter {...defaultProps} onTargetChange={onTargetChange} />,
    );

    // Click the target button
    await userEvent.click(screen.getByTitle("목표 글자수 변경"));

    // Should show an input with current value
    const input = screen.getByRole("textbox");
    expect(input).toHaveValue("6000");

    // Clear and type new value
    await userEvent.clear(input);
    await userEvent.type(input, "8000{Enter}");

    expect(onTargetChange).toHaveBeenCalledWith(8000);
  });

  it("reverts target edit on Escape", async () => {
    render(<EditorFooter {...defaultProps} />);

    await userEvent.click(screen.getByTitle("목표 글자수 변경"));
    const input = screen.getByRole("textbox");
    await userEvent.clear(input);
    await userEvent.type(input, "9999{Escape}");

    // Should revert — the target button should show original value
    expect(screen.getByTitle("목표 글자수 변경")).toHaveTextContent(
      "6,000자 목표",
    );
  });
});

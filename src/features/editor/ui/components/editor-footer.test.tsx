import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi, beforeEach } from "vitest";
import type { PomodoroSettings } from "@/features/editor/types";
import { DEFAULT_POMODORO_SETTINGS } from "@/features/editor/types";

let mockPomodoroState: {
  remainingSeconds: number;
  phase: "work" | "short_break" | "long_break";
  isRunning: boolean;
  completedSessions: number;
  settings: PomodoroSettings;
  toggle: () => void;
  skip: () => void;
  reset: () => void;
  updateSettings: (patch: Partial<PomodoroSettings>) => void;
};

vi.mock("../hooks/use-pomodoro", () => ({
  usePomodoro: () => mockPomodoroState,
}));

import { EditorFooter } from "./editor-footer";

const defaultProps = {
  charCount: 5000,
  charCountWithSpaces: 6200,
  paragraphCount: 42,
  targetChars: 6000,
  focusMode: false,
  onTargetChange: vi.fn(),
};

describe("EditorFooter", () => {
  beforeEach(() => {
    mockPomodoroState = {
      remainingSeconds: 25 * 60,
      phase: "work",
      isRunning: false,
      completedSessions: 0,
      settings: DEFAULT_POMODORO_SETTINGS,
      toggle: vi.fn(),
      skip: vi.fn(),
      reset: vi.fn(),
      updateSettings: vi.fn(),
    };
  });

  it("renders character counts correctly", () => {
    render(<EditorFooter {...defaultProps} />);

    expect(screen.getByText("5,000")).toBeInTheDocument();
    expect(screen.getByText("6,200")).toBeInTheDocument();
    expect(screen.getByText("42")).toBeInTheDocument();
  });

  it("renders progress bar width matching percentage", () => {
    render(<EditorFooter {...defaultProps} />);

    const fill = screen.getByTestId("progress-bar-fill");
    expect(fill).toHaveStyle({ width: "83%" });
  });

  it("shows success color when target is reached", () => {
    render(<EditorFooter {...defaultProps} charCount={6500} targetChars={6000} />);

    const fill = screen.getByTestId("progress-bar-fill");
    expect(fill).toHaveStyle({
      width: "100%",
      background: "var(--success)",
    });
    expect(screen.getByText("108%")).toBeInTheDocument();
  });

  it("enters edit mode when target is clicked and commits on Enter", async () => {
    const onTargetChange = vi.fn();
    render(<EditorFooter {...defaultProps} onTargetChange={onTargetChange} />);

    await userEvent.click(screen.getByTitle("목표 글자수 변경"));

    const input = screen.getByRole("textbox");
    expect(input).toHaveValue("6000");

    await userEvent.clear(input);
    await userEvent.type(input, "8000{Enter}");

    expect(onTargetChange).toHaveBeenCalledWith(8000);
  });

  it("shows pomodoro countdown and label from hook state", () => {
    mockPomodoroState.remainingSeconds = 1500;
    mockPomodoroState.phase = "short_break";

    render(<EditorFooter {...defaultProps} />);

    expect(screen.getByTestId("pomodoro-countdown")).toHaveTextContent("25:00");
    expect(screen.getByTestId("pomodoro-phase-label")).toHaveTextContent("휴식");
  });

  it("calls hook actions from timer controls", async () => {
    render(<EditorFooter {...defaultProps} />);

    await userEvent.click(screen.getByRole("button", { name: "타이머 시작" }));
    await userEvent.click(screen.getByRole("button", { name: "페이즈 건너뛰기" }));

    expect(mockPomodoroState.toggle).toHaveBeenCalledOnce();
    expect(mockPomodoroState.skip).toHaveBeenCalledOnce();
  });

  it("renders session tomatoes within current cycle", () => {
    mockPomodoroState.completedSessions = 3;

    render(<EditorFooter {...defaultProps} />);

    expect(screen.getByTestId("pomodoro-session-count")).toHaveTextContent("🍅🍅🍅");
  });

  it("opens settings popover and updates settings", async () => {
    render(<EditorFooter {...defaultProps} />);

    await userEvent.click(screen.getByRole("button", { name: "포모도로 설정" }));

    const workInput = screen.getByLabelText("작업 시간 (분)");
    fireEvent.change(workInput, { target: { value: "30" } });

    expect(mockPomodoroState.updateSettings).toHaveBeenCalledWith({ workMinutes: 30 });
  });

  it("shows phase notification when phase changes", async () => {
    const view = render(<EditorFooter {...defaultProps} />);
    mockPomodoroState.phase = "short_break";
    view.rerender(<EditorFooter {...defaultProps} />);

    expect(await screen.findByTestId("phase-notification-card")).toHaveTextContent("휴식 시간!");
  });
});

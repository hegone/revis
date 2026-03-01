import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi } from "vitest";
import { DEFAULT_POMODORO_SETTINGS } from "@/features/editor/types";
import { EditorFooter } from "./editor-footer";

const defaultProps = {
  charCount: 5000,
  charCountWithSpaces: 6200,
  paragraphCount: 42,
  targetChars: 6000,
  focusMode: false,
  onTargetChange: vi.fn(),
  pomodoroSeconds: 25 * 60,
  pomodoroPhase: "work" as const,
  pomodoroRunning: false,
  pomodoroSessions: 0,
  pomodoroSettings: DEFAULT_POMODORO_SETTINGS,
  onTogglePomodoro: vi.fn(),
  onSkipPomodoro: vi.fn(),
  onPomodoroSettingsChange: vi.fn(),
  phaseNotification: null,
  onDismissNotification: vi.fn(),
};

describe("EditorFooter", () => {
  // ── Character stats ──

  it("renders character counts correctly", () => {
    render(<EditorFooter {...defaultProps} />);

    expect(screen.getByText("5,000")).toBeInTheDocument();
    expect(screen.getByText("6,200")).toBeInTheDocument();
    expect(screen.getByText("42")).toBeInTheDocument();
  });

  // ── Progress bar ──

  it("renders progress bar width matching percentage", () => {
    render(<EditorFooter {...defaultProps} />);

    const fill = screen.getByTestId("progress-bar-fill");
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
    expect(screen.getByText("108%")).toBeInTheDocument();
  });

  // ── Target editing ──

  it("enters edit mode when target is clicked and commits on Enter", async () => {
    const onTargetChange = vi.fn();
    render(
      <EditorFooter {...defaultProps} onTargetChange={onTargetChange} />,
    );

    await userEvent.click(screen.getByTitle("목표 글자수 변경"));

    const input = screen.getByRole("textbox");
    expect(input).toHaveValue("6000");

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

    expect(screen.getByTitle("목표 글자수 변경")).toHaveTextContent(
      "6,000자 목표",
    );
  });

  // ── Focus mode ──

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

  // ── Pomodoro countdown ──

  it("shows countdown timer", () => {
    render(
      <EditorFooter {...defaultProps} pomodoroSeconds={1500} />,
    );

    expect(screen.getByTestId("pomodoro-countdown")).toHaveTextContent("25:00");
  });

  it("shows phase label for work", () => {
    render(
      <EditorFooter {...defaultProps} pomodoroPhase="work" />,
    );

    expect(screen.getByTestId("pomodoro-phase-label")).toHaveTextContent("집중");
  });

  it("shows phase label for short_break", () => {
    render(
      <EditorFooter {...defaultProps} pomodoroPhase="short_break" />,
    );

    expect(screen.getByTestId("pomodoro-phase-label")).toHaveTextContent("휴식");
  });

  it("shows phase label for long_break", () => {
    render(
      <EditorFooter {...defaultProps} pomodoroPhase="long_break" />,
    );

    expect(screen.getByTestId("pomodoro-phase-label")).toHaveTextContent("긴 휴식");
  });

  // ── Session count ──

  it("shows tomato session count within current cycle", () => {
    render(
      <EditorFooter {...defaultProps} pomodoroSessions={3} />,
    );

    const sessionEl = screen.getByTestId("pomodoro-session-count");
    expect(sessionEl).toHaveTextContent("🍅🍅🍅");
  });

  it("does not show session count when sessions is 0", () => {
    render(
      <EditorFooter {...defaultProps} pomodoroSessions={0} />,
    );

    expect(screen.queryByTestId("pomodoro-session-count")).not.toBeInTheDocument();
  });

  it("shows full cycle count right after completing a long break cycle", () => {
    // 4 sessions completed = full cycle (sessionsBeforeLongBreak=4)
    render(
      <EditorFooter {...defaultProps} pomodoroSessions={4} />,
    );

    const sessionEl = screen.getByTestId("pomodoro-session-count");
    expect(sessionEl).toHaveTextContent("🍅🍅🍅🍅");
  });

  it("resets tomato display at start of new cycle", () => {
    // 5 sessions = 1 into the second cycle
    render(
      <EditorFooter {...defaultProps} pomodoroSessions={5} />,
    );

    const sessionEl = screen.getByTestId("pomodoro-session-count");
    expect(sessionEl).toHaveTextContent("🍅");
  });

  // ── Controls ──

  it("calls onTogglePomodoro when play button is clicked", async () => {
    const onTogglePomodoro = vi.fn();
    render(
      <EditorFooter {...defaultProps} onTogglePomodoro={onTogglePomodoro} />,
    );

    await userEvent.click(
      screen.getByRole("button", { name: "타이머 시작" }),
    );
    expect(onTogglePomodoro).toHaveBeenCalledOnce();
  });

  it("calls onTogglePomodoro when pause button is clicked", async () => {
    const onTogglePomodoro = vi.fn();
    render(
      <EditorFooter
        {...defaultProps}
        pomodoroRunning={true}
        onTogglePomodoro={onTogglePomodoro}
      />,
    );

    await userEvent.click(
      screen.getByRole("button", { name: "타이머 일시정지" }),
    );
    expect(onTogglePomodoro).toHaveBeenCalledOnce();
  });

  it("calls onSkipPomodoro when skip button is clicked", async () => {
    const onSkipPomodoro = vi.fn();
    render(
      <EditorFooter {...defaultProps} onSkipPomodoro={onSkipPomodoro} />,
    );

    await userEvent.click(
      screen.getByRole("button", { name: "페이즈 건너뛰기" }),
    );
    expect(onSkipPomodoro).toHaveBeenCalledOnce();
  });

  // ── Settings popover ──

  it("opens and closes settings popover", async () => {
    render(<EditorFooter {...defaultProps} />);

    expect(screen.queryByTestId("pomodoro-settings")).not.toBeInTheDocument();

    await userEvent.click(
      screen.getByRole("button", { name: "포모도로 설정" }),
    );
    expect(screen.getByTestId("pomodoro-settings")).toBeInTheDocument();
    expect(screen.getByText("포모도로 설정")).toBeInTheDocument();

    await userEvent.click(
      screen.getByRole("button", { name: "포모도로 설정" }),
    );
    expect(screen.queryByTestId("pomodoro-settings")).not.toBeInTheDocument();
  });

  // ── Phase notification card ──

  it("does not render notification card when phaseNotification is null", () => {
    render(<EditorFooter {...defaultProps} phaseNotification={null} />);

    expect(
      screen.queryByTestId("phase-notification-card"),
    ).not.toBeInTheDocument();
  });

  it("renders work phase notification tooltip with label and minutes", () => {
    render(
      <EditorFooter
        {...defaultProps}
        phaseNotification={{ phase: "work", minutes: 25 }}
      />,
    );

    const tooltip = screen.getByTestId("phase-notification-card");
    expect(tooltip).toBeInTheDocument();
    expect(tooltip).toHaveTextContent("집중 시작!");
    expect(tooltip).toHaveTextContent("25분");
  });

  it("renders short_break phase notification tooltip", () => {
    render(
      <EditorFooter
        {...defaultProps}
        phaseNotification={{ phase: "short_break", minutes: 5 }}
      />,
    );

    const tooltip = screen.getByTestId("phase-notification-card");
    expect(tooltip).toHaveTextContent("휴식 시간!");
    expect(tooltip).toHaveTextContent("5분");
  });

  it("renders long_break phase notification tooltip", () => {
    render(
      <EditorFooter
        {...defaultProps}
        phaseNotification={{ phase: "long_break", minutes: 15 }}
      />,
    );

    const tooltip = screen.getByTestId("phase-notification-card");
    expect(tooltip).toHaveTextContent("긴 휴식!");
    expect(tooltip).toHaveTextContent("15분");
  });

  it("calls onDismissNotification when notification card is clicked", async () => {
    const onDismissNotification = vi.fn();
    render(
      <EditorFooter
        {...defaultProps}
        phaseNotification={{ phase: "work", minutes: 25 }}
        onDismissNotification={onDismissNotification}
      />,
    );

    await userEvent.click(screen.getByTestId("phase-notification-card"));
    expect(onDismissNotification).toHaveBeenCalledOnce();
  });
});

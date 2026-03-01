import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi } from "vitest";
import { SaveIndicator } from "./save-indicator";

describe("SaveIndicator", () => {
  it('renders "저장됐어요" and time for saved state', () => {
    const savedAt = new Date("2025-01-15T14:30:00");
    render(<SaveIndicator saveState="saved" lastSavedAt={savedAt} />);

    expect(screen.getByText("저장됐어요")).toBeInTheDocument();
    // Time format depends on locale, but should contain hour/minute
    expect(screen.getByText(/\d{1,2}:\d{2}/)).toBeInTheDocument();
  });

  it('renders spinner and "저장 중..." for saving state', () => {
    render(<SaveIndicator saveState="saving" lastSavedAt={null} />);

    expect(screen.getByText("저장 중...")).toBeInTheDocument();
  });

  it('renders "저장 실패" and retry button for error state', () => {
    const onRetry = vi.fn();
    render(
      <SaveIndicator saveState="error" lastSavedAt={null} onRetry={onRetry} />,
    );

    expect(screen.getByText("저장 실패")).toBeInTheDocument();
    expect(screen.getByText("재시도")).toBeInTheDocument();
  });

  it("fires onRetry callback when retry button is clicked", async () => {
    const onRetry = vi.fn();
    render(
      <SaveIndicator saveState="error" lastSavedAt={null} onRetry={onRetry} />,
    );

    await userEvent.click(screen.getByText("재시도"));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it('renders "변경사항 있음" for dirty state', () => {
    render(<SaveIndicator saveState="dirty" lastSavedAt={null} />);

    expect(screen.getByText("변경사항 있음")).toBeInTheDocument();
  });

  it("renders nothing for idle state", () => {
    const { container } = render(
      <SaveIndicator saveState="idle" lastSavedAt={null} />,
    );

    expect(container.innerHTML).toBe("");
  });
});

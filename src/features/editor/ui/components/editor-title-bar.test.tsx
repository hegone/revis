import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi } from "vitest";
import { EditorTitleBar } from "./editor-title-bar";

function createDefaultProps() {
  return {
    episodeNumber: 247,
    episodeTitle: "그림자가 삼킨 달",
    currentStatus: "ready" as const,
    saveState: "saved" as const,
    lastSavedAt: new Date("2025-01-15T14:30:00"),
    leftPanelOpen: true,
    rightPanelOpen: true,
    focusMode: false,
    versionsLoading: false,
    versions: [
      {
        versionNo: 3,
        trigger: "manual",
        charCount: 5847,
        charCountWithSpaces: 6200,
        createdAt: "2025-01-15T14:30:00",
      },
      {
        versionNo: 2,
        trigger: "status_change",
        charCount: 5420,
        charCountWithSpaces: 5800,
        createdAt: "2025-01-15T13:15:00",
      },
    ],
    onTitleChange: vi.fn(),
    onStatusChange: vi.fn(),
    onManualSave: vi.fn(),
    onRetrySave: vi.fn(),
    onRollback: vi.fn(),
    onLoadVersions: vi.fn(),
    onToggleLeftPanel: vi.fn(),
    onToggleRightPanel: vi.fn(),
    onToggleFocusMode: vi.fn(),
    onNavigateBack: vi.fn(),
  };
}

describe("EditorTitleBar", () => {
  it("renders episode number and title", () => {
    render(<EditorTitleBar {...createDefaultProps()} />);

    expect(screen.getByText("247화")).toBeInTheDocument();
    expect(screen.getByText("그림자가 삼킨 달")).toBeInTheDocument();
  });

  it("renders back link to works", () => {
    render(<EditorTitleBar {...createDefaultProps()} />);

    expect(screen.getByText("회차 목록")).toBeInTheDocument();
  });

  it("enters edit mode when title is clicked", async () => {
    render(<EditorTitleBar {...createDefaultProps()} />);

    await userEvent.click(screen.getByText("그림자가 삼킨 달"));

    const titleInput = screen.getByDisplayValue("그림자가 삼킨 달");
    expect(titleInput).toBeInTheDocument();
    expect(titleInput.tagName).toBe("INPUT");
  });

  it("commits title on Enter key", async () => {
    const props = createDefaultProps();
    render(<EditorTitleBar {...props} />);

    await userEvent.click(screen.getByText("그림자가 삼킨 달"));
    const titleInput = screen.getByDisplayValue("그림자가 삼킨 달");

    await userEvent.clear(titleInput);
    await userEvent.type(titleInput, "새로운 제목{Enter}");

    expect(props.onTitleChange).toHaveBeenCalledWith("새로운 제목");
  });

  it("cancels title edit on Escape key", async () => {
    const props = createDefaultProps();
    render(<EditorTitleBar {...props} />);

    await userEvent.click(screen.getByText("그림자가 삼킨 달"));
    const titleInput = screen.getByDisplayValue("그림자가 삼킨 달");

    await userEvent.clear(titleInput);
    await userEvent.type(titleInput, "취소될 제목{Escape}");

    expect(props.onTitleChange).not.toHaveBeenCalled();
    expect(screen.getByText("그림자가 삼킨 달")).toBeInTheDocument();
  });

  it("renders episode 0 as 프롤로그 in badge and title fallback", () => {
    render(
      <EditorTitleBar
        {...createDefaultProps()}
        episodeNumber={0}
        episodeTitle={null}
      />,
    );

    expect(screen.getAllByText("프롤로그")).toHaveLength(2);
  });

  it("shows all statuses in status dropdown", async () => {
    render(<EditorTitleBar {...createDefaultProps()} />);

    // The current status label should be visible
    expect(screen.getByText("발행 준비")).toBeInTheDocument();

    // Click to open status dropdown
    await userEvent.click(screen.getByText("발행 준비"));

    expect(screen.getByText("초안")).toBeInTheDocument();
    expect(screen.getByText("퇴고 중")).toBeInTheDocument();
    expect(screen.getByText("교정 완료")).toBeInTheDocument();
    // "발행 준비" appears twice: trigger button + dropdown item
    expect(screen.getAllByText("발행 준비")).toHaveLength(2);
    expect(screen.getByText("발행 완료")).toBeInTheDocument();
  });

  it("fires onStatusChange when a status is selected", async () => {
    const props = createDefaultProps();
    render(<EditorTitleBar {...props} />);

    await userEvent.click(screen.getByText("발행 준비"));
    await userEvent.click(screen.getByText("초안"));

    expect(props.onStatusChange).toHaveBeenCalledWith("draft");
  });

  it("fires onToggleFocusMode callback", async () => {
    const props = createDefaultProps();
    render(<EditorTitleBar {...props} />);

    await userEvent.click(screen.getByLabelText("집중 모드"));
    expect(props.onToggleFocusMode).toHaveBeenCalledOnce();
  });

  it("fires onToggleLeftPanel callback", async () => {
    const props = createDefaultProps();
    render(<EditorTitleBar {...props} />);

    await userEvent.click(screen.getByLabelText("왼쪽 패널 닫기"));
    expect(props.onToggleLeftPanel).toHaveBeenCalledOnce();
  });

  it("fires onToggleRightPanel callback", async () => {
    const props = createDefaultProps();
    render(<EditorTitleBar {...props} />);

    await userEvent.click(screen.getByLabelText("오른쪽 패널 닫기"));
    expect(props.onToggleRightPanel).toHaveBeenCalledOnce();
  });

  it("fires onManualSave when save button is clicked", async () => {
    const props = createDefaultProps();
    render(<EditorTitleBar {...props} />);

    await userEvent.click(screen.getByText("저장"));
    expect(props.onManualSave).toHaveBeenCalledOnce();
  });

  it("hides panel toggles and shows back button in focus mode", () => {
    const props = createDefaultProps();
    render(<EditorTitleBar {...props} focusMode />);

    expect(screen.getByLabelText("돌아가기")).toBeInTheDocument();
    expect(screen.queryByLabelText("왼쪽 패널 닫기")).not.toBeInTheDocument();
    expect(screen.getByLabelText("오른쪽 패널 닫기")).toHaveClass("invisible");
    expect(screen.queryByText("회차 목록")).not.toBeInTheDocument();
  });
});

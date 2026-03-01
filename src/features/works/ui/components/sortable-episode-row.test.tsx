import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef } from "react";
import { SortableEpisodeRow } from "./sortable-episode-row";
import type { Episode } from "@/core/types/episode";

// Mock @dnd-kit/sortable
vi.mock("@dnd-kit/sortable", () => ({
  useSortable: () => ({
    attributes: {},
    listeners: {},
    setNodeRef: vi.fn(),
    setActivatorNodeRef: vi.fn(),
    transform: null,
    transition: null,
    isDragging: false,
  }),
  CSS: { Transform: { toString: () => null } },
}));

// Mock @dnd-kit/utilities
vi.mock("@dnd-kit/utilities", () => ({
  CSS: { Transform: { toString: () => null } },
}));

const mockEpisode: Episode = {
  id: "e1",
  workId: "w1",
  episodeNumber: 3,
  episodeType: "main",
  title: "피의 서약",
  contentJson: null,
  contentText: null,
  charCount: 5433,
  charCountWithSpaces: 6100,
  status: "published",
  writingTimeSeconds: 0,
  version: 1,
  lastSnapshotAt: null,
  createdAt: "2026-02-25T00:00:00Z",
  updatedAt: "2026-02-25T18:00:00Z",
};

const defaultProps = {
  episode: mockEpisode,
  isDragEnabled: true,
  isRenaming: false,
  renameDraft: "",
  renameInputRef: createRef<HTMLInputElement>(),
  isDeleteTarget: false,
  onRenameStart: vi.fn(),
  onRenameDraftChange: vi.fn(),
  onRenameCommit: vi.fn(),
  onRenameCancel: vi.fn(),
  onDeleteRequest: vi.fn(),
  onEpisodeClick: vi.fn(),
};

describe("SortableEpisodeRow", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("renders episode data in each column", () => {
    render(<SortableEpisodeRow {...defaultProps} />);
    expect(screen.getByText("3화")).toBeInTheDocument();
    expect(screen.getByText("피의 서약")).toBeInTheDocument();
    expect(screen.getByText("5,433")).toBeInTheDocument();
    expect(screen.getByText("발행 완료")).toBeInTheDocument();
    expect(screen.getByText("2026-02-25")).toBeInTheDocument();
  });

  it("shows drag handle when drag is enabled", () => {
    render(<SortableEpisodeRow {...defaultProps} isDragEnabled={true} />);
    expect(screen.getByTestId("drag-handle")).toBeInTheDocument();
  });

  it("hides drag handle when drag is disabled", () => {
    render(<SortableEpisodeRow {...defaultProps} isDragEnabled={false} />);
    expect(screen.queryByTestId("drag-handle")).not.toBeInTheDocument();
  });

  it("hides drag handle during delete confirmation", () => {
    render(<SortableEpisodeRow {...defaultProps} isDeleteTarget={true} />);
    expect(screen.queryByTestId("drag-handle")).not.toBeInTheDocument();
  });

  it("shows rename input when isRenaming is true", () => {
    render(
      <SortableEpisodeRow
        {...defaultProps}
        isRenaming={true}
        renameDraft="새 제목"
      />,
    );
    expect(screen.getByTestId("rename-input")).toBeInTheDocument();
    expect(screen.getByTestId("rename-input")).toHaveValue("새 제목");
  });

  it("calls onRenameStart when pencil icon is clicked", async () => {
    const onRenameStart = vi.fn();
    render(
      <SortableEpisodeRow {...defaultProps} onRenameStart={onRenameStart} />,
    );
    await userEvent.click(screen.getByTestId("rename-button"));
    expect(onRenameStart).toHaveBeenCalledWith("e1", "피의 서약");
  });

  it("commits rename on Enter", async () => {
    const onRenameCommit = vi.fn();
    render(
      <SortableEpisodeRow
        {...defaultProps}
        isRenaming={true}
        renameDraft="수정된 제목"
        onRenameCommit={onRenameCommit}
      />,
    );
    await userEvent.type(screen.getByTestId("rename-input"), "{Enter}");
    expect(onRenameCommit).toHaveBeenCalled();
  });

  it("cancels rename on Escape", async () => {
    const onRenameCancel = vi.fn();
    render(
      <SortableEpisodeRow
        {...defaultProps}
        isRenaming={true}
        renameDraft="수정 중"
        onRenameCancel={onRenameCancel}
      />,
    );
    await userEvent.type(screen.getByTestId("rename-input"), "{Escape}");
    expect(onRenameCancel).toHaveBeenCalled();
  });

  it("shows shake class and danger stripe on delete target", () => {
    render(<SortableEpisodeRow {...defaultProps} isDeleteTarget={true} />);
    expect(screen.getByTestId("episode-row")).toHaveClass(
      "animate-shake-subtle",
    );
    expect(screen.getByTestId("danger-stripe")).toBeInTheDocument();
  });

  it("shows line-through on title when delete target", () => {
    render(<SortableEpisodeRow {...defaultProps} isDeleteTarget={true} />);
    const titleButton = screen.getByLabelText("피의 서약");
    expect(titleButton).toHaveClass("line-through");
  });

  it("calls onEpisodeClick when title is clicked", async () => {
    const onEpisodeClick = vi.fn();
    render(
      <SortableEpisodeRow
        {...defaultProps}
        onEpisodeClick={onEpisodeClick}
      />,
    );
    await userEvent.click(screen.getByText("피의 서약"));
    expect(onEpisodeClick).toHaveBeenCalledWith("e1");
  });

  it("calls onDeleteRequest when trash button is clicked", async () => {
    const onDeleteRequest = vi.fn();
    render(
      <SortableEpisodeRow
        {...defaultProps}
        onDeleteRequest={onDeleteRequest}
      />,
    );
    await userEvent.click(screen.getByLabelText("삭제"));
    expect(onDeleteRequest).toHaveBeenCalledWith("e1");
  });
});

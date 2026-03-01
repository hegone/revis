import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EpisodeList } from "@/features/works/ui/components/episode-list";
import type { Episode } from "@/core/types/episode";

// Mock @dnd-kit/core
vi.mock("@dnd-kit/core", () => ({
  DndContext: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  DragOverlay: () => null,
  PointerSensor: vi.fn(),
  KeyboardSensor: vi.fn(),
  closestCenter: vi.fn(),
  useSensor: vi.fn(),
  useSensors: () => [],
}));

// Mock @dnd-kit/sortable
vi.mock("@dnd-kit/sortable", () => ({
  SortableContext: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
  verticalListSortingStrategy: {},
  arrayMove: vi.fn(),
  sortableKeyboardCoordinates: vi.fn(),
  useSortable: () => ({
    attributes: {},
    listeners: {},
    setNodeRef: vi.fn(),
    setActivatorNodeRef: vi.fn(),
    transform: null,
    transition: null,
    isDragging: false,
  }),
}));

// Mock @dnd-kit/utilities
vi.mock("@dnd-kit/utilities", () => ({
  CSS: { Transform: { toString: () => null } },
}));

const makeEpisode = (overrides: Partial<Episode>): Episode => ({
  id: "ep-1",
  workId: "w1",
  episodeNumber: 1,
  episodeType: "main",
  title: null,
  contentJson: null,
  contentText: null,
  charCount: 1000,
  charCountWithSpaces: 1100,
  status: "draft",
  writingTimeSeconds: 0,
  version: 1,
  lastSnapshotAt: null,
  createdAt: "2026-01-01T00:00:00Z",
  updatedAt: "2026-01-01T00:00:00Z",
  ...overrides,
});

const mockEpisodes: Episode[] = [
  makeEpisode({
    id: "e1",
    episodeNumber: 1,
    title: "피의 서약",
    charCount: 5433,
    status: "published",
    updatedAt: "2026-02-25T18:00:00Z",
  }),
  makeEpisode({
    id: "e2",
    episodeNumber: 2,
    title: "거짓된 동맹",
    charCount: 6102,
    status: "draft",
    updatedAt: "2026-02-24T18:00:00Z",
  }),
];

const defaultProps = {
  episodes: mockEpisodes,
  onDelete: vi.fn(),
  onEpisodeClick: vi.fn(),
  onRenameEpisode: vi.fn(),
  onReorderEpisodes: vi.fn(),
};

describe("EpisodeList", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("renders episode rows", () => {
    render(<EpisodeList {...defaultProps} />);
    expect(screen.getByText("피의 서약")).toBeInTheDocument();
    expect(screen.getByText("거짓된 동맹")).toBeInTheDocument();
  });

  it("renders table header", () => {
    render(<EpisodeList {...defaultProps} />);
    expect(screen.getByText("회차")).toBeInTheDocument();
    expect(screen.getByText("제목")).toBeInTheDocument();
    expect(screen.getByText("글자 수")).toBeInTheDocument();
    expect(screen.getByText("상태")).toBeInTheDocument();
    expect(screen.getByText("수정일")).toBeInTheDocument();
  });

  it("shows empty state when no episodes", () => {
    render(<EpisodeList {...defaultProps} episodes={[]} />);
    expect(screen.getByText("아직 회차가 없어요")).toBeInTheDocument();
  });

  it("shows sort button with default label", () => {
    render(<EpisodeList {...defaultProps} />);
    expect(screen.getByTestId("sort-button")).toHaveTextContent("회차순");
  });

  it("opens and closes sort dropdown", async () => {
    render(<EpisodeList {...defaultProps} />);

    expect(screen.queryByTestId("sort-dropdown")).not.toBeInTheDocument();

    await userEvent.click(screen.getByTestId("sort-button"));
    expect(screen.getByTestId("sort-dropdown")).toBeInTheDocument();

    await userEvent.click(screen.getByTestId("sort-button"));
    expect(screen.queryByTestId("sort-dropdown")).not.toBeInTheDocument();
  });

  it("changes sort and updates label", async () => {
    render(<EpisodeList {...defaultProps} />);

    await userEvent.click(screen.getByTestId("sort-button"));
    await userEvent.click(screen.getByTestId("sort-option-title-asc"));

    expect(screen.getByTestId("sort-button")).toHaveTextContent("제목순");
  });

  it("shows drag handles when sorted by number", () => {
    render(<EpisodeList {...defaultProps} />);
    const handles = screen.getAllByTestId("drag-handle");
    expect(handles.length).toBe(2);
  });

  it("hides drag handles when sorted by title", async () => {
    render(<EpisodeList {...defaultProps} />);

    await userEvent.click(screen.getByTestId("sort-button"));
    await userEvent.click(screen.getByTestId("sort-option-title-asc"));

    expect(screen.queryAllByTestId("drag-handle")).toHaveLength(0);
  });

  it("triggers inline rename flow", async () => {
    const onRenameEpisode = vi.fn();
    render(
      <EpisodeList {...defaultProps} onRenameEpisode={onRenameEpisode} />,
    );

    const pencilButtons = screen.getAllByTestId("rename-button");
    await userEvent.click(pencilButtons[0]);

    const renameInput = screen.getByTestId("rename-input");
    expect(renameInput).toBeInTheDocument();

    await userEvent.clear(renameInput);
    await userEvent.type(renameInput, "새로운 제목{Enter}");

    expect(onRenameEpisode).toHaveBeenCalledWith("e1", "새로운 제목");
  });

  it("shows delete confirmation dialog on trash click", async () => {
    render(<EpisodeList {...defaultProps} />);

    const trashButtons = screen.getAllByLabelText("삭제");
    await userEvent.click(trashButtons[0]);

    expect(screen.getByText("회차를 삭제하시겠습니까?")).toBeInTheDocument();
    expect(screen.getByTestId("delete-confirm")).toBeInTheDocument();
    expect(screen.getByTestId("delete-cancel")).toBeInTheDocument();
  });

  it("calls onDelete when dialog confirm is clicked", async () => {
    const onDelete = vi.fn();
    render(<EpisodeList {...defaultProps} onDelete={onDelete} />);

    await userEvent.click(screen.getAllByLabelText("삭제")[0]);
    await userEvent.click(screen.getByTestId("delete-confirm"));

    expect(onDelete).toHaveBeenCalledWith("e1");
  });

  it("closes delete dialog on cancel", async () => {
    const onDelete = vi.fn();
    render(<EpisodeList {...defaultProps} onDelete={onDelete} />);

    await userEvent.click(screen.getAllByLabelText("삭제")[0]);
    await userEvent.click(screen.getByTestId("delete-cancel"));

    expect(screen.queryByText("회차를 삭제하시겠습니까?")).not.toBeInTheDocument();
    expect(onDelete).not.toHaveBeenCalled();
  });

  it("closes delete dialog on backdrop click", async () => {
    render(<EpisodeList {...defaultProps} />);

    await userEvent.click(screen.getAllByLabelText("삭제")[0]);
    expect(screen.getByText("회차를 삭제하시겠습니까?")).toBeInTheDocument();

    await userEvent.click(screen.getByTestId("delete-dialog-backdrop"));

    expect(screen.queryByText("회차를 삭제하시겠습니까?")).not.toBeInTheDocument();
  });
});

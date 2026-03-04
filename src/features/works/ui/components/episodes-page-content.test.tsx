import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EpisodesPageContent } from "@/features/works/ui/components/episodes-page-content";
import type { Work } from "@/core/types/work";
import type { Episode } from "@/core/types/episode";
import {
  updateEpisodeAction,
  deleteEpisodeAction,
} from "@/features/works/actions";

const mockPush = vi.fn();

// Mock next/navigation
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush }),
}));

// Mock next/dynamic so lazy-loaded components render in jsdom
vi.mock("next/dynamic", async () => {
  const { mockNextDynamic } = await import("@/core/test-utils/mock-next-dynamic");
  return mockNextDynamic();
});

// Mock server actions
vi.mock("@/features/works/actions", () => ({
  createEpisodeAction: vi.fn(),
  deleteEpisodeAction: vi.fn(),
  reorderEpisodesAction: vi.fn(),
  updateEpisodeAction: vi.fn(),
}));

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

const mockWork: Work = {
  id: "w1",
  userId: "u1",
  title: "그림자 검의 전설",
  genre: "hunter",
  platform: "kakaopage",
  status: "active",
  settings: {},
  createdAt: "2026-02-27T00:00:00Z",
  updatedAt: "2026-02-27T00:00:00Z",
};

const baseEpisode: Episode = {
  id: "e1",
  workId: "w1",
  episodeNumber: 1,
  episodeType: "main",
  title: "첫 회차",
  contentJson: null,
  contentText: null,
  charCount: 6102,
  charCountWithSpaces: 6800,
  status: "published",
  writingTimeSeconds: 0,
  version: 1,
  lastSnapshotAt: null,
  createdAt: "2026-02-26T00:00:00Z",
  updatedAt: "2026-02-26T18:00:00Z",
};

const secondEpisode: Episode = {
  ...baseEpisode,
  id: "e2",
  episodeNumber: 2,
  title: "둘째 회차",
  createdAt: "2026-02-26T00:10:00Z",
  updatedAt: "2026-02-26T18:10:00Z",
};

describe("EpisodesPageContent", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("renders work title", () => {
    render(
      <EpisodesPageContent work={mockWork} initialEpisodes={[baseEpisode]} />,
    );
    expect(screen.getByText("그림자 검의 전설")).toBeInTheDocument();
  });

  it("renders back to works button", () => {
    render(
      <EpisodesPageContent work={mockWork} initialEpisodes={[baseEpisode]} />,
    );
    expect(screen.getByText("작품 목록")).toBeInTheDocument();
  });

  it("renders episode status filter counts", () => {
    render(
      <EpisodesPageContent work={mockWork} initialEpisodes={[baseEpisode]} />,
    );
    const matches = screen.getAllByText("발행 완료");
    expect(matches.length).toBeGreaterThanOrEqual(1);
  });

  it("renders new episode button", () => {
    render(
      <EpisodesPageContent work={mockWork} initialEpisodes={[baseEpisode]} />,
    );
    expect(screen.getByText("새 회차")).toBeInTheDocument();
  });

  it("navigates to editor when an episode row is clicked", async () => {
    const user = userEvent.setup();
    render(
      <EpisodesPageContent work={mockWork} initialEpisodes={[baseEpisode]} />,
    );

    // Wait for lazy-loaded EpisodeList to render
    await waitFor(() => {
      expect(screen.getByText("첫 회차")).toBeInTheDocument();
    });

    await user.click(screen.getByText("첫 회차"));

    expect(mockPush).toHaveBeenCalledWith("/editor/w1/e1");
  });

  it("calls updateEpisodeAction on rename", async () => {
    vi.mocked(updateEpisodeAction).mockResolvedValueOnce({
      success: true,
      data: { episode: { ...baseEpisode, title: "새 제목" } },
    });

    render(<EpisodesPageContent work={mockWork} initialEpisodes={[baseEpisode]} />);

    await waitFor(() => {
      expect(screen.getByTestId("rename-button")).toBeInTheDocument();
    });

    await userEvent.click(screen.getByTestId("rename-button"));

    const renameInput = screen.getByTestId("rename-input");
    await userEvent.clear(renameInput);
    await userEvent.type(renameInput, "새 제목{Enter}");

    await waitFor(() => {
      expect(updateEpisodeAction).toHaveBeenCalledWith({
        workId: "w1",
        episodeId: "e1",
        title: "새 제목",
      });
    });
  });

  it("optimistically removes episode on delete and calls action", async () => {
    vi.mocked(deleteEpisodeAction).mockResolvedValueOnce({
      success: true,
      data: {
        episodes: [],
      },
    });

    render(<EpisodesPageContent work={mockWork} initialEpisodes={[baseEpisode]} />);

    // Wait for lazy-loaded EpisodeList to render
    await waitFor(() => {
      expect(screen.getByText("첫 회차")).toBeInTheDocument();
    });

    // Click trash → dialog → confirm
    await userEvent.click(screen.getByLabelText("삭제"));
    await userEvent.click(screen.getByTestId("delete-confirm"));

    // Episode should be optimistically removed
    await waitFor(() => {
      expect(screen.queryByText("첫 회차")).not.toBeInTheDocument();
    });

    expect(deleteEpisodeAction).toHaveBeenCalledWith({
      workId: "w1",
      episodeId: "e1",
    });
  });

  it("rolls back delete on action failure", async () => {
    vi.mocked(deleteEpisodeAction).mockResolvedValueOnce({
      success: false,
      error: { code: "DELETE_FAILED", message: "삭제 실패" },
    });

    render(<EpisodesPageContent work={mockWork} initialEpisodes={[baseEpisode]} />);

    await waitFor(() => {
      expect(screen.getByLabelText("삭제")).toBeInTheDocument();
    });

    await userEvent.click(screen.getByLabelText("삭제"));
    await userEvent.click(screen.getByTestId("delete-confirm"));

    // Episode should reappear after rollback
    await waitFor(() => {
      expect(screen.getByText("첫 회차")).toBeInTheDocument();
    });
  });

  it("preserves concurrent confirmed updates while rolling back failed delete", async () => {
    const user = userEvent.setup();
    let resolveDelete:
      | ((value: { success: false; error: { code: string; message: string } }) => void)
      | undefined;

    vi.mocked(deleteEpisodeAction).mockImplementationOnce(
      () => new Promise((resolve) => {
        resolveDelete = resolve as typeof resolveDelete;
      }),
    );
    vi.mocked(updateEpisodeAction).mockResolvedValueOnce({
      success: true,
      data: { episode: { ...secondEpisode, title: "바뀐 제목" } },
    });

    render(
      <EpisodesPageContent
        work={mockWork}
        initialEpisodes={[baseEpisode, secondEpisode]}
      />,
    );

    await waitFor(() => {
      expect(screen.getByText("첫 회차")).toBeInTheDocument();
      expect(screen.getByText("둘째 회차")).toBeInTheDocument();
    });

    await user.click(screen.getAllByLabelText("삭제")[0]);
    await user.click(screen.getByTestId("delete-confirm"));

    await user.click(screen.getByTestId("rename-button"));
    const renameInput = screen.getByTestId("rename-input");
    await user.clear(renameInput);
    await user.type(renameInput, "바뀐 제목{Enter}");

    if (resolveDelete) {
      resolveDelete({
        success: false,
        error: { code: "DELETE_FAILED", message: "삭제 실패" },
      });
    }

    await waitFor(() => {
      expect(screen.getByText("첫 회차")).toBeInTheDocument();
      expect(screen.getByText("바뀐 제목")).toBeInTheDocument();
    });
  });

  it("does not render old delete modal", () => {
    render(
      <EpisodesPageContent work={mockWork} initialEpisodes={[baseEpisode]} />,
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});

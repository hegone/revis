import { render, screen, waitFor } from "@testing-library/react";
import { EpisodesPageContent } from "@/features/works/ui/components/episodes-page-content";
import type { Work } from "@/core/types/work";
import type { Episode } from "@/core/types/episode";
import { reorderEpisodesAction } from "@/features/works/actions";

// Mock next/navigation
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
}));

// Mock server actions
vi.mock("@/features/works/actions", () => ({
  createEpisodeAction: vi.fn(),
  deleteEpisodeAction: vi.fn(),
  reorderEpisodesAction: vi.fn(),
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

const mockEpisodes: Episode[] = [
  {
    id: "e1",
    workId: "w1",
    episodeNumber: 2,
    episodeType: "main",
    title: "거짓된 동맹",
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
  },
];

describe("EpisodesPageContent", () => {
  it("renders work title", () => {
    render(
      <EpisodesPageContent work={mockWork} initialEpisodes={mockEpisodes} />,
    );
    expect(screen.getByText("그림자 검의 전설")).toBeInTheDocument();
  });

  it("renders back to works button", () => {
    render(
      <EpisodesPageContent work={mockWork} initialEpisodes={mockEpisodes} />,
    );
    expect(screen.getByText("작품 목록")).toBeInTheDocument();
  });

  it("renders episode status filter counts", () => {
    render(
      <EpisodesPageContent work={mockWork} initialEpisodes={mockEpisodes} />,
    );
    // "발행 완료" appears in both the status filter chip and the episode row badge
    const matches = screen.getAllByText("발행 완료");
    expect(matches.length).toBeGreaterThanOrEqual(1);
  });

  it("renders new episode button", () => {
    render(
      <EpisodesPageContent work={mockWork} initialEpisodes={mockEpisodes} />,
    );
    expect(screen.getByText("새 회차")).toBeInTheDocument();
  });

  it("reverts reorder on action failure", async () => {
    vi.mocked(reorderEpisodesAction).mockResolvedValueOnce({
      success: false,
      error: { code: "REORDER_INVALID", message: "회차 순서 변경에 실패했습니다." },
    });

    const episodes: Episode[] = [
      {
        ...mockEpisodes[0],
        id: "e1",
        episodeNumber: 1,
        title: "첫 회차",
      },
      {
        ...mockEpisodes[0],
        id: "e2",
        episodeNumber: 2,
        title: "둘째 회차",
      },
    ];

    render(<EpisodesPageContent work={mockWork} initialEpisodes={episodes} />);

    const user = (await import("@testing-library/user-event")).default.setup();

    await user.click(screen.getAllByLabelText("위로 이동")[1]);

    await waitFor(() => {
      const first = screen.getByText("1화");
      const second = screen.getByText("2화");
      expect(first.compareDocumentPosition(second)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    });
  });

  it("disables create while reorder is in flight", async () => {
    vi.mocked(reorderEpisodesAction).mockImplementation(() => new Promise(() => {}));

    const episodes: Episode[] = [
      {
        ...mockEpisodes[0],
        id: "e1",
        episodeNumber: 1,
        title: "첫 회차",
      },
      {
        ...mockEpisodes[0],
        id: "e2",
        episodeNumber: 2,
        title: "둘째 회차",
      },
    ];

    render(<EpisodesPageContent work={mockWork} initialEpisodes={episodes} />);

    const user = (await import("@testing-library/user-event")).default.setup();

    await user.click(screen.getAllByLabelText("위로 이동")[1]);

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "새 회차" })).toBeDisabled();
    });
  });
});

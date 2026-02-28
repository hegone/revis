import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EpisodeList } from "@/features/works/ui/components/episode-list";
import type { Episode } from "@/core/types/episode";

const mockEpisodes: Episode[] = [
  {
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
  },
  {
    id: "e2",
    workId: "w1",
    episodeNumber: 2,
    episodeType: "main",
    title: "거짓된 동맹",
    contentJson: null,
    contentText: null,
    charCount: 6102,
    charCountWithSpaces: 6800,
    status: "draft",
    writingTimeSeconds: 0,
    version: 1,
    lastSnapshotAt: null,
    createdAt: "2026-02-24T00:00:00Z",
    updatedAt: "2026-02-24T18:00:00Z",
  },
];

describe("EpisodeList", () => {
  it("invokes callbacks for row interactions", async () => {
    const onMoveUp = vi.fn();
    const onMoveDown = vi.fn();
    const onDelete = vi.fn();
    const onEpisodeClick = vi.fn();

    render(
      <EpisodeList
        episodes={mockEpisodes}
        onMoveUp={onMoveUp}
        onMoveDown={onMoveDown}
        onDelete={onDelete}
        onEpisodeClick={onEpisodeClick}
      />,
    );

    await userEvent.click(screen.getByRole("button", { name: "피의 서약" }));
    expect(onEpisodeClick).toHaveBeenCalledWith("e1");

    await userEvent.click(screen.getAllByLabelText("위로 이동")[1]);
    expect(onMoveUp).toHaveBeenCalledWith(1);

    await userEvent.click(screen.getAllByLabelText("아래로 이동")[0]);
    expect(onMoveDown).toHaveBeenCalledWith(0);

    await userEvent.click(screen.getAllByLabelText("삭제")[0]);
    expect(onDelete).toHaveBeenCalledWith("e1");
  });

  it("renders episode rows", () => {
    render(
      <EpisodeList
        episodes={mockEpisodes}
        onMoveUp={() => {}}
        onMoveDown={() => {}}
        onDelete={() => {}}
        onEpisodeClick={() => {}}
      />,
    );
    expect(screen.getByText("피의 서약")).toBeInTheDocument();
    expect(screen.getByText("거짓된 동맹")).toBeInTheDocument();
  });

  it("renders table header", () => {
    render(
      <EpisodeList
        episodes={mockEpisodes}
        onMoveUp={() => {}}
        onMoveDown={() => {}}
        onDelete={() => {}}
        onEpisodeClick={() => {}}
      />,
    );
    expect(screen.getByText("회차")).toBeInTheDocument();
    expect(screen.getByText("제목")).toBeInTheDocument();
    expect(screen.getByText("글자 수")).toBeInTheDocument();
    expect(screen.getByText("상태")).toBeInTheDocument();
  });

  it("shows empty state when no episodes", () => {
    render(
      <EpisodeList
        episodes={[]}
        onMoveUp={() => {}}
        onMoveDown={() => {}}
        onDelete={() => {}}
        onEpisodeClick={() => {}}
      />,
    );
    expect(screen.getByText("아직 회차가 없어요")).toBeInTheDocument();
  });
});

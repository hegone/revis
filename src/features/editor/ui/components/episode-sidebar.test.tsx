import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi } from "vitest";
import type { Episode } from "@/core/types/episode";
import { EpisodeSidebar } from "./episode-sidebar";

const mockPush = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush }),
}));

function makeEpisode(overrides: Partial<Episode> = {}): Episode {
  return {
    id: "ep-1",
    workId: "work-1",
    episodeNumber: 1,
    episodeType: "main",
    title: "첫 번째 이야기",
    contentJson: null,
    contentText: null,
    charCount: 0,
    charCountWithSpaces: 0,
    status: "draft",
    writingTimeSeconds: 0,
    version: 1,
    lastSnapshotAt: null,
    createdAt: "2025-01-01T00:00:00Z",
    updatedAt: "2025-01-01T00:00:00Z",
    ...overrides,
  };
}

const episodes: Episode[] = [
  makeEpisode({ id: "ep-1", episodeNumber: 1, title: "시작의 날" }),
  makeEpisode({
    id: "ep-2",
    episodeNumber: 2,
    title: "운명의 만남",
    status: "reviewing",
  }),
  makeEpisode({
    id: "ep-3",
    episodeNumber: 3,
    title: "전쟁의 서막",
    status: "ready",
  }),
];

describe("EpisodeSidebar", () => {
  beforeEach(() => {
    mockPush.mockClear();
  });

  it("renders episode list", () => {
    render(
      <EpisodeSidebar
        episodes={episodes}
        activeEpisodeId="ep-1"
        workId="work-1"
        isOpen={true}
      />,
    );

    expect(screen.getByText("시작의 날")).toBeInTheDocument();
    expect(screen.getByText("운명의 만남")).toBeInTheDocument();
    expect(screen.getByText("전쟁의 서막")).toBeInTheDocument();
  });

  it("filters episodes by title", async () => {
    render(
      <EpisodeSidebar
        episodes={episodes}
        activeEpisodeId="ep-1"
        workId="work-1"
        isOpen={true}
      />,
    );

    const searchInput = screen.getByPlaceholderText("회차 검색...");
    await userEvent.type(searchInput, "운명");

    await waitFor(() => {
      expect(screen.getByText("운명의 만남")).toBeInTheDocument();
      expect(screen.queryByText("시작의 날")).not.toBeInTheDocument();
      expect(screen.queryByText("전쟁의 서막")).not.toBeInTheDocument();
    });
  });

  it("filters episodes by number", async () => {
    render(
      <EpisodeSidebar
        episodes={episodes}
        activeEpisodeId="ep-1"
        workId="work-1"
        isOpen={true}
      />,
    );

    const searchInput = screen.getByPlaceholderText("회차 검색...");
    await userEvent.type(searchInput, "3");

    await waitFor(() => {
      expect(screen.getByText("전쟁의 서막")).toBeInTheDocument();
      expect(screen.queryByText("시작의 날")).not.toBeInTheDocument();
      expect(screen.queryByText("운명의 만남")).not.toBeInTheDocument();
    });
  });

  it("highlights active episode", () => {
    render(
      <EpisodeSidebar
        episodes={episodes}
        activeEpisodeId="ep-2"
        workId="work-1"
        isOpen={true}
      />,
    );

    const buttons = screen.getAllByRole("button");
    // Find the episode button for ep-2 (exclude search clear button)
    const activeButton = buttons.find(
      (btn) => btn.getAttribute("data-active") === "true",
    );
    expect(activeButton).toBeTruthy();
    expect(activeButton).toHaveStyle({ background: "var(--coral-light)" });
  });

  it("navigates with router.push on click", async () => {
    render(
      <EpisodeSidebar
        episodes={episodes}
        activeEpisodeId="ep-1"
        workId="work-1"
        isOpen={true}
      />,
    );

    await userEvent.click(screen.getByText("운명의 만남"));
    expect(mockPush).toHaveBeenCalledWith("/editor/work-1/ep-2");
  });

  it("sorts episodes by number descending", () => {
    render(
      <EpisodeSidebar
        episodes={episodes}
        activeEpisodeId="ep-1"
        workId="work-1"
        isOpen={true}
      />,
    );

    const episodeButtons = screen
      .getAllByRole("button")
      .filter((btn) => btn.getAttribute("data-active") !== null);
    const numbers = episodeButtons.map((btn) =>
      Number(btn.querySelector(".font-mono")?.textContent),
    );
    // Should be descending: 3, 2, 1
    expect(numbers).toEqual([3, 2, 1]);
  });

  it("collapses when isOpen is false", () => {
    render(
      <EpisodeSidebar
        episodes={episodes}
        activeEpisodeId="ep-1"
        workId="work-1"
        isOpen={false}
      />,
    );

    const sidebar = screen.getByTestId("episode-sidebar");
    expect(sidebar).toHaveStyle({ width: "0px" });
  });
});

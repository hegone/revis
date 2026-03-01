import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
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

    const searchInput = screen.getByPlaceholderText("검색...");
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

    const searchInput = screen.getByPlaceholderText("검색...");
    await userEvent.type(searchInput, "3");

    await waitFor(() => {
      expect(screen.getByText("전쟁의 서막")).toBeInTheDocument();
      expect(screen.queryByText("시작의 날")).not.toBeInTheDocument();
      expect(screen.queryByText("운명의 만남")).not.toBeInTheDocument();
    });
  });

  it("updates search query from input event after IME composition", () => {
    vi.useFakeTimers();
    render(
      <EpisodeSidebar
        episodes={episodes}
        activeEpisodeId="ep-1"
        workId="work-1"
        isOpen={true}
      />,
    );

    const searchInput = screen.getByPlaceholderText("검색...");
    fireEvent.input(searchInput, { target: { value: "운명" } });
    act(() => vi.advanceTimersByTime(200));

    expect(screen.getByText("운명의 만남")).toBeInTheDocument();
    expect(screen.queryByText("시작의 날")).not.toBeInTheDocument();
    expect(screen.queryByText("전쟁의 서막")).not.toBeInTheDocument();
    vi.useRealTimers();
  });

  it("keeps filtering updates during IME composition", () => {
    vi.useFakeTimers();
    render(
      <EpisodeSidebar
        episodes={episodes}
        activeEpisodeId="ep-1"
        workId="work-1"
        isOpen={true}
      />,
    );

    const searchInput = screen.getByPlaceholderText("검색...");

    fireEvent.compositionStart(searchInput);
    fireEvent.input(searchInput, { target: { value: "운명" } });
    act(() => vi.advanceTimersByTime(200));

    expect(searchInput).toHaveValue("운명");
    expect(screen.getByText("운명의 만남")).toBeInTheDocument();
    expect(screen.queryByText("시작의 날")).not.toBeInTheDocument();
    expect(screen.queryByText("전쟁의 서막")).not.toBeInTheDocument();

    fireEvent.compositionEnd(searchInput, { data: "운명" });
    act(() => vi.advanceTimersByTime(200));

    expect(screen.getByText("운명의 만남")).toBeInTheDocument();
    expect(screen.queryByText("시작의 날")).not.toBeInTheDocument();
    expect(screen.queryByText("전쟁의 서막")).not.toBeInTheDocument();
    vi.useRealTimers();
  });

  it("keeps deleting korean query when Backspace is held", async () => {
    const user = userEvent.setup();

    render(
      <EpisodeSidebar
        episodes={episodes}
        activeEpisodeId="ep-1"
        workId="work-1"
        isOpen={true}
      />,
    );

    const searchInput = screen.getByPlaceholderText("검색...");
    await user.type(searchInput, "운명의 만남");

    await waitFor(() => {
      expect(screen.getByText("운명의 만남")).toBeInTheDocument();
      expect(screen.queryByText("시작의 날")).not.toBeInTheDocument();
    });

    await user.keyboard("{Backspace>12/}");

    await waitFor(() => {
      expect(searchInput).toHaveValue("");
      expect(screen.getByText("시작의 날")).toBeInTheDocument();
      expect(screen.getByText("운명의 만남")).toBeInTheDocument();
      expect(screen.getByText("전쟁의 서막")).toBeInTheDocument();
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

    const sidebar = screen.getByTestId("episode-sidebar");
    const activeItem = sidebar.querySelector("[data-active='true']");
    expect(activeItem).toBeTruthy();
    expect(activeItem).toHaveStyle({ background: "var(--coral-light)" });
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

  it("sorts episodes by number descending by default", () => {
    render(
      <EpisodeSidebar
        episodes={episodes}
        activeEpisodeId="ep-1"
        workId="work-1"
        isOpen={true}
      />,
    );

    const sidebar = screen.getByTestId("episode-sidebar");
    const items = Array.from(sidebar.querySelectorAll("[data-active]"));
    const numbers = items.map((el) =>
      Number(el.querySelector(".font-mono")?.textContent),
    );
    // Should be descending: 3, 2, 1
    expect(numbers).toEqual([3, 2, 1]);
  });

  it("sorts episodes by number ascending when selected", async () => {
    render(
      <EpisodeSidebar
        episodes={episodes}
        activeEpisodeId="ep-1"
        workId="work-1"
        isOpen={true}
      />,
    );

    await userEvent.click(screen.getByLabelText("정렬 기준 변경"));
    await userEvent.click(screen.getByText("오래된순"));

    const sidebar = screen.getByTestId("episode-sidebar");
    const items = Array.from(sidebar.querySelectorAll("[data-active]"));
    const numbers = items.map((el) =>
      Number(el.querySelector(".font-mono")?.textContent),
    );
    expect(numbers).toEqual([1, 2, 3]);
  });

  it("sorts episodes by title when selected", async () => {
    render(
      <EpisodeSidebar
        episodes={episodes}
        activeEpisodeId="ep-1"
        workId="work-1"
        isOpen={true}
      />,
    );

    await userEvent.click(screen.getByLabelText("정렬 기준 변경"));
    await userEvent.click(screen.getByText("제목순"));

    const sidebar = screen.getByTestId("episode-sidebar");
    const items = Array.from(sidebar.querySelectorAll("[data-active]"));
    const titles = items.map((el) =>
      el.querySelector("button")?.textContent,
    );
    // Korean alphabetical: 시작의 날, 운명의 만남, 전쟁의 서막
    expect(titles).toEqual(["시작의 날", "운명의 만남", "전쟁의 서막"]);
  });

  it("sorts episodes by status when selected", async () => {
    render(
      <EpisodeSidebar
        episodes={episodes}
        activeEpisodeId="ep-1"
        workId="work-1"
        isOpen={true}
      />,
    );

    await userEvent.click(screen.getByLabelText("정렬 기준 변경"));
    await userEvent.click(screen.getByText("상태순"));

    const sidebar = screen.getByTestId("episode-sidebar");
    const items = Array.from(sidebar.querySelectorAll("[data-active]"));
    const numbers = items.map((el) =>
      Number(el.querySelector(".font-mono")?.textContent),
    );
    // draft(ep-1) → reviewing(ep-2) → ready(ep-3)
    expect(numbers).toEqual([1, 2, 3]);
  });

  it("renders add new button when onCreateEpisode is provided", () => {
    const onCreateEpisode = vi.fn();
    render(
      <EpisodeSidebar
        episodes={episodes}
        activeEpisodeId="ep-1"
        workId="work-1"
        isOpen={true}
        onCreateEpisode={onCreateEpisode}
      />,
    );

    expect(screen.getByLabelText("새 회차 추가")).toBeInTheDocument();
  });

  it("does not render add new button without onCreateEpisode", () => {
    render(
      <EpisodeSidebar
        episodes={episodes}
        activeEpisodeId="ep-1"
        workId="work-1"
        isOpen={true}
      />,
    );

    expect(screen.queryByLabelText("새 회차 추가")).not.toBeInTheDocument();
  });

  it("fires onCreateEpisode when add new button is clicked", async () => {
    const onCreateEpisode = vi.fn();
    render(
      <EpisodeSidebar
        episodes={episodes}
        activeEpisodeId="ep-1"
        workId="work-1"
        isOpen={true}
        onCreateEpisode={onCreateEpisode}
      />,
    );

    await userEvent.click(screen.getByLabelText("새 회차 추가"));
    expect(onCreateEpisode).toHaveBeenCalledOnce();
  });

  it("shows episode count in header", () => {
    render(
      <EpisodeSidebar
        episodes={episodes}
        activeEpisodeId="ep-1"
        workId="work-1"
        isOpen={true}
      />,
    );

    expect(screen.getByText("회차")).toBeInTheDocument();
    // Count badge uses tabular-nums class to distinguish from episode numbers
    const countBadge = screen
      .getByText("회차")
      .parentElement?.querySelector(".tabular-nums");
    expect(countBadge?.textContent).toBe("3");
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

  // --- Drag & Drop tests ---

  describe("drag and drop", () => {
    it("shows drag handles when onReorderEpisodes is provided and sort is by number", () => {
      const onReorder = vi.fn();
      render(
        <EpisodeSidebar
          episodes={episodes}
          activeEpisodeId="ep-1"
          workId="work-1"
          isOpen={true}
          onReorderEpisodes={onReorder}
        />,
      );

      const handles = screen.getAllByTestId("drag-handle");
      expect(handles).toHaveLength(3);
    });

    it("hides drag handles when sorted by title", async () => {
      const onReorder = vi.fn();
      render(
        <EpisodeSidebar
          episodes={episodes}
          activeEpisodeId="ep-1"
          workId="work-1"
          isOpen={true}
          onReorderEpisodes={onReorder}
        />,
      );

      // Switch to title sort
      await userEvent.click(screen.getByLabelText("정렬 기준 변경"));
      await userEvent.click(screen.getByText("제목순"));

      expect(screen.queryAllByTestId("drag-handle")).toHaveLength(0);
    });

    it("hides drag handles when sorted by status", async () => {
      const onReorder = vi.fn();
      render(
        <EpisodeSidebar
          episodes={episodes}
          activeEpisodeId="ep-1"
          workId="work-1"
          isOpen={true}
          onReorderEpisodes={onReorder}
        />,
      );

      await userEvent.click(screen.getByLabelText("정렬 기준 변경"));
      await userEvent.click(screen.getByText("상태순"));

      expect(screen.queryAllByTestId("drag-handle")).toHaveLength(0);
    });

    it("does not show drag handles without onReorderEpisodes prop", () => {
      render(
        <EpisodeSidebar
          episodes={episodes}
          activeEpisodeId="ep-1"
          workId="work-1"
          isOpen={true}
        />,
      );

      expect(screen.queryAllByTestId("drag-handle")).toHaveLength(0);
    });

    it("shows drag handles in ascending sort mode", async () => {
      const onReorder = vi.fn();
      render(
        <EpisodeSidebar
          episodes={episodes}
          activeEpisodeId="ep-1"
          workId="work-1"
          isOpen={true}
          onReorderEpisodes={onReorder}
        />,
      );

      await userEvent.click(screen.getByLabelText("정렬 기준 변경"));
      await userEvent.click(screen.getByText("오래된순"));

      const handles = screen.getAllByTestId("drag-handle");
      expect(handles).toHaveLength(3);
    });

    it("hides drag handles when search is active", async () => {
      const onReorder = vi.fn();
      render(
        <EpisodeSidebar
          episodes={episodes}
          activeEpisodeId="ep-1"
          workId="work-1"
          isOpen={true}
          onReorderEpisodes={onReorder}
        />,
      );

      // Drag handles visible before search
      expect(screen.getAllByTestId("drag-handle")).toHaveLength(3);

      // Type in search
      const searchInput = screen.getByPlaceholderText("검색...");
      await userEvent.type(searchInput, "시작");

      await waitFor(() => {
        expect(screen.queryAllByTestId("drag-handle")).toHaveLength(0);
      });
    });
  });
});

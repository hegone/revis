import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { CodexEntry } from "@/core/types/codex";
import { CodexSearchResultCard } from "../codex-search-result-card";

const MOCK_CHARACTER: CodexEntry = {
  id: "char-1",
  workId: "work-1",
  category: "character",
  name: "강하늘",
  description: "주인공",
  attributes: { grade: "S", appearance: ["검은 머리", "붉은 눈"] },
  speechSamples: [],
  status: "confirmed",
  firstEpisode: 1,
  lastEpisode: 50,
  createdAt: "2026-01-01",
  updatedAt: "2026-03-01",
};

const MOCK_ITEM: CodexEntry = {
  id: "item-1",
  workId: "work-1",
  category: "item",
  name: "파멸의 검",
  description: "저주받은 검",
  attributes: { ability: "모든 것을 베는 힘" },
  speechSamples: [],
  status: "draft",
  firstEpisode: null,
  lastEpisode: null,
  createdAt: "2026-01-01",
  updatedAt: "2026-02-01",
};

describe("CodexSearchResultCard", () => {
  it("renders entry name", () => {
    render(<CodexSearchResultCard entry={MOCK_CHARACTER} linkCount={0} onClick={vi.fn()} />);
    expect(screen.getByText("강하늘")).toBeInTheDocument();
  });

  it("renders grade badge when grade exists", () => {
    render(<CodexSearchResultCard entry={MOCK_CHARACTER} linkCount={0} onClick={vi.fn()} />);
    expect(screen.getByText("S")).toBeInTheDocument();
  });

  it("renders first field preview for array values", () => {
    render(<CodexSearchResultCard entry={MOCK_CHARACTER} linkCount={0} onClick={vi.fn()} />);
    expect(screen.getByText("검은 머리, 붉은 눈")).toBeInTheDocument();
  });

  it("renders first field preview for string values", () => {
    render(<CodexSearchResultCard entry={MOCK_ITEM} linkCount={0} onClick={vi.fn()} />);
    expect(screen.getByText("모든 것을 베는 힘")).toBeInTheDocument();
  });

  it("applies category border color via inline style", () => {
    const { container } = render(
      <CodexSearchResultCard entry={MOCK_CHARACTER} linkCount={0} onClick={vi.fn()} />,
    );
    const button = container.querySelector("button");
    expect(button).toHaveStyle({ borderLeftColor: "#8B5CF6" });
  });

  it("calls onClick with entry id when clicked", async () => {
    const handleClick = vi.fn();
    render(<CodexSearchResultCard entry={MOCK_CHARACTER} linkCount={0} onClick={handleClick} />);
    await userEvent.click(screen.getByRole("button"));
    expect(handleClick).toHaveBeenCalledWith("char-1");
  });

  it("shows link count when linkCount > 0", () => {
    render(<CodexSearchResultCard entry={MOCK_CHARACTER} linkCount={3} onClick={vi.fn()} />);
    expect(screen.getByText("관계 3")).toBeInTheDocument();
  });

  it("hides link count when linkCount is 0", () => {
    render(<CodexSearchResultCard entry={MOCK_CHARACTER} linkCount={0} onClick={vi.fn()} />);
    expect(screen.queryByText(/관계/)).not.toBeInTheDocument();
  });

  it("shows membership summary instead of first field for characters", () => {
    render(
      <CodexSearchResultCard
        entry={MOCK_CHARACTER}
        linkCount={0}
        membershipSummary="어둠의 기사단 (단장)"
        onClick={vi.fn()}
      />,
    );
    expect(screen.getByText("어둠의 기사단 (단장)")).toBeInTheDocument();
    expect(screen.queryByText("검은 머리, 붉은 눈")).not.toBeInTheDocument();
  });

  it("shows relation context with arrow prefix and coral styling when present", () => {
    render(
      <CodexSearchResultCard
        entry={MOCK_CHARACTER}
        linkCount={1}
        relationContext="활빈당 · 직책: 두목"
        onClick={vi.fn()}
      />,
    );
    expect(screen.getByText(/↳.*활빈당 · 직책: 두목/)).toBeInTheDocument();
    // Relation context takes priority over membership and field preview
    expect(screen.queryByText("검은 머리, 붉은 눈")).not.toBeInTheDocument();
  });

  it("relation context takes priority over membership summary", () => {
    render(
      <CodexSearchResultCard
        entry={MOCK_CHARACTER}
        linkCount={1}
        membershipSummary="어둠의 기사단 (단장)"
        relationContext="활빈당 · 직책: 두목"
        onClick={vi.fn()}
      />,
    );
    expect(screen.getByText(/활빈당 · 직책: 두목/)).toBeInTheDocument();
    expect(screen.queryByText("어둠의 기사단 (단장)")).not.toBeInTheDocument();
  });
});

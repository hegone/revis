import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { CodexEntry } from "@/core/types/codex";
import { CharacterCard } from "@/features/codex/ui/components/character-card";

const MOCK_CHARACTER: CodexEntry = {
  id: "char-1",
  workId: "work-1",
  category: "character",
  name: "강하늘",
  description: "주인공",
  attributes: {
    appearance: "검은 머리, 키 180cm",
    grade: "S",
    skills: ["검술", "마법"],
    affiliation: "검의 학교",
  },
  speechSamples: ["내가 지킨다."],
  status: "confirmed",
  firstEpisode: 1,
  lastEpisode: 100,
  createdAt: "2026-01-01",
  updatedAt: "2026-03-01",
};

describe("CharacterCard", () => {
  const defaultProps = {
    entry: MOCK_CHARACTER,
    isProtagonist: false,
    relations: [],
    recentChanges: [],
    characterNames: new Map<string, string>(),
    epRange: { from: null, to: null },
    onClick: vi.fn(),
  };

  it("renders character name and grade", () => {
    render(<CharacterCard {...defaultProps} />);
    expect(screen.getByText("강하늘")).toBeInTheDocument();
    expect(screen.getByText("S")).toBeInTheDocument();
  });

  it("renders appearance text", () => {
    render(<CharacterCard {...defaultProps} />);
    expect(screen.getByText("검은 머리, 키 180cm")).toBeInTheDocument();
  });

  it("renders skills", () => {
    render(<CharacterCard {...defaultProps} />);
    expect(screen.getByText("검술 · 마법")).toBeInTheDocument();
  });

  it("renders speech sample", () => {
    render(<CharacterCard {...defaultProps} />);
    expect(screen.getByText(/내가 지킨다/)).toBeInTheDocument();
  });

  it("calls onClick when clicked", async () => {
    const onClick = vi.fn();
    render(<CharacterCard {...defaultProps} onClick={onClick} />);
    await userEvent.click(screen.getByText("강하늘"));
    expect(onClick).toHaveBeenCalled();
  });

  it("shows draft status badge for draft entries", () => {
    const draftEntry = { ...MOCK_CHARACTER, status: "draft" as const };
    render(<CharacterCard {...defaultProps} entry={draftEntry} />);
    expect(screen.getByText("초안")).toBeInTheDocument();
  });

  it("dims card when outside active episode range", () => {
    const { container } = render(
      <CharacterCard
        {...defaultProps}
        entry={{ ...MOCK_CHARACTER, firstEpisode: 50, lastEpisode: 60 }}
        epRange={{ from: 1, to: 10 }}
      />,
    );
    const button = container.querySelector("button");
    expect(button).toHaveClass("opacity-40");
  });
});

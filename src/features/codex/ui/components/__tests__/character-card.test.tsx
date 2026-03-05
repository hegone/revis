import { render, screen } from "@testing-library/react";
import type { CodexEntry } from "@/core/types/codex";
import { CharacterCard } from "@/features/codex/ui/components/character-card";

vi.mock("next/link", () => ({
  default: ({
    children,
    href,
    ...rest
  }: {
    children: React.ReactNode;
    href: string;
    [key: string]: unknown;
  }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

const MOCK_CHARACTER: CodexEntry = {
  id: "char-1",
  workId: "work-1",
  category: "character",
  name: "강하늘",
  description: "주인공",
  attributes: {
    appearance: "검은 머리, 키 180cm",
    grade: "S",
    traits: ["검술", "마법"],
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
    workId: "work-1",
    linkCount: 0,
    epRange: { from: null, to: null },
    membershipSummary: "검의 학교",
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
    expect(screen.getByText("검술")).toBeInTheDocument();
    expect(screen.getByText("마법")).toBeInTheDocument();
  });

  it("renders speech sample", () => {
    render(<CharacterCard {...defaultProps} />);
    expect(screen.getByText(/내가 지킨다/)).toBeInTheDocument();
  });

  it("renders as a link to the entry page", () => {
    render(<CharacterCard {...defaultProps} />);
    const link = screen.getByText("강하늘").closest("a");
    expect(link).toHaveAttribute("href", "/codex/work-1/char-1");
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
    const link = container.querySelector("a");
    expect(link).toHaveClass("opacity-40");
  });

  it("renders episode range when firstEpisode is 0", () => {
    render(
      <CharacterCard
        {...defaultProps}
        entry={{ ...MOCK_CHARACTER, firstEpisode: 0, lastEpisode: 2 }}
      />,
    );

    expect(screen.getByText("프롤로그 – 2화")).toBeInTheDocument();
  });
});

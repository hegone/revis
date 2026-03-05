import { render, screen } from "@testing-library/react";
import type { CodexEntry } from "@/core/types/codex";
import { WorldEntryRow } from "@/features/codex/ui/components/world-entry-row";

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

const MOCK_PLACE: CodexEntry = {
  id: "place-1",
  workId: "work-1",
  category: "place",
  name: "검의 학교",
  description: "대륙 최고의 검술 학교로 수천 년의 역사를 가지고 있다.",
  attributes: { grade: "A", location: "대륙 북부" },
  speechSamples: [],
  status: "confirmed",
  firstEpisode: 5,
  lastEpisode: 80,
  createdAt: "2026-01-01",
  updatedAt: "2026-03-01",
};

describe("WorldEntryRow", () => {
  const defaultProps = {
    entry: MOCK_PLACE,
    workId: "work-1",
    dimmed: false,
  };

  it("renders entry name and category label", () => {
    render(<WorldEntryRow {...defaultProps} />);
    expect(screen.getByText("검의 학교")).toBeInTheDocument();
    expect(screen.getByText("장소")).toBeInTheDocument();
  });

  it("renders description", () => {
    render(<WorldEntryRow {...defaultProps} />);
    expect(screen.getByText(/대륙 최고의 검술 학교/)).toBeInTheDocument();
  });

  it("renders grade badge", () => {
    render(<WorldEntryRow {...defaultProps} />);
    expect(screen.getByText("A")).toBeInTheDocument();
  });

  it("renders as a link to the entry page", () => {
    render(<WorldEntryRow {...defaultProps} />);
    const link = screen.getByText("검의 학교").closest("a");
    expect(link).toHaveAttribute("href", "/codex/work-1/place-1");
  });

  it("applies dimmed styling when dimmed", () => {
    const { container } = render(<WorldEntryRow {...defaultProps} dimmed />);
    const link = container.querySelector("a");
    expect(link).toHaveClass("opacity-40");
  });

  it("shows draft badge for draft entries", () => {
    const draftEntry = { ...MOCK_PLACE, status: "draft" as const };
    render(<WorldEntryRow {...defaultProps} entry={draftEntry} />);
    expect(screen.getByText("초안")).toBeInTheDocument();
  });

  it("renders episode range when firstEpisode is 0", () => {
    render(
      <WorldEntryRow
        {...defaultProps}
        entry={{ ...MOCK_PLACE, firstEpisode: 0, lastEpisode: 4 }}
      />,
    );

    expect(screen.getByText("프롤로그 – 4화")).toBeInTheDocument();
  });
});

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { CodexCategory, CodexEntry, CodexEntryLink } from "@/core/types/codex";
import { CodexEntrySlidePanel } from "../codex-entry-slide-panel";

const MOCK_ENTRY: CodexEntry = {
  id: "char-1",
  workId: "work-1",
  category: "character",
  name: "강하늘",
  description: "주인공",
  attributes: { grade: "S", appearance: ["검은 머리"], age: "17세", personality: ["용감함"] },
  speechSamples: ["나는 절대 포기하지 않아.", "이건 내 싸움이야."],
  status: "confirmed",
  firstEpisode: 1,
  lastEpisode: 50,
  createdAt: "2026-01-01",
  updatedAt: "2026-03-01",
};

const MOCK_LINKS: CodexEntryLink[] = [
  {
    id: "link-1",
    workId: "work-1",
    presetKey: "belongs_to",
    fromEntryId: "char-1",
    toEntryId: "org-1",
    properties: { role: "두목" },
    description: null,
    startEpisode: null,
    endEpisode: null,
    source: "author",
    suggestionId: null,
    createdAt: "2026-01-01",
    updatedAt: "2026-01-01",
  },
];

const MOCK_ENTRIES_MAP = new Map<string, { name: string; category: CodexCategory }>([
  ["org-1", { name: "어둠의 기사단", category: "organization" }],
]);

describe("CodexEntrySlidePanel", () => {
  it("renders entry name and grade in header", () => {
    render(
      <CodexEntrySlidePanel
        entry={MOCK_ENTRY}
        links={MOCK_LINKS}
        entriesMap={MOCK_ENTRIES_MAP}
        isLoading={false}
        onClose={vi.fn()}
        onEntryClick={vi.fn()}
      />,
    );
    expect(screen.getByText("강하늘")).toBeInTheDocument();
    expect(screen.getByText("S")).toBeInTheDocument();
  });

  it("shows loading spinner when isLoading", () => {
    const { container } = render(
      <CodexEntrySlidePanel
        entry={MOCK_ENTRY}
        links={null}
        entriesMap={MOCK_ENTRIES_MAP}
        isLoading={true}
        onClose={vi.fn()}
        onEntryClick={vi.fn()}
      />,
    );
    expect(container.querySelector(".animate-spin")).toBeInTheDocument();
  });

  it("calls onClose when back button is clicked", async () => {
    const handleClose = vi.fn();
    render(
      <CodexEntrySlidePanel
        entry={MOCK_ENTRY}
        links={MOCK_LINKS}
        entriesMap={MOCK_ENTRIES_MAP}
        isLoading={false}
        onClose={handleClose}
        onEntryClick={vi.fn()}
      />,
    );
    await userEvent.click(screen.getByLabelText("패널 닫기"));
    expect(handleClose).toHaveBeenCalledTimes(1);
  });

  it("renders quick status fields", () => {
    render(
      <CodexEntrySlidePanel
        entry={MOCK_ENTRY}
        links={[]}
        entriesMap={MOCK_ENTRIES_MAP}
        isLoading={false}
        onClose={vi.fn()}
        onEntryClick={vi.fn()}
      />,
    );
    expect(screen.getByText("외모")).toBeInTheDocument();
    expect(screen.getByText("검은 머리")).toBeInTheDocument();
    expect(screen.getByText("나이")).toBeInTheDocument();
    expect(screen.getByText("17세")).toBeInTheDocument();
  });

  it("renders speech samples when present", () => {
    render(
      <CodexEntrySlidePanel
        entry={MOCK_ENTRY}
        links={[]}
        entriesMap={MOCK_ENTRIES_MAP}
        isLoading={false}
        onClose={vi.fn()}
        onEntryClick={vi.fn()}
      />,
    );
    expect(screen.getByText(/나는 절대 포기하지 않아/)).toBeInTheDocument();
    expect(screen.getByText(/이건 내 싸움이야/)).toBeInTheDocument();
  });

  it("does not render speech section when empty", () => {
    const entryNoSpeech = { ...MOCK_ENTRY, speechSamples: [] };
    render(
      <CodexEntrySlidePanel
        entry={entryNoSpeech}
        links={[]}
        entriesMap={MOCK_ENTRIES_MAP}
        isLoading={false}
        onClose={vi.fn()}
        onEntryClick={vi.fn()}
      />,
    );
    expect(screen.queryByText("말투")).not.toBeInTheDocument();
  });

  it("renders related entry and calls onEntryClick", async () => {
    const handleEntryClick = vi.fn();
    render(
      <CodexEntrySlidePanel
        entry={MOCK_ENTRY}
        links={MOCK_LINKS}
        entriesMap={MOCK_ENTRIES_MAP}
        isLoading={false}
        onClose={vi.fn()}
        onEntryClick={handleEntryClick}
      />,
    );
    expect(screen.getByText("어둠의 기사단")).toBeInTheDocument();
    await userEvent.click(screen.getByText("어둠의 기사단"));
    expect(handleEntryClick).toHaveBeenCalledWith("org-1");
  });

  it("shows empty relations message when no links", () => {
    render(
      <CodexEntrySlidePanel
        entry={MOCK_ENTRY}
        links={[]}
        entriesMap={MOCK_ENTRIES_MAP}
        isLoading={false}
        onClose={vi.fn()}
        onEntryClick={vi.fn()}
      />,
    );
    expect(screen.getByText("연결된 항목이 없습니다")).toBeInTheDocument();
  });

  it("renders link property details in relations", () => {
    render(
      <CodexEntrySlidePanel
        entry={MOCK_ENTRY}
        links={MOCK_LINKS}
        entriesMap={MOCK_ENTRIES_MAP}
        isLoading={false}
        onClose={vi.fn()}
        onEntryClick={vi.fn()}
      />,
    );
    // Link property { role: "두목" } → "직책: 두목"
    expect(screen.getByText("직책: 두목")).toBeInTheDocument();
  });

  it("shows failure message when links is null", () => {
    render(
      <CodexEntrySlidePanel
        entry={MOCK_ENTRY}
        links={null}
        entriesMap={MOCK_ENTRIES_MAP}
        isLoading={false}
        onClose={vi.fn()}
        onEntryClick={vi.fn()}
      />,
    );
    expect(screen.getByText("관계 불러오기 실패")).toBeInTheDocument();
  });
});

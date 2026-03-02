import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { CodexEntry, CharacterRelation } from "@/core/types/codex";
import { ToastProvider } from "@/core/ui/toast";
import { CodexPageContent } from "@/features/codex/ui/components/codex-page-content";

vi.mock("@/features/codex/actions", () => ({
  createCodexEntryAction: vi.fn(),
  updateCodexEntryAction: vi.fn(),
  deleteCodexEntryAction: vi.fn(),
  searchCodexEntriesAction: vi.fn().mockResolvedValue({
    success: true,
    data: { entries: [] },
  }),
  getCodexChangelogAction: vi.fn().mockResolvedValue({
    success: true,
    data: { changelog: [] },
  }),
  listCharacterRelationsAction: vi.fn().mockResolvedValue({
    success: true,
    data: { relations: [] },
  }),
}));

const MOCK_ENTRIES: CodexEntry[] = [
  {
    id: "char-1",
    workId: "work-1",
    category: "character",
    name: "강하늘",
    description: "주인공",
    attributes: { grade: "S", appearance: "검은 머리" },
    speechSamples: [],
    status: "confirmed",
    firstEpisode: 1,
    lastEpisode: 100,
    createdAt: "2026-01-01",
    updatedAt: "2026-03-01",
  },
  {
    id: "place-1",
    workId: "work-1",
    category: "place",
    name: "검의 학교",
    description: "유서 깊은 학교",
    attributes: { grade: "A" },
    speechSamples: [],
    status: "confirmed",
    firstEpisode: 5,
    lastEpisode: 80,
    createdAt: "2026-01-01",
    updatedAt: "2026-03-01",
  },
  {
    id: "item-1",
    workId: "work-1",
    category: "item",
    name: "성검",
    description: null,
    attributes: {},
    speechSamples: [],
    status: "draft",
    firstEpisode: null,
    lastEpisode: null,
    createdAt: "2026-01-01",
    updatedAt: "2026-03-01",
  },
];

const MOCK_RELATIONS: CharacterRelation[] = [];

function renderPage(overrides: Partial<React.ComponentProps<typeof CodexPageContent>> = {}) {
  return render(
    <ToastProvider>
      <CodexPageContent
        workId="work-1"
        initialEntries={MOCK_ENTRIES}
        initialRelations={MOCK_RELATIONS}
        {...overrides}
      />
    </ToastProvider>,
  );
}

describe("CodexPageContent", () => {
  it("renders header with entry count", () => {
    renderPage();
    expect(screen.getByText("코덱스")).toBeInTheDocument();
    expect(screen.getByText("설정 3개")).toBeInTheDocument();
  });

  it("renders character section with character entries", () => {
    renderPage();
    expect(screen.getByText("강하늘")).toBeInTheDocument();
    expect(screen.getByText("인물")).toBeInTheDocument();
  });

  it("renders world section with non-character entries", () => {
    renderPage();
    expect(screen.getByText("검의 학교")).toBeInTheDocument();
    expect(screen.getByText("성검")).toBeInTheDocument();
  });

  it("opens create modal when new-entry button is clicked", async () => {
    renderPage();
    await userEvent.click(screen.getByRole("button", { name: /새 설정/ }));
    expect(screen.getByText("새 설정 등록")).toBeInTheDocument();
  });

  it("filters entries by search", async () => {
    renderPage();
    const searchInput = screen.getByPlaceholderText(/설정 검색/);
    await userEvent.type(searchInput, "강하늘");
    expect(screen.getByText("강하늘")).toBeInTheDocument();
    expect(screen.queryByText("검의 학교")).not.toBeInTheDocument();
  });

  it("filters entries by status", async () => {
    renderPage();
    await userEvent.click(screen.getByRole("button", { name: "초안" }));
    // Draft item should be visible, confirmed ones hidden
    expect(screen.getByText("성검")).toBeInTheDocument();
    expect(screen.queryByText("강하늘")).not.toBeInTheDocument();
    expect(screen.queryByText("검의 학교")).not.toBeInTheDocument();
  });

  it("renders empty state with no entries", () => {
    renderPage({ initialEntries: [] });
    expect(screen.getByText("설정 0개")).toBeInTheDocument();
    expect(screen.getByText("등록된 인물이 없습니다")).toBeInTheDocument();
  });
});

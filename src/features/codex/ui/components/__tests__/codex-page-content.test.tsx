import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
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
    id: "char-2",
    workId: "work-1",
    category: "character",
    name: "이서연",
    description: "히로인",
    attributes: { grade: "A" },
    speechSamples: [],
    status: "draft",
    firstEpisode: 10,
    lastEpisode: 50,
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
    firstEpisode: 60,
    lastEpisode: 120,
    createdAt: "2026-01-01",
    updatedAt: "2026-03-01",
  },
];

const MOCK_RELATIONS: CharacterRelation[] = [];

function renderPage(
  overrides: Partial<React.ComponentProps<typeof CodexPageContent>> = {},
  searchParams: Record<string, string> = {},
) {
  return render(
    <NuqsTestingAdapter searchParams={searchParams}>
      <ToastProvider>
        <CodexPageContent
          workId="work-1"
          initialEntries={MOCK_ENTRIES}
          initialRelations={MOCK_RELATIONS}
          {...overrides}
        />
      </ToastProvider>
    </NuqsTestingAdapter>,
  );
}

describe("CodexPageContent", () => {
  // --- Basic rendering ---

  it("renders header with entry count", () => {
    renderPage();
    expect(screen.getByText("코덱스")).toBeInTheDocument();
    expect(screen.getByText("설정 4개")).toBeInTheDocument();
  });

  it("renders character section with character entries", () => {
    renderPage();
    expect(screen.getByText("강하늘")).toBeInTheDocument();
    expect(screen.getByText("이서연")).toBeInTheDocument();
  });

  it("renders world section with non-character entries", () => {
    renderPage();
    expect(screen.getByText("검의 학교")).toBeInTheDocument();
    expect(screen.getByText("성검")).toBeInTheDocument();
  });

  it("renders empty state with no entries", () => {
    renderPage({ initialEntries: [] });
    expect(screen.getByText("설정 0개")).toBeInTheDocument();
    expect(screen.getByText("등록된 인물이 없습니다")).toBeInTheDocument();
  });

  // --- Search filtering ---

  it("filters entries by name search in real-time", async () => {
    renderPage();
    const searchInput = screen.getByPlaceholderText(/설정 검색/);
    await userEvent.type(searchInput, "강하늘");
    // Matching entry present (may appear in list + dropdown)
    expect(screen.getAllByText("강하늘").length).toBeGreaterThanOrEqual(1);
    // Non-matching entries absent from both list and dropdown
    expect(screen.queryByText("이서연")).not.toBeInTheDocument();
    expect(screen.queryByText("검의 학교")).not.toBeInTheDocument();
    expect(screen.queryByText("성검")).not.toBeInTheDocument();
  });

  it("filters world entries by partial name match", async () => {
    renderPage();
    const searchInput = screen.getByPlaceholderText(/설정 검색/);
    await userEvent.type(searchInput, "검");
    // Matching entries present (may appear in list + dropdown)
    expect(screen.getAllByText("검의 학교").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("성검").length).toBeGreaterThanOrEqual(1);
  });

  it("restores all entries when search is cleared", async () => {
    renderPage();
    const searchInput = screen.getByPlaceholderText(/설정 검색/);
    await userEvent.type(searchInput, "강하늘");
    expect(screen.queryByText("이서연")).not.toBeInTheDocument();
    await userEvent.clear(searchInput);
    expect(screen.getByText("강하늘")).toBeInTheDocument();
    expect(screen.getByText("이서연")).toBeInTheDocument();
    expect(screen.getByText("검의 학교")).toBeInTheDocument();
  });

  // --- Ctrl+K keyboard shortcut ---

  it("focuses search input on Ctrl+K", async () => {
    renderPage();
    const searchInput = screen.getByPlaceholderText(/설정 검색/);
    expect(document.activeElement).not.toBe(searchInput);
    await userEvent.keyboard("{Control>}k{/Control}");
    expect(document.activeElement).toBe(searchInput);
  });

  // --- Status filter ---

  it("filters by draft status toggle", async () => {
    renderPage();
    await userEvent.click(screen.getByRole("button", { name: "초안" }));
    expect(screen.getByText("이서연")).toBeInTheDocument();
    expect(screen.getByText("성검")).toBeInTheDocument();
    expect(screen.queryByText("강하늘")).not.toBeInTheDocument();
    expect(screen.queryByText("검의 학교")).not.toBeInTheDocument();
  });

  it("filters by confirmed status toggle", async () => {
    renderPage();
    await userEvent.click(screen.getByRole("button", { name: "확정" }));
    expect(screen.getByText("강하늘")).toBeInTheDocument();
    expect(screen.getByText("검의 학교")).toBeInTheDocument();
    expect(screen.queryByText("이서연")).not.toBeInTheDocument();
    expect(screen.queryByText("성검")).not.toBeInTheDocument();
  });

  it("shows all entries when 전체 status is selected", async () => {
    renderPage();
    // Status filter "전체" is a plain button (not role="tab")
    // Tab bar also has "전체" but with role="tab", and world category filter has another
    // Find status filter buttons specifically — they are plain buttons, not tabs
    const allPlainButtons = screen.getAllByRole("button", { name: "전체" });
    const draftButton = screen.getByRole("button", { name: "초안" });
    // The status filter "전체" is the first plain (non-tab) button named "전체"
    const statusAllButton = allPlainButtons[0];

    await userEvent.click(draftButton);
    expect(screen.queryByText("강하늘")).not.toBeInTheDocument();
    await userEvent.click(statusAllButton);
    expect(screen.getByText("강하늘")).toBeInTheDocument();
    expect(screen.getByText("이서연")).toBeInTheDocument();
  });

  // --- Episode range ---

  it("activates coral border on episode range inputs", async () => {
    renderPage();
    const epFromInput = screen.getByPlaceholderText("시작");
    await userEvent.type(epFromInput, "10");
    // The parent container should have coral styling
    const rangeContainer = epFromInput.closest("div.flex.items-center");
    expect(rangeContainer).toHaveClass("border-coral");
  });

  // --- Combined: search + status ---

  it("combines search and status filter", async () => {
    renderPage();
    await userEvent.click(screen.getByRole("button", { name: "초안" }));
    const searchInput = screen.getByPlaceholderText(/설정 검색/);
    await userEvent.type(searchInput, "성검");
    // Matching entry present (may appear in list + dropdown)
    expect(screen.getAllByText("성검").length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText("검의 학교")).not.toBeInTheDocument(); // confirmed
    expect(screen.queryByText("강하늘")).not.toBeInTheDocument(); // confirmed
    expect(screen.queryByText("이서연")).not.toBeInTheDocument(); // no match
  });

  // --- Create modal ---

  it("opens create modal when new-entry button is clicked", async () => {
    renderPage();
    await userEvent.click(screen.getByRole("button", { name: /새 설정/ }));
    expect(screen.getByText("새 설정 등록")).toBeInTheDocument();
  });
});

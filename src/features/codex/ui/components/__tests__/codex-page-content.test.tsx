import { fireEvent, render, screen, within, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import type { ActionResult } from "@/core/types/api-error";
import type { CodexEntry, CodexSearchResult } from "@/core/types/codex";
import { ToastProvider } from "@/core/ui/toast";
import { CodexPageContent } from "@/features/codex/ui/components/codex-page-content";
import { searchCodexEntriesAction, semanticSearchCodexAction } from "@/features/codex/actions";

// Mock next/dynamic so lazy-loaded components render in jsdom
vi.mock("next/dynamic", async () => {
  const React = await import("react");
  return {
    __esModule: true,
    default: (loader: () => Promise<{ default: React.ComponentType }>) => {
      const LazyComponent = React.lazy(loader);
      return function DynamicMock(props: Record<string, unknown>) {
        return React.createElement(
          React.Suspense,
          { fallback: null },
          React.createElement(LazyComponent, props),
        );
      };
    },
  };
});

const mockPush = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: mockPush,
    replace: vi.fn(),
    prefetch: vi.fn(),
    back: vi.fn(),
    forward: vi.fn(),
    refresh: vi.fn(),
  }),
  usePathname: () => "/codex/work-1",
  useSearchParams: () => new URLSearchParams(),
}));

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

vi.mock("@/features/codex/actions", () => ({
  createCodexEntryAction: vi.fn(),
  updateCodexEntryAction: vi.fn(),
  deleteCodexEntryAction: vi.fn(),
  semanticSearchCodexAction: vi.fn().mockResolvedValue({
    success: true,
    data: { entries: [] },
  }),
  searchCodexEntriesAction: vi.fn().mockResolvedValue({
    success: true,
    data: { entries: [] },
  }),
}));

vi.mock("@/features/codex/ui/components/codex-table-view", () => ({
  CodexTableView: () => <div data-testid="codex-table-view">Table View</div>,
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
          {...overrides}
        />
      </ToastProvider>
    </NuqsTestingAdapter>,
  );
}

describe("CodexPageContent", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(semanticSearchCodexAction).mockResolvedValue({
      success: true,
      data: { entries: [] },
    });
  });

  // --- Basic rendering ---

  it("renders header with search and create button", () => {
    renderPage();
    expect(screen.getByPlaceholderText(/설정 검색/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /새 설정/ })).toBeInTheDocument();
  });

  it("renders character section with character entries", async () => {
    renderPage();
    await waitFor(() => {
      expect(screen.getByText("강하늘")).toBeInTheDocument();
    });
    expect(screen.getByText("이서연")).toBeInTheDocument();
  });

  it("renders world section with non-character entries", async () => {
    renderPage();
    await waitFor(() => {
      expect(screen.getByText("검의 학교")).toBeInTheDocument();
    });
    expect(screen.getByText("성검")).toBeInTheDocument();
  });

  it("renders empty state with no entries", async () => {
    renderPage({ initialEntries: [] });
    await waitFor(() => {
      expect(screen.getByText("등록된 등장인물이 없습니다")).toBeInTheDocument();
    });
  });

  // --- Search filtering ---

  it("keeps the main list static while typing (applies search on Enter)", async () => {
    renderPage();
    await waitFor(() => {
      expect(screen.getByText("강하늘")).toBeInTheDocument();
    });
    const searchInput = screen.getByPlaceholderText(/설정 검색/);
    await userEvent.click(searchInput);
    await userEvent.type(searchInput, "강하늘");

    expect(screen.getAllByText("강하늘").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("이서연")).toBeInTheDocument();
    expect(screen.getByText("검의 학교")).toBeInTheDocument();
    expect(screen.getByText("성검")).toBeInTheDocument();
  });

  it("shows dropdown suggestions while typing without filtering the main list", async () => {
    renderPage();
    const searchInput = screen.getByPlaceholderText(/설정 검색/);
    await userEvent.click(searchInput);
    await userEvent.type(searchInput, "검");

    const listbox = screen.getByRole("listbox", { name: "검색 결과 바로가기" });
    expect(within(listbox).getByText("검의 학교")).toBeInTheDocument();
    expect(within(listbox).getByText("성검")).toBeInTheDocument();

    expect(screen.getAllByText("강하늘").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("이서연")).toBeInTheDocument();
  });

  it("runs server search on Enter by default (without navigating dropdown selection)", async () => {
    renderPage();
    vi.mocked(semanticSearchCodexAction).mockResolvedValueOnce({
      success: true,
      data: {
        entries: [
          {
            ...MOCK_ENTRIES[0],
            relevanceScore: 1,
            matchSource: "semantic",
          },
        ],
      },
    });

    const searchInput = screen.getByPlaceholderText(/설정 검색/);
    await userEvent.click(searchInput);
    await userEvent.type(searchInput, "강하늘{enter}");

    await waitFor(() => {
      expect(vi.mocked(semanticSearchCodexAction)).toHaveBeenCalled();
    });
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("shows a loading shim while the server search is pending", async () => {
    type SemanticSearchResponse = ActionResult<{ entries: CodexSearchResult[] }>;
    let resolveSearch = (
      _value: SemanticSearchResponse | PromiseLike<SemanticSearchResponse>,
    ): void => {
      void _value;
      throw new Error("Expected semantic search resolver to be set.");
    };
    vi.mocked(semanticSearchCodexAction).mockImplementationOnce(
      () =>
        new Promise<SemanticSearchResponse>((resolve) => {
          resolveSearch = resolve;
        }),
    );

    renderPage();
    const searchInput = screen.getByPlaceholderText(/설정 검색/);
    await userEvent.click(searchInput);
    await userEvent.type(searchInput, "강하늘{enter}");

    expect(screen.getByText("검색 결과를 불러오는 중…")).toBeInTheDocument();

    resolveSearch({
      success: true,
      data: { entries: [] },
    });

    await waitFor(() => {
      expect(screen.queryByText("검색 결과를 불러오는 중…")).not.toBeInTheDocument();
    });
  });

  it("ignores repeated Enter submits while the server search is pending", async () => {
    type SemanticSearchResponse = ActionResult<{ entries: CodexSearchResult[] }>;
    let resolveSearch = (
      _value: SemanticSearchResponse | PromiseLike<SemanticSearchResponse>,
    ): void => {
      void _value;
      throw new Error("Expected semantic search resolver to be set.");
    };
    vi.mocked(semanticSearchCodexAction).mockImplementationOnce(
      () =>
        new Promise<SemanticSearchResponse>((resolve) => {
          resolveSearch = resolve;
        }),
    );

    renderPage();
    const searchInput = screen.getByPlaceholderText(/설정 검색/);
    await userEvent.click(searchInput);
    await userEvent.type(searchInput, "강하늘{enter}");

    await waitFor(() => {
      expect(vi.mocked(semanticSearchCodexAction)).toHaveBeenCalledTimes(1);
    });
    expect(screen.getByText("검색 결과를 불러오는 중…")).toBeInTheDocument();

    fireEvent.keyDown(searchInput, { key: "Enter" });

    await waitFor(() => {
      expect(vi.mocked(semanticSearchCodexAction)).toHaveBeenCalledTimes(1);
    });
    expect(mockPush).not.toHaveBeenCalled();

    resolveSearch({
      success: true,
      data: { entries: [] },
    });

    await waitFor(() => {
      expect(screen.queryByText("검색 결과를 불러오는 중…")).not.toBeInTheDocument();
    });
  });

  it("clears previous server results when the submitted search fails", async () => {
    vi.mocked(semanticSearchCodexAction).mockResolvedValueOnce({
      success: true,
      data: {
        entries: [
          {
            ...MOCK_ENTRIES[3],
            relevanceScore: 1,
            matchSource: "semantic",
          },
        ],
      },
    });

    renderPage();
    const searchInput = screen.getByPlaceholderText(/설정 검색/);
    await userEvent.click(searchInput);
    await userEvent.type(searchInput, "성검{enter}");

    await waitFor(() => {
      expect(screen.getAllByText("성검").length).toBeGreaterThanOrEqual(1);
    });

    vi.mocked(semanticSearchCodexAction).mockImplementationOnce(() => {
      throw new Error("network");
    });
    vi.mocked(searchCodexEntriesAction).mockImplementationOnce(() => {
      throw new Error("network");
    });

    await userEvent.clear(searchInput);
    await userEvent.type(searchInput, "zzz{enter}");

    await waitFor(() => {
      expect(screen.queryByText("성검")).not.toBeInTheDocument();
    });
  });

  it("navigates to the selected dropdown item when using arrow keys + Enter", async () => {
    renderPage();
    const searchInput = screen.getByPlaceholderText(/설정 검색/);
    await userEvent.click(searchInput);
    await userEvent.type(searchInput, "강");

    fireEvent.keyDown(searchInput, { key: "ArrowDown" });
    fireEvent.keyDown(searchInput, { key: "Enter" });

    expect(mockPush).toHaveBeenCalledWith("/codex/work-1/char-1");
    expect(vi.mocked(semanticSearchCodexAction)).not.toHaveBeenCalled();
  });

  it("submits search on Enter after closing the dropdown (even when the query is unchanged)", async () => {
    renderPage();
    const searchInput = screen.getByPlaceholderText(/설정 검색/);
    await userEvent.click(searchInput);
    await userEvent.type(searchInput, "강하");

    fireEvent.keyDown(searchInput, { key: "ArrowDown" });
    fireEvent.keyDown(searchInput, { key: "Escape" });

    await userEvent.click(searchInput);
    fireEvent.keyDown(searchInput, { key: "Enter" });

    await waitFor(() => {
      expect(vi.mocked(semanticSearchCodexAction)).toHaveBeenCalled();
    });
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("keeps Enter as submit after clicking the search icon", async () => {
    renderPage();
    const searchInput = screen.getByPlaceholderText(/설정 검색/);
    await userEvent.click(searchInput);
    await userEvent.type(searchInput, "강");

    fireEvent.keyDown(searchInput, { key: "ArrowDown" });
    await userEvent.click(screen.getByRole("button", { name: "검색 실행" }));
    fireEvent.keyDown(searchInput, { key: "Enter" });

    expect(mockPush).not.toHaveBeenCalled();
  });

  it("shows related entries in the dropdown when searching by linked entry name", async () => {
    const entries: CodexEntry[] = [
      {
        id: "hong",
        workId: "work-1",
        category: "character",
        name: "홍길동",
        description: null,
        attributes: {},
        speechSamples: [],
        status: "confirmed",
        firstEpisode: null,
        lastEpisode: null,
        createdAt: "2026-01-01",
        updatedAt: "2026-03-01",
      },
      {
        id: "band",
        workId: "work-1",
        category: "faction",
        name: "활빈당",
        description: null,
        attributes: {},
        speechSamples: [],
        status: "confirmed",
        firstEpisode: null,
        lastEpisode: null,
        createdAt: "2026-01-01",
        updatedAt: "2026-03-01",
      },
    ];

    renderPage({
      initialEntries: entries,
      initialEntryLinks: [
        {
          id: "link-1",
          workId: "work-1",
          presetKey: "belongs_to",
          fromEntryId: "hong",
          toEntryId: "band",
          properties: { role: "두목" },
          description: null,
          startEpisode: null,
          endEpisode: null,
          source: "author",
          suggestionId: null,
          createdAt: "2026-01-01",
          updatedAt: "2026-03-01",
        },
      ],
    });

    const searchInput = screen.getByPlaceholderText(/설정 검색/);
    await userEvent.click(searchInput);
    await userEvent.type(searchInput, "홍길동");
    const listbox = screen.getByRole("listbox", { name: "검색 결과 바로가기" });
    expect(within(listbox).getByText("활빈당")).toBeInTheDocument();
    expect(within(listbox).getByText(/두목/)).toBeInTheDocument();
  });

  it("keeps showing relation subtitle even after server search results are applied", async () => {
    const entries: CodexEntry[] = [
      {
        id: "hong",
        workId: "work-1",
        category: "character",
        name: "홍길동",
        description: null,
        attributes: {},
        speechSamples: [],
        status: "confirmed",
        firstEpisode: null,
        lastEpisode: null,
        createdAt: "2026-01-01",
        updatedAt: "2026-03-01",
      },
      {
        id: "band",
        workId: "work-1",
        category: "faction",
        name: "활빈당",
        description: null,
        attributes: {},
        speechSamples: [],
        status: "confirmed",
        firstEpisode: null,
        lastEpisode: null,
        createdAt: "2026-01-01",
        updatedAt: "2026-03-01",
      },
    ];

    vi.mocked(semanticSearchCodexAction).mockResolvedValueOnce({
      success: true,
      data: {
        entries: [
          {
            ...entries[0],
            relevanceScore: 1,
            matchSource: "semantic",
          },
        ],
      },
    });

    render(
      <NuqsTestingAdapter hasMemory>
        <ToastProvider>
          <CodexPageContent
            workId="work-1"
            initialEntries={entries}
            initialEntryLinks={[
              {
                id: "link-1",
                workId: "work-1",
                presetKey: "belongs_to",
                fromEntryId: "hong",
                toEntryId: "band",
                properties: { role: "두목" },
                description: null,
                startEpisode: null,
                endEpisode: null,
                source: "author",
                suggestionId: null,
                createdAt: "2026-01-01",
                updatedAt: "2026-03-01",
              },
            ]}
          />
        </ToastProvider>
      </NuqsTestingAdapter>,
    );

    const searchInput = screen.getByPlaceholderText(/설정 검색/);
    await userEvent.click(searchInput);
    fireEvent.change(searchInput, { target: { value: "홍길동" } });

    const listbox = screen.getByRole("listbox", { name: "검색 결과 바로가기" });
    expect(within(listbox).getByText("활빈당")).toBeInTheDocument();
    expect(within(listbox).getByText("홍길동 · 직책: 두목")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "검색 실행" }));
    await waitFor(() => {
      expect(vi.mocked(semanticSearchCodexAction)).toHaveBeenCalled();
    });

    const listboxAfter = screen.getByRole("listbox", { name: "검색 결과 바로가기" });
    expect(within(listboxAfter).getByText("활빈당")).toBeInTheDocument();
    expect(within(listboxAfter).getByText("홍길동 · 직책: 두목")).toBeInTheDocument();
  });

  it("shows related entries in the dropdown when searching by relation property values", async () => {
    const entries: CodexEntry[] = [
      {
        id: "hong",
        workId: "work-1",
        category: "character",
        name: "홍길동",
        description: null,
        attributes: {},
        speechSamples: [],
        status: "confirmed",
        firstEpisode: null,
        lastEpisode: null,
        createdAt: "2026-01-01",
        updatedAt: "2026-03-01",
      },
      {
        id: "band",
        workId: "work-1",
        category: "faction",
        name: "활빈당",
        description: null,
        attributes: {},
        speechSamples: [],
        status: "confirmed",
        firstEpisode: null,
        lastEpisode: null,
        createdAt: "2026-01-01",
        updatedAt: "2026-03-01",
      },
    ];

    renderPage({
      initialEntries: entries,
      initialEntryLinks: [
        {
          id: "link-1",
          workId: "work-1",
          presetKey: "belongs_to",
          fromEntryId: "hong",
          toEntryId: "band",
          properties: { role: "두목" },
          description: null,
          startEpisode: null,
          endEpisode: null,
          source: "author",
          suggestionId: null,
          createdAt: "2026-01-01",
          updatedAt: "2026-03-01",
        },
      ],
    });

    const searchInput = screen.getByPlaceholderText(/설정 검색/);
    await userEvent.click(searchInput);
    await userEvent.type(searchInput, "활빈당 두목");
    const listbox = screen.getByRole("listbox", { name: "검색 결과 바로가기" });
    expect(within(listbox).getByText("홍길동")).toBeInTheDocument();
  });

  it("restores all entries when the submitted search is cleared", async () => {
    renderPage();
    vi.mocked(semanticSearchCodexAction).mockResolvedValueOnce({
      success: true,
      data: {
        entries: [
          {
            ...MOCK_ENTRIES[0],
            relevanceScore: 1,
            matchSource: "semantic",
          },
        ],
      },
    });

    const searchInput = screen.getByPlaceholderText(/설정 검색/);
    await userEvent.click(searchInput);
    await userEvent.type(searchInput, "강하늘{enter}");
    await waitFor(() => {
      expect(vi.mocked(semanticSearchCodexAction)).toHaveBeenCalled();
    });

    await waitFor(() => {
      expect(screen.queryByText("이서연")).not.toBeInTheDocument();
    });

    await userEvent.clear(searchInput);
    await userEvent.type(searchInput, "{enter}");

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
    await userEvent.click(screen.getByRole("button", { name: "초안" }));
    expect(screen.queryByText("강하늘")).not.toBeInTheDocument();
    // Click 전체 to show all
    await userEvent.click(screen.getByRole("button", { name: "전체" }));
    expect(screen.getByText("강하늘")).toBeInTheDocument();
    expect(screen.getByText("이서연")).toBeInTheDocument();
  });

  // --- Episode range ---

  it("activates coral style on episode range trigger when range is set", async () => {
    renderPage();
    // Open popover first
    const epTrigger = screen.getByRole("button", { name: /회차/ });
    await userEvent.click(epTrigger);
    const epFromInput = screen.getByPlaceholderText("시작");
    await userEvent.type(epFromInput, "10");
    // Trigger button should now reflect active state
    expect(epTrigger).toHaveClass("border-coral");
  });

  // --- Combined: search + status ---

  it("combines submitted search and status filter", async () => {
    renderPage();
    await userEvent.click(screen.getByRole("button", { name: "초안" }));
    vi.mocked(semanticSearchCodexAction).mockResolvedValueOnce({
      success: true,
      data: {
        entries: [
          {
            ...MOCK_ENTRIES[3],
            relevanceScore: 1,
            matchSource: "semantic",
          },
        ],
      },
    });
    const searchInput = screen.getByPlaceholderText(/설정 검색/);
    await userEvent.click(searchInput);
    await userEvent.type(searchInput, "성검{enter}");

    await waitFor(() => {
      expect(vi.mocked(semanticSearchCodexAction)).toHaveBeenCalledWith({
        workId: "work-1",
        query: "성검",
        status: "draft",
      });
    });

    expect(screen.getAllByText("성검").length).toBeGreaterThanOrEqual(1);
    await waitFor(() => {
      expect(screen.queryByText("검의 학교")).not.toBeInTheDocument();
      expect(screen.queryByText("강하늘")).not.toBeInTheDocument();
    });
  });

  // --- Navigation ---

  it("navigates to new entry page when create button is clicked", async () => {
    renderPage();
    await userEvent.click(screen.getByRole("button", { name: /새 설정/ }));
    expect(mockPush).toHaveBeenCalledWith("/codex/work-1/new");
  });

  it("renders character cards as links to entry pages", () => {
    renderPage();
    const characterLink = screen.getByText("강하늘").closest("a");
    expect(characterLink).toHaveAttribute("href", "/codex/work-1/char-1");
  });

  // --- Table view ---

  it("renders table view when view mode is table", async () => {
    renderPage({}, { view: "table" });
    await waitFor(() => {
      expect(screen.getByTestId("codex-table-view")).toBeInTheDocument();
    });
  });
});

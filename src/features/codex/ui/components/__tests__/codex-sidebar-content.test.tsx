import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { CodexEntry, CodexEntryLink } from "@/core/types/codex";
import { ToastProvider } from "@/core/ui/toast";
import { CodexSidebarContent } from "../codex-sidebar-content";
import {
  listCodexEntriesAction,
  listEntryLinksAction,
} from "@/features/codex/actions";

vi.mock("@/features/codex/actions", () => ({
  listCodexEntriesAction: vi.fn(),
  listEntryLinksAction: vi.fn(),
}));

const MOCK_ENTRIES: CodexEntry[] = [
  {
    id: "char-1",
    workId: "work-1",
    category: "character",
    name: "홍길동",
    description: "의적의 수장",
    attributes: { grade: "S", appearance: ["검은 머리", "붉은 눈"], personality: ["용감함"] },
    speechSamples: [],
    status: "confirmed",
    firstEpisode: 1,
    lastEpisode: 50,
    createdAt: "2026-01-01",
    updatedAt: "2026-03-01",
  },
  {
    id: "char-2",
    workId: "work-1",
    category: "character",
    name: "이몽룡",
    description: "암행어사",
    attributes: { grade: "A" },
    speechSamples: [],
    status: "confirmed",
    firstEpisode: 5,
    lastEpisode: 50,
    createdAt: "2026-01-01",
    updatedAt: "2026-02-01",
  },
  {
    id: "org-1",
    workId: "work-1",
    category: "organization",
    name: "활빈당",
    description: "의적단",
    attributes: {},
    speechSamples: [],
    status: "confirmed",
    firstEpisode: 1,
    lastEpisode: 30,
    createdAt: "2026-01-01",
    updatedAt: "2026-02-01",
  },
  {
    id: "item-1",
    workId: "work-1",
    category: "item",
    name: "파멸의 검",
    description: null,
    attributes: { ability: "파괴" },
    speechSamples: [],
    status: "draft",
    firstEpisode: null,
    lastEpisode: null,
    createdAt: "2026-01-01",
    updatedAt: "2026-02-01",
  },
];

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
  {
    id: "link-2",
    workId: "work-1",
    presetKey: "belongs_to",
    fromEntryId: "char-2",
    toEntryId: "org-1",
    properties: { role: "조직원" },
    description: null,
    startEpisode: null,
    endEpisode: null,
    source: "author",
    suggestionId: null,
    createdAt: "2026-01-01",
    updatedAt: "2026-01-01",
  },
];

function renderWithProviders() {
  return render(
    <ToastProvider>
      <CodexSidebarContent workId="work-1" />
    </ToastProvider>,
  );
}

describe("CodexSidebarContent", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(listCodexEntriesAction).mockResolvedValue({
      success: true,
      data: { entries: MOCK_ENTRIES },
    });
    vi.mocked(listEntryLinksAction).mockResolvedValue({
      success: true,
      data: { links: MOCK_LINKS },
    });
  });

  it("fetches and displays initial entries on mount", async () => {
    renderWithProviders();

    await waitFor(() => {
      expect(screen.getByText("홍길동")).toBeInTheDocument();
    });
    expect(screen.getByText("이몽룡")).toBeInTheDocument();
    expect(screen.getByText("파멸의 검")).toBeInTheDocument();
  });

  it("shows empty state when no entries", async () => {
    vi.mocked(listCodexEntriesAction).mockResolvedValue({
      success: true,
      data: { entries: [] },
    });
    renderWithProviders();

    await waitFor(() => {
      expect(screen.getByText("등록된 설정이 없습니다")).toBeInTheDocument();
    });
  });

  it("filters entries instantly by name", async () => {
    renderWithProviders();

    await waitFor(() => {
      expect(screen.getByText("홍길동")).toBeInTheDocument();
    });

    const input = screen.getByPlaceholderText("설정 검색...");
    await userEvent.type(input, "파멸");

    expect(screen.getByText("파멸의 검")).toBeInTheDocument();
    expect(screen.queryByText("이몽룡")).not.toBeInTheDocument();
  });

  it("searches by attribute values", async () => {
    renderWithProviders();

    await waitFor(() => {
      expect(screen.getByText("홍길동")).toBeInTheDocument();
    });

    const input = screen.getByPlaceholderText("설정 검색...");
    await userEvent.type(input, "용감함");

    expect(screen.getByText("홍길동")).toBeInTheDocument();
    expect(screen.queryByText("이몽룡")).not.toBeInTheDocument();
  });

  it("expands search results with linked entries", async () => {
    renderWithProviders();

    await waitFor(() => {
      expect(screen.getByText("홍길동")).toBeInTheDocument();
    });

    const input = screen.getByPlaceholderText("설정 검색...");
    await userEvent.type(input, "활빈당");

    // Direct match + link expansion
    expect(screen.getByText("활빈당")).toBeInTheDocument();
    expect(screen.getByText("홍길동")).toBeInTheDocument();
    expect(screen.getByText("이몽룡")).toBeInTheDocument();
    // Unrelated entry excluded
    expect(screen.queryByText("파멸의 검")).not.toBeInTheDocument();
  });

  it("shows relation context on expanded entries", async () => {
    renderWithProviders();

    await waitFor(() => {
      expect(screen.getByText("홍길동")).toBeInTheDocument();
    });

    const input = screen.getByPlaceholderText("설정 검색...");
    await userEvent.type(input, "활빈당");

    // Expanded entries should show why they appeared
    // 홍길동 → 활빈당 link has property { role: "두목" }
    // subtitle format: "활빈당 · 직책: 두목" (following codex-header pattern)
    expect(screen.getByText(/활빈당 · 직책: 두목/)).toBeInTheDocument();
    expect(screen.getByText(/활빈당 · 직책: 조직원/)).toBeInTheDocument();
  });

  it("finds entries via relation property search (e.g. searching '두목')", async () => {
    renderWithProviders();

    await waitFor(() => {
      expect(screen.getByText("홍길동")).toBeInTheDocument();
    });

    const input = screen.getByPlaceholderText("설정 검색...");
    await userEvent.type(input, "두목");

    // "두목" matches char-1 via link property { role: "두목" }
    expect(screen.getByText("홍길동")).toBeInTheDocument();
    // Shows relation context
    expect(screen.getByText(/활빈당 · 직책: 두목/)).toBeInTheDocument();
    // Other entries without "두목" relation should not appear
    expect(screen.queryByText("파멸의 검")).not.toBeInTheDocument();
  });

  it("shows membership summary on character cards without search", async () => {
    renderWithProviders();

    await waitFor(() => {
      expect(screen.getByText("홍길동")).toBeInTheDocument();
    });

    expect(screen.getByText("활빈당 (두목)")).toBeInTheDocument();
    expect(screen.getByText("활빈당 (조직원)")).toBeInTheDocument();
  });

  it("opens slide panel with relations from cache", async () => {
    renderWithProviders();

    await waitFor(() => {
      expect(screen.getByText("홍길동")).toBeInTheDocument();
    });

    const initialCallCount = vi.mocked(listEntryLinksAction).mock.calls.length;

    await userEvent.click(screen.getByText("홍길동"));

    expect(vi.mocked(listEntryLinksAction).mock.calls.length).toBe(initialCallCount);
    expect(screen.getByText("소속")).toBeInTheDocument();
  });

  it("shows empty search result message", async () => {
    renderWithProviders();

    await waitFor(() => {
      expect(screen.getByText("홍길동")).toBeInTheDocument();
    });

    const input = screen.getByPlaceholderText("설정 검색...");
    await userEvent.type(input, "없는항목");

    expect(screen.getByText("검색 결과가 없습니다")).toBeInTheDocument();
  });

  it("closes panel and preserves search query", async () => {
    renderWithProviders();

    await waitFor(() => {
      expect(screen.getByText("홍길동")).toBeInTheDocument();
    });

    const input = screen.getByPlaceholderText("설정 검색...");
    await userEvent.type(input, "홍");

    await userEvent.click(screen.getByText("홍길동"));
    await userEvent.click(screen.getByLabelText("패널 닫기"));

    expect(input).toHaveValue("홍");
  });
});

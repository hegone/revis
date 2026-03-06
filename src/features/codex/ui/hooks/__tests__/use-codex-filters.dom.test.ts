import { renderHook, act, waitFor } from "@testing-library/react";
import { withNuqsTestingAdapter } from "nuqs/adapters/testing";
import type { CodexEntry, CodexEntryLink, CodexSearchResult } from "@/core/types/codex";
import { useCodexFilters } from "@/features/codex/ui/hooks/use-codex-filters";
import { searchCodexEntriesAction, semanticSearchCodexAction } from "@/features/codex/actions";

vi.mock("@/features/codex/actions", () => ({
  searchCodexEntriesAction: vi.fn(),
  semanticSearchCodexAction: vi.fn(),
}));

function makeEntry(overrides: Partial<CodexEntry>): CodexEntry {
  return {
    id: crypto.randomUUID(),
    workId: "work-1",
    category: "character",
    name: "테스트",
    description: null,
    attributes: {},
    speechSamples: [],
    status: "confirmed",
    firstEpisode: null,
    lastEpisode: null,
    createdAt: "2026-01-01",
    updatedAt: "2026-03-01",
    ...overrides,
  };
}

function makeLink(overrides: Partial<CodexEntryLink>): CodexEntryLink {
  return {
    id: crypto.randomUUID(),
    workId: "work-1",
    presetKey: "related",
    fromEntryId: "from",
    toEntryId: "to",
    properties: {},
    description: null,
    startEpisode: null,
    endEpisode: null,
    source: "author",
    suggestionId: null,
    createdAt: "2026-01-01",
    updatedAt: "2026-03-01",
    ...overrides,
  };
}

describe("useCodexFilters", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const entries: CodexEntry[] = [
    makeEntry({ id: "char-1", name: "강하늘", category: "character", status: "confirmed", firstEpisode: 1, lastEpisode: 50 }),
    makeEntry({ id: "char-2", name: "이서연", category: "character", status: "draft", firstEpisode: 10, lastEpisode: 80 }),
    makeEntry({ id: "place-1", name: "검의 학교", category: "place", status: "confirmed", firstEpisode: 5, lastEpisode: 60 }),
    makeEntry({ id: "item-1", name: "성검", category: "item", status: "draft", firstEpisode: 30, lastEpisode: 100 }),
    makeEntry({ id: "skill-1", name: "검기", category: "skill", status: "confirmed", firstEpisode: 20, lastEpisode: 40, attributes: { effect: "강력한 참격" } }),
  ];

  it("returns all characters and world entries by default", () => {
    const { result } = renderHook(() => useCodexFilters(entries, "work-1"), {
      wrapper: withNuqsTestingAdapter(),
    });
    expect(result.current.filteredCharacters).toHaveLength(2);
    expect(result.current.filteredWorldEntries).toHaveLength(3);
  });

  // --- Search ---

  it("filters characters by name search instantly", () => {
    const { result } = renderHook(() => useCodexFilters(entries, "work-1"), {
      wrapper: withNuqsTestingAdapter(),
    });
    act(() => result.current.setSearch("강하늘"));
    expect(result.current.filteredCharacters).toHaveLength(1);
    expect(result.current.filteredCharacters[0].name).toBe("강하늘");
    expect(result.current.filteredWorldEntries).toHaveLength(0);
  });

  it("filters world entries by name search", () => {
    const { result } = renderHook(() => useCodexFilters(entries, "work-1"), {
      wrapper: withNuqsTestingAdapter(),
    });
    act(() => result.current.setSearch("검의"));
    expect(result.current.filteredWorldEntries).toHaveLength(1);
    expect(result.current.filteredWorldEntries[0].name).toBe("검의 학교");
  });

  it("searches across attribute values", () => {
    const { result } = renderHook(() => useCodexFilters(entries, "work-1"), {
      wrapper: withNuqsTestingAdapter(),
    });
    act(() => result.current.setSearch("참격"));
    expect(result.current.filteredWorldEntries).toHaveLength(1);
    expect(result.current.filteredWorldEntries[0].name).toBe("검기");
  });

  it("returns empty when search matches nothing", () => {
    const { result } = renderHook(() => useCodexFilters(entries, "work-1"), {
      wrapper: withNuqsTestingAdapter(),
    });
    act(() => result.current.setSearch("존재하지않는설정"));
    expect(result.current.filteredCharacters).toHaveLength(0);
    expect(result.current.filteredWorldEntries).toHaveLength(0);
  });

  it("resets results when search is cleared", () => {
    const { result } = renderHook(() => useCodexFilters(entries, "work-1"), {
      wrapper: withNuqsTestingAdapter(),
    });
    act(() => result.current.setSearch("강하늘"));
    expect(result.current.filteredCharacters).toHaveLength(1);
    act(() => result.current.setSearch(""));
    expect(result.current.filteredCharacters).toHaveLength(2);
    expect(result.current.filteredWorldEntries).toHaveLength(3);
  });

  // --- Status filter ---

  it("filters by confirmed status", () => {
    const { result } = renderHook(() => useCodexFilters(entries, "work-1"), {
      wrapper: withNuqsTestingAdapter(),
    });
    act(() => result.current.setStatusFilter("confirmed"));
    expect(result.current.filteredCharacters).toHaveLength(1);
    expect(result.current.filteredCharacters[0].name).toBe("강하늘");
    expect(result.current.filteredWorldEntries).toHaveLength(2);
  });

  it("filters by draft status", () => {
    const { result } = renderHook(() => useCodexFilters(entries, "work-1"), {
      wrapper: withNuqsTestingAdapter(),
    });
    act(() => result.current.setStatusFilter("draft"));
    expect(result.current.filteredCharacters).toHaveLength(1);
    expect(result.current.filteredCharacters[0].name).toBe("이서연");
    expect(result.current.filteredWorldEntries).toHaveLength(1);
    expect(result.current.filteredWorldEntries[0].name).toBe("성검");
  });

  it("shows all when status filter is reset to all", () => {
    const { result } = renderHook(() => useCodexFilters(entries, "work-1"), {
      wrapper: withNuqsTestingAdapter(),
    });
    act(() => result.current.setStatusFilter("draft"));
    expect(result.current.filteredCharacters).toHaveLength(1);
    act(() => result.current.setStatusFilter("all"));
    expect(result.current.filteredCharacters).toHaveLength(2);
  });

  // --- Episode range ---

  it("parses episode range from string inputs", () => {
    const { result } = renderHook(() => useCodexFilters(entries, "work-1"), {
      wrapper: withNuqsTestingAdapter(),
    });
    act(() => {
      result.current.setEpFrom("10");
      result.current.setEpTo("50");
    });
    expect(result.current.epRange).toEqual({ from: 10, to: 50 });
  });

  it("episode range defaults to null for empty strings", () => {
    const { result } = renderHook(() => useCodexFilters(entries, "work-1"), {
      wrapper: withNuqsTestingAdapter(),
    });
    expect(result.current.epRange).toEqual({ from: null, to: null });
  });

  it("partial range (only from) is parsed correctly", () => {
    const { result } = renderHook(() => useCodexFilters(entries, "work-1"), {
      wrapper: withNuqsTestingAdapter(),
    });
    act(() => result.current.setEpFrom("25"));
    expect(result.current.epRange).toEqual({ from: 25, to: null });
  });

  it("partial range (only to) is parsed correctly", () => {
    const { result } = renderHook(() => useCodexFilters(entries, "work-1"), {
      wrapper: withNuqsTestingAdapter(),
    });
    act(() => result.current.setEpTo("30"));
    expect(result.current.epRange).toEqual({ from: null, to: 30 });
  });

  // --- Combined filters: search + status ---

  it("combines search and status filter", () => {
    const { result } = renderHook(() => useCodexFilters(entries, "work-1"), {
      wrapper: withNuqsTestingAdapter(),
    });
    act(() => {
      result.current.setSearch("이서연");
      result.current.setStatusFilter("draft");
    });
    expect(result.current.filteredCharacters).toHaveLength(1);
    expect(result.current.filteredCharacters[0].name).toBe("이서연");
    expect(result.current.filteredWorldEntries).toHaveLength(0);
  });

  it("search + confirmed status excludes draft results", () => {
    const { result } = renderHook(() => useCodexFilters(entries, "work-1"), {
      wrapper: withNuqsTestingAdapter(),
    });
    act(() => {
      result.current.setSearch("검");
      result.current.setStatusFilter("confirmed");
    });
    // "검의 학교" (place, confirmed) and "검기" (skill, confirmed) match
    // "성검" (item, draft) is excluded by status
    expect(result.current.filteredWorldEntries.map((e) => e.name)).toEqual(
      expect.arrayContaining(["검의 학교", "검기"]),
    );
    expect(result.current.filteredWorldEntries.find((e) => e.name === "성검")).toBeUndefined();
  });

  // --- Combined filters: all three (search + status + episode range) ---

  it("combines search + status + episode range", () => {
    const { result } = renderHook(() => useCodexFilters(entries, "work-1"), {
      wrapper: withNuqsTestingAdapter(),
    });
    act(() => {
      result.current.setSearch("검");
      result.current.setStatusFilter("confirmed");
      result.current.setEpFrom("15");
      result.current.setEpTo("45");
    });
    // epRange 15-45:
    //   "검의 학교" (5-60, confirmed) → overlaps → included
    //   "검기" (20-40, confirmed) → overlaps → included
    //   "강하늘" (1-50, confirmed) → matches range but name doesn't match "검" for characters
    // Note: epRange filtering happens in the card/list components, not in the hook
    // The hook only provides epRange values, so characters/world entries are filtered by search+status
    expect(result.current.filteredWorldEntries).toHaveLength(2);
    expect(result.current.epRange).toEqual({ from: 15, to: 45 });
  });

  // --- Searching state ---

  it("does not trigger server search automatically while typing (explicit submit required)", async () => {
    const semanticMock = vi.mocked(semanticSearchCodexAction);

    semanticMock.mockResolvedValue({
      success: true,
      data: { entries: [] },
    } satisfies Awaited<ReturnType<typeof semanticSearchCodexAction>>);

    const { result } = renderHook(() => useCodexFilters(entries, "work-1"), {
      wrapper: withNuqsTestingAdapter(),
    });

    act(() => result.current.setSearch("강하"));

    expect(semanticMock).not.toHaveBeenCalled();
    expect(result.current.searching).toBe(false);
  });

  it("searching stays false while typing (server search runs on submit only)", () => {
    const { result } = renderHook(() => useCodexFilters(entries, "work-1"), {
      wrapper: withNuqsTestingAdapter(),
    });
    act(() => result.current.setSearch("강하"));
    expect(result.current.searching).toBe(false);
  });

  it("searching stays false for single char queries", () => {
    const { result } = renderHook(() => useCodexFilters(entries, "work-1"), {
      wrapper: withNuqsTestingAdapter(),
    });
    act(() => result.current.setSearch("강"));
    expect(result.current.searching).toBe(false);
  });

  it("runs server search on initial load when URL has q parameter", async () => {
    const semanticMock = vi.mocked(semanticSearchCodexAction);
    const semanticEntry: CodexSearchResult = {
      ...entries[0],
      relevanceScore: 1,
      matchSource: "semantic",
    };

    semanticMock.mockResolvedValue({
      success: true,
      data: { entries: [semanticEntry] },
    } satisfies Awaited<ReturnType<typeof semanticSearchCodexAction>>);

    const { result } = renderHook(() => useCodexFilters(entries, "work-1"), {
      wrapper: withNuqsTestingAdapter({ searchParams: { q: "홍길동" } }),
    });

    await waitFor(() => {
      expect(semanticMock).toHaveBeenCalledWith({
        workId: "work-1",
        query: "홍길동",
        limit: 50,
      });
    });
    expect(result.current.search).toBe("홍길동");
  });

  it("falls back to keyword search when semantic search returns zero results", async () => {
    const semanticMock = vi.mocked(semanticSearchCodexAction);
    const keywordMock = vi.mocked(searchCodexEntriesAction);

    semanticMock.mockResolvedValue({
      success: true,
      data: { entries: [] },
    } satisfies Awaited<ReturnType<typeof semanticSearchCodexAction>>);
    keywordMock.mockResolvedValue({
      success: true,
      data: { entries: [entries[0]] },
    } satisfies Awaited<ReturnType<typeof searchCodexEntriesAction>>);

    const { result } = renderHook(() => useCodexFilters(entries, "work-1"), {
      wrapper: withNuqsTestingAdapter(),
    });

    act(() => result.current.setSearch("강하"));
    await act(async () => {
      await result.current.submitSearch("강하");
    });

    expect(keywordMock).toHaveBeenCalled();
    expect(result.current.filteredCharacters.map((e) => e.id)).toEqual(["char-1"]);
  });

  it("passes the active status filter through server search calls", async () => {
    const semanticMock = vi.mocked(semanticSearchCodexAction);
    const keywordMock = vi.mocked(searchCodexEntriesAction);

    semanticMock.mockResolvedValue({
      success: true,
      data: { entries: [] },
    } satisfies Awaited<ReturnType<typeof semanticSearchCodexAction>>);
    keywordMock.mockResolvedValue({
      success: true,
      data: { entries: [entries[0]] },
    } satisfies Awaited<ReturnType<typeof searchCodexEntriesAction>>);

    const { result } = renderHook(() => useCodexFilters(entries, "work-1"), {
      wrapper: withNuqsTestingAdapter(),
    });

    act(() => {
      result.current.setStatusFilter("draft");
    });

    await act(async () => {
      await result.current.submitSearch("성검");
    });

    expect(semanticMock).toHaveBeenCalledWith({
      workId: "work-1",
      query: "성검",
      limit: 50,
      status: "draft",
    });
    expect(keywordMock).toHaveBeenCalledWith({
      workId: "work-1",
      query: "성검",
      status: "draft",
    });
  });

  it("keeps server results when status filter value is unchanged", async () => {
    const semanticMock = vi.mocked(semanticSearchCodexAction);
    const semanticEntry: CodexSearchResult = {
      ...entries[3],
      relevanceScore: 1,
      matchSource: "semantic",
    };

    semanticMock.mockResolvedValue({
      success: true,
      data: { entries: [semanticEntry] },
    } satisfies Awaited<ReturnType<typeof semanticSearchCodexAction>>);

    const { result } = renderHook(() => useCodexFilters(entries, "work-1"), {
      wrapper: withNuqsTestingAdapter(),
    });

    act(() => result.current.setSearch("무관"));
    await act(async () => {
      await result.current.submitSearch("무관");
    });

    expect(result.current.filteredCharacters).toHaveLength(0);
    expect(result.current.filteredWorldEntries.map((entry) => entry.id)).toEqual(["item-1"]);

    act(() => result.current.setStatusFilter("all"));

    expect(result.current.filteredCharacters).toHaveLength(0);
    expect(result.current.filteredWorldEntries.map((entry) => entry.id)).toEqual(["item-1"]);
  });

  it("re-fetches status-scoped server results when the status tab changes after a submitted search", async () => {
    const semanticMock = vi.mocked(semanticSearchCodexAction);
    type SemanticResponse = Awaited<ReturnType<typeof semanticSearchCodexAction>>;
    const confirmedEntries: CodexSearchResult[] = [
      { ...entries[0], relevanceScore: 1, matchSource: "semantic" },
    ];
    const draftEntries: CodexSearchResult[] = [
      { ...entries[1], relevanceScore: 1, matchSource: "semantic" },
    ];

    semanticMock
      .mockResolvedValueOnce({
        success: true,
        data: { entries: confirmedEntries },
      } satisfies SemanticResponse)
      .mockResolvedValueOnce({
        success: true,
        data: { entries: confirmedEntries },
      } satisfies SemanticResponse)
      .mockResolvedValueOnce({
        success: true,
        data: { entries: draftEntries },
      } satisfies SemanticResponse);

    const { result } = renderHook(() => useCodexFilters(entries, "work-1"), {
      wrapper: withNuqsTestingAdapter(),
    });

    act(() => result.current.setSearch("무관"));

    await act(async () => {
      await result.current.submitSearch("무관");
    });
    expect(result.current.filteredCharacters.map((entry) => entry.id)).toEqual(["char-1"]);

    await act(async () => {
      result.current.setStatusFilter("confirmed");
      await Promise.resolve();
    });

    expect(semanticMock).toHaveBeenNthCalledWith(1, {
      workId: "work-1",
      query: "무관",
      limit: 50,
      status: undefined,
    });
    expect(result.current.filteredCharacters).toHaveLength(1);
    expect(result.current.filteredCharacters[0].id).toBe("char-1");

    await act(async () => {
      result.current.setStatusFilter("draft");
      await Promise.resolve();
    });

    await waitFor(() => {
      expect(semanticMock).toHaveBeenNthCalledWith(3, {
        workId: "work-1",
        query: "무관",
        limit: 50,
        status: "draft",
      });
    });
    expect(result.current.filteredCharacters).toHaveLength(1);
    expect(result.current.filteredCharacters[0].id).toBe("char-2");
  });

  it("keeps the previous filtered list visible while a new server search is pending", async () => {
    const semanticMock = vi.mocked(semanticSearchCodexAction);
    type SemanticResponse = Awaited<ReturnType<typeof semanticSearchCodexAction>>;

    let resolveSemantic = (_value: SemanticResponse | PromiseLike<SemanticResponse>): void => {
      void _value;
      throw new Error("Expected semantic resolver to be set.");
    };

    semanticMock.mockImplementationOnce(
      () =>
        new Promise<SemanticResponse>((resolve) => {
          resolveSemantic = resolve;
        }),
    );

    const { result } = renderHook(() => useCodexFilters(entries, "work-1"), {
      wrapper: withNuqsTestingAdapter(),
    });

    act(() => {
      result.current.setSearch("강");
    });
    const previousCharacterIds = result.current.filteredCharacters.map((entry) => entry.id);
    const previousWorldIds = result.current.filteredWorldEntries.map((entry) => entry.id);

    let submitPromise: Promise<void> | undefined;
    act(() => {
      submitPromise = result.current.submitSearch("강하");
    });

    expect(result.current.searching).toBe(true);
    expect(result.current.filteredCharacters.map((entry) => entry.id)).toEqual(previousCharacterIds);
    expect(result.current.filteredWorldEntries.map((entry) => entry.id)).toEqual(previousWorldIds);

    await act(async () => {
      resolveSemantic({
        success: true,
        data: { entries: [] },
      });
      await submitPromise!;
    });
  });

  it("expands server search results with directly linked entries", async () => {
    const semanticMock = vi.mocked(semanticSearchCodexAction);

    const hong = makeEntry({ id: "hong", name: "홍길동", category: "character" });
    const title = makeEntry({ id: "title", name: "의적", category: "title" });
    const expandedEntries = [...entries, hong, title];
    const links: CodexEntryLink[] = [
      makeLink({ fromEntryId: "hong", toEntryId: "title", presetKey: "holds_title" }),
    ];

    const semanticEntry: CodexSearchResult = {
      ...hong,
      relevanceScore: 1,
      matchSource: "semantic",
    };

    semanticMock.mockResolvedValue({
      success: true,
      data: { entries: [semanticEntry] },
    } satisfies Awaited<ReturnType<typeof semanticSearchCodexAction>>);

    const { result } = renderHook(() => useCodexFilters(expandedEntries, "work-1", links), {
      wrapper: withNuqsTestingAdapter(),
    });

    act(() => result.current.setSearch("홍길동"));
    await act(async () => {
      await result.current.submitSearch("홍길동");
    });

    expect(result.current.filteredCharacters.map((e) => e.id)).toEqual(["hong"]);
    expect(result.current.filteredWorldEntries.map((e) => e.id)).toEqual(["title"]);
  });
});

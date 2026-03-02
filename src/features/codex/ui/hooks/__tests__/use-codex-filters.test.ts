import { renderHook, act } from "@testing-library/react";
import type { CodexEntry } from "@/core/types/codex";
import { useCodexFilters } from "@/features/codex/ui/hooks/use-codex-filters";

vi.mock("@/features/codex/actions", () => ({
  searchCodexEntriesAction: vi.fn(),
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

describe("useCodexFilters", () => {
  const entries: CodexEntry[] = [
    makeEntry({ id: "char-1", name: "강하늘", category: "character", status: "confirmed" }),
    makeEntry({ id: "char-2", name: "이서연", category: "character", status: "draft" }),
    makeEntry({ id: "place-1", name: "검의 학교", category: "place", status: "confirmed" }),
    makeEntry({ id: "item-1", name: "성검", category: "item", status: "draft" }),
    makeEntry({ id: "skill-1", name: "검기", category: "skill", status: "confirmed" }),
  ];

  it("returns all characters and world entries by default", () => {
    const { result } = renderHook(() => useCodexFilters(entries, "work-1"));
    expect(result.current.filteredCharacters).toHaveLength(2);
    expect(result.current.filteredWorldEntries).toHaveLength(3);
  });

  it("filters by search term", () => {
    const { result } = renderHook(() => useCodexFilters(entries, "work-1"));
    act(() => result.current.setSearch("강하늘"));
    expect(result.current.filteredCharacters).toHaveLength(1);
    expect(result.current.filteredCharacters[0].name).toBe("강하늘");
  });

  it("filters by status", () => {
    const { result } = renderHook(() => useCodexFilters(entries, "work-1"));
    act(() => result.current.setStatusFilter("draft"));
    expect(result.current.filteredCharacters).toHaveLength(1);
    expect(result.current.filteredCharacters[0].name).toBe("이서연");
    expect(result.current.filteredWorldEntries).toHaveLength(1);
    expect(result.current.filteredWorldEntries[0].name).toBe("성검");
  });

  it("combines search and status filter", () => {
    const { result } = renderHook(() => useCodexFilters(entries, "work-1"));
    act(() => {
      result.current.setSearch("이서연");
      result.current.setStatusFilter("draft");
    });
    expect(result.current.filteredCharacters).toHaveLength(1);
    expect(result.current.filteredCharacters[0].name).toBe("이서연");
  });

  it("returns empty when search matches nothing", () => {
    const { result } = renderHook(() => useCodexFilters(entries, "work-1"));
    act(() => result.current.setSearch("존재하지않는설정"));
    expect(result.current.filteredCharacters).toHaveLength(0);
    expect(result.current.filteredWorldEntries).toHaveLength(0);
  });

  it("parses episode range from string inputs", () => {
    const { result } = renderHook(() => useCodexFilters(entries, "work-1"));
    act(() => {
      result.current.setEpFrom("10");
      result.current.setEpTo("50");
    });
    expect(result.current.epRange).toEqual({ from: 10, to: 50 });
  });

  it("episode range defaults to null for empty strings", () => {
    const { result } = renderHook(() => useCodexFilters(entries, "work-1"));
    expect(result.current.epRange).toEqual({ from: null, to: null });
  });

  it("resets search filter", () => {
    const { result } = renderHook(() => useCodexFilters(entries, "work-1"));
    act(() => result.current.setSearch("강하늘"));
    expect(result.current.filteredCharacters).toHaveLength(1);
    act(() => result.current.setSearch(""));
    expect(result.current.filteredCharacters).toHaveLength(2);
  });
});

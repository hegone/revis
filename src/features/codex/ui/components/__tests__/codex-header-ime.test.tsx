import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { CodexHeader } from "@/features/codex/ui/components/codex-header";
import type { CodexEntry } from "@/core/types/codex";

describe("CodexHeader (IME)", () => {
  it("updates dropdown suggestions during composition updates", () => {
    const onSearchSubmit = vi.fn().mockResolvedValue(undefined);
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
    ];

    render(
      <CodexHeader
        search=""
        onSearchSubmit={onSearchSubmit}
        searching={false}
        statusFilter="all"
        onStatusFilterChange={() => {}}
        viewMode="grid"
        onViewModeChange={() => {}}
        showViewToggle={false}
        epFrom=""
        epTo=""
        onEpFromChange={() => {}}
        onEpToChange={() => {}}
        onCreateClick={() => {}}
        entries={entries}
        entryLinks={[]}
        onQuickSelect={() => {}}
      />,
    );

    const input = screen.getByLabelText("코덱스 설정 검색");

    fireEvent.focus(input);
    fireEvent.compositionUpdate(input, { target: { value: "홍" } });
    const listbox = screen.getByRole("listbox", { name: "검색 결과 바로가기" });
    expect(listbox).toBeInTheDocument();
    expect(screen.getByText("홍길동")).toBeInTheDocument();
  });

  it("does not submit on Enter while IME composition is active", () => {
    const onSearchSubmit = vi.fn().mockResolvedValue(undefined);
    const onQuickSelect = vi.fn();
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
    ];

    render(
      <CodexHeader
        search=""
        onSearchSubmit={onSearchSubmit}
        searching={false}
        statusFilter="all"
        onStatusFilterChange={() => {}}
        viewMode="grid"
        onViewModeChange={() => {}}
        showViewToggle={false}
        epFrom=""
        epTo=""
        onEpFromChange={() => {}}
        onEpToChange={() => {}}
        onCreateClick={() => {}}
        entries={entries}
        entryLinks={[]}
        onQuickSelect={onQuickSelect}
      />,
    );

    const input = screen.getByLabelText("코덱스 설정 검색");
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "홍길동" } });
    fireEvent.keyDown(input, { key: "Enter", isComposing: true });

    expect(onSearchSubmit).not.toHaveBeenCalled();
    expect(onQuickSelect).not.toHaveBeenCalled();
  });

  it("syncs draft input when external search query changes", async () => {
    const onSearchSubmit = vi.fn().mockResolvedValue(undefined);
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
    ];

    const { rerender } = render(
      <CodexHeader
        search="강하늘"
        onSearchSubmit={onSearchSubmit}
        searching={false}
        statusFilter="all"
        onStatusFilterChange={() => {}}
        viewMode="grid"
        onViewModeChange={() => {}}
        showViewToggle={false}
        epFrom=""
        epTo=""
        onEpFromChange={() => {}}
        onEpToChange={() => {}}
        onCreateClick={() => {}}
        entries={entries}
        entryLinks={[]}
        onQuickSelect={() => {}}
      />,
    );

    const input = screen.getByLabelText("코덱스 설정 검색");
    fireEvent.change(input, { target: { value: "임시초안" } });
    expect(input).toHaveValue("임시초안");

    rerender(
      <CodexHeader
        search="이서연"
        onSearchSubmit={onSearchSubmit}
        searching={false}
        statusFilter="all"
        onStatusFilterChange={() => {}}
        viewMode="grid"
        onViewModeChange={() => {}}
        showViewToggle={false}
        epFrom=""
        epTo=""
        onEpFromChange={() => {}}
        onEpToChange={() => {}}
        onCreateClick={() => {}}
        entries={entries}
        entryLinks={[]}
        onQuickSelect={() => {}}
      />,
    );

    await waitFor(() => {
      expect(input).toHaveValue("이서연");
    });
  });
});

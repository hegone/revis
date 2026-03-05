import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import type { CodexEntry } from "@/core/types/codex";
import { CharacterCardGrid } from "@/features/codex/ui/components/character-card-grid";

vi.mock("@dnd-kit/core", () => ({
  DndContext: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="dnd-context">{children}</div>
  ),
  PointerSensor: vi.fn(),
  closestCenter: vi.fn(),
  useSensor: vi.fn(),
  useSensors: () => [],
}));

vi.mock("@dnd-kit/sortable", () => ({
  SortableContext: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  rectSortingStrategy: {},
  verticalListSortingStrategy: {},
  useSortable: () => ({
    attributes: {},
    listeners: {},
    setNodeRef: vi.fn(),
    transform: null,
    transition: null,
    isDragging: false,
  }),
}));

vi.mock("@dnd-kit/utilities", () => ({
  CSS: { Transform: { toString: () => null } },
}));

vi.mock("@/features/codex/ui/hooks/use-entry-sort-order", () => ({
  useEntrySortOrder: (_workId: string, entries: CodexEntry[]) => ({
    orderedEntries: entries,
    handleReorder: vi.fn(),
    hasCustomOrder: false,
    clearCustomOrder: vi.fn(),
  }),
}));

const BASE_ENTRY: Omit<CodexEntry, "id" | "name" | "updatedAt"> = {
  workId: "work-1",
  category: "character",
  description: null,
  attributes: {},
  speechSamples: [],
  status: "confirmed",
  firstEpisode: null,
  lastEpisode: null,
  createdAt: "2026-01-01T00:00:00Z",
};

describe("CharacterCardGrid", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it("resets sort direction to the default when the sort key changes externally", () => {
    const onCharacterSortChange = vi.fn();
    const characters: CodexEntry[] = [
      {
        ...BASE_ENTRY,
        id: "00000000-0000-0000-0000-000000000001",
        name: "가나다",
        updatedAt: "2026-03-01T00:00:00Z",
      },
      {
        ...BASE_ENTRY,
        id: "00000000-0000-0000-0000-000000000002",
        name: "나마바",
        updatedAt: "2026-02-01T00:00:00Z",
      },
    ];

    const { rerender } = render(
      <CharacterCardGrid
        characters={characters}
        workId="work-1"
        linkCountMap={new Map()}
        epRange={{ from: null, to: null }}
        viewMode="list"
        characterSort="updated"
        onCharacterSortChange={onCharacterSortChange}
      />,
    );

    expect(
      screen.getAllByRole("link", { name: /상세 보기/ })[0],
    ).toHaveAttribute("aria-label", "가나다 상세 보기");

    // Simulate external sort key change (e.g., nuqs URL state update via back/forward)
    rerender(
      <CharacterCardGrid
        characters={characters}
        workId="work-1"
        linkCountMap={new Map()}
        epRange={{ from: null, to: null }}
        viewMode="list"
        characterSort="name"
        onCharacterSortChange={onCharacterSortChange}
      />,
    );

    // "name" default dir is "asc", so it should keep 가나다 first (not flip to desc)
    expect(
      screen.getAllByRole("link", { name: /상세 보기/ })[0],
    ).toHaveAttribute("aria-label", "가나다 상세 보기");
  });

  it("disables drag-and-drop wrappers while searching", () => {
    const characters: CodexEntry[] = [
      {
        ...BASE_ENTRY,
        id: "00000000-0000-0000-0000-000000000001",
        name: "홍길동",
        updatedAt: "2026-03-01T00:00:00Z",
      },
    ];

    render(
      <CharacterCardGrid
        characters={characters}
        workId="work-1"
        linkCountMap={new Map()}
        epRange={{ from: null, to: null }}
        viewMode="grid"
        hasSearchQuery
      />,
    );

    expect(screen.queryByTestId("dnd-context")).not.toBeInTheDocument();
  });

  it("keeps episode range visible in list rows when firstEpisode is 0", () => {
    const characters: CodexEntry[] = [
      {
        ...BASE_ENTRY,
        id: "00000000-0000-0000-0000-000000000001",
        name: "프롤로그 인물",
        firstEpisode: 0,
        lastEpisode: 2,
        updatedAt: "2026-03-01T00:00:00Z",
      },
    ];

    render(
      <CharacterCardGrid
        characters={characters}
        workId="work-1"
        linkCountMap={new Map()}
        epRange={{ from: null, to: null }}
        viewMode="list"
      />,
    );

    expect(screen.getByText("프롤로그 – 2화")).toBeInTheDocument();
  });
});

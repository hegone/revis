import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import type { CodexEntry } from "@/core/types/codex";
import { WorldEntryList } from "@/features/codex/ui/components/world-entry-list";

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

const BASE_ENTRY: Omit<CodexEntry, "id" | "name" | "updatedAt" | "category"> = {
  workId: "work-1",
  description: null,
  attributes: {},
  speechSamples: [],
  status: "confirmed",
  firstEpisode: null,
  lastEpisode: null,
  createdAt: "2026-01-01T00:00:00Z",
};

describe("WorldEntryList", () => {
  it("disables drag-and-drop wrappers while searching", () => {
    const entries: CodexEntry[] = [
      {
        ...BASE_ENTRY,
        id: "00000000-0000-0000-0000-000000000011",
        category: "place",
        name: "활빈당 본거지",
        updatedAt: "2026-03-01T00:00:00Z",
      },
    ];

    render(
      <WorldEntryList
        entries={entries}
        workId="work-1"
        recentChanges={[]}
        worldFilter="all"
        onWorldFilterChange={vi.fn()}
        worldSort="updated"
        onWorldSortChange={vi.fn()}
        epRange={{ from: null, to: null }}
        hasSearchQuery
      />,
    );

    expect(screen.queryByTestId("dnd-context")).not.toBeInTheDocument();
  });
});


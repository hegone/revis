import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { CodexEntry } from "@/core/types/codex";
import { DetectedEntitiesList } from "../detected-entities-list";

const MOCK_ENTRIES: CodexEntry[] = [
  {
    id: "char-1",
    workId: "work-1",
    category: "character",
    name: "홍길동",
    description: "의적의 수장",
    attributes: { grade: "S" },
    speechSamples: [],
    status: "confirmed",
    firstEpisode: 1,
    lastEpisode: 50,
    createdAt: "2026-01-01",
    updatedAt: "2026-03-01",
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

describe("DetectedEntitiesList", () => {
  it("detects entity names in text and shows count", () => {
    render(
      <DetectedEntitiesList
        entries={MOCK_ENTRIES}
        episodeText="홍길동이 활빈당에 갔다"
        onEntryClick={vi.fn()}
      />,
    );

    // Should show 2 detected entities (홍길동, 활빈당)
    expect(screen.getByText(/이 회차 등장 설정/)).toBeInTheDocument();
    expect(screen.getByText(/2/)).toBeInTheDocument();
    expect(screen.getByText("홍길동")).toBeInTheDocument();
    expect(screen.getByText("활빈당")).toBeInTheDocument();
  });

  it("returns null when no entities are detected", () => {
    const { container } = render(
      <DetectedEntitiesList
        entries={MOCK_ENTRIES}
        episodeText="아무런 매칭이 없는 텍스트"
        onEntryClick={vi.fn()}
      />,
    );

    expect(container.innerHTML).toBe("");
  });

  it("fires onEntryClick when a detected entry is clicked", async () => {
    const user = userEvent.setup();
    const onEntryClick = vi.fn();

    render(
      <DetectedEntitiesList
        entries={MOCK_ENTRIES}
        episodeText="홍길동이 파멸의 검을 들었다"
        onEntryClick={onEntryClick}
      />,
    );

    await user.click(screen.getByText("홍길동"));
    expect(onEntryClick).toHaveBeenCalledWith("char-1");

    await user.click(screen.getByText("파멸의 검"));
    expect(onEntryClick).toHaveBeenCalledWith("item-1");
  });

  it("returns null for empty text", () => {
    const { container } = render(
      <DetectedEntitiesList
        entries={MOCK_ENTRIES}
        episodeText=""
        onEntryClick={vi.fn()}
      />,
    );

    expect(container.innerHTML).toBe("");
  });

  it("returns null for empty entries", () => {
    const { container } = render(
      <DetectedEntitiesList
        entries={[]}
        episodeText="홍길동이 활빈당에 갔다"
        onEntryClick={vi.fn()}
      />,
    );

    expect(container.innerHTML).toBe("");
  });
});

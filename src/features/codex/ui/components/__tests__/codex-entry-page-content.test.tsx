import { describe, it, expect, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CodexEntryPageContent } from "../codex-entry-page-content";
import { ToastProvider } from "@/core/ui/toast";
import type { CodexEntry, CodexEntryLinkWithDetails, CodexSuggestion, RelationPreset } from "@/core/types/codex";
import { resolveLinkSuggestionAction, updateCodexEntryFieldAction } from "@/features/codex/actions";

vi.mock("@/features/codex/actions", () => ({
  updateCodexEntryFieldAction: vi
    .fn()
    .mockResolvedValue({ success: true, data: { entry: {} } }),
  deleteCodexEntryAction: vi
    .fn()
    .mockResolvedValue({ success: true }),
  createCodexEntryAction: vi.fn(),
  quickCreateEntryAction: vi.fn(),
  createEntryLinkAction: vi.fn(),
  listCodexEntriesAction: vi
    .fn()
    .mockResolvedValue({ success: true, data: { entries: [] } }),
  updateEntryLinkAction: vi.fn(),
  deleteEntryLinkAction: vi.fn(),
  resolveLinkSuggestionAction: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
}));

const MOCK_ENTRY: CodexEntry = {
  id: "entry-1",
  workId: "work-1",
  category: "character",
  name: "강해린",
  description: "천재 검사",
  attributes: {
    appearance: "은발에 붉은 눈",
    grade: "A",
    traits: ["검술 S급", "마력 감지"],
  },
  speechSamples: ["너 따위가 감히..."],
  status: "confirmed",
  firstEpisode: 1,
  lastEpisode: 150,
  createdAt: "2026-01-01T00:00:00Z",
  updatedAt: "2026-01-01T00:00:00Z",
};

const MOCK_PRESETS: RelationPreset[] = [
  {
    key: "related",
    label: "관련",
    reverseLabel: "관련",
    fromCategories: ["character", "place", "item", "skill", "organization", "event", "faction", "race", "rule", "timeline", "quest", "title"],
    toCategories: ["character", "place", "item", "skill", "organization", "event", "faction", "race", "rule", "timeline", "quest", "title"],
    propertyFields: [],
  },
];

const MOCK_LINKED_ENTRY: CodexEntry = {
  ...MOCK_ENTRY,
  id: "entry-2",
  name: "검의 학교",
  category: "place",
};

const MOCK_ENTRY_LINKS: CodexEntryLinkWithDetails[] = [
  {
    id: "link-1",
    workId: "work-1",
    presetKey: "related",
    fromEntryId: "entry-1",
    toEntryId: "entry-2",
    properties: {},
    description: null,
    startEpisode: 0,
    endEpisode: 3,
    source: "author",
    suggestionId: null,
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-01-01T00:00:00Z",
    fromEntry: {
      id: "entry-1",
      name: "강해린",
      category: "character",
    },
    toEntry: {
      id: "entry-2",
      name: "검의 학교",
      category: "place",
    },
  },
];

const MOCK_PENDING_SUGGESTION: CodexSuggestion = {
  id: "00000000-0000-4000-8000-000000000003",
  workId: "work-1",
  jobId: null,
  episodeId: null,
  suggestionType: "new_relation",
  category: null,
  targetEntryId: "00000000-0000-4000-8000-000000000001",
  suggestedData: {
    presetKey: "related",
    toEntryId: "00000000-0000-4000-8000-000000000002",
    properties: {},
  },
  reasoning: "둘은 같은 사건과 연결됩니다.",
  status: "pending",
  resolvedAt: null,
  createdAt: "2026-01-01T00:00:00Z",
};

describe("CodexEntryPageContent", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("renders entry name as editable heading", () => {
    render(
      <ToastProvider>
      <CodexEntryPageContent
        entry={MOCK_ENTRY}
        changelog={[]}
        entryLinks={[]}
        allEntries={[MOCK_ENTRY]}
        workId="work-1"
        presets={[]}
      />
      </ToastProvider>,
    );
    expect(screen.getByText("강해린")).toBeInTheDocument();
  });

  it("renders attribute cards and sections", () => {
    render(
      <ToastProvider>
      <CodexEntryPageContent
        entry={MOCK_ENTRY}
        changelog={[]}
        entryLinks={[]}
        allEntries={[MOCK_ENTRY]}
        workId="work-1"
        presets={[]}
      />
      </ToastProvider>,
    );
    expect(screen.getByText("외모")).toBeInTheDocument();
    expect(screen.getByText("특징")).toBeInTheDocument();
    expect(screen.getByText("대사 샘플")).toBeInTheDocument();
    expect(screen.getByText("관계")).toBeInTheDocument();
  });

  it("renders back navigation link", () => {
    render(
      <ToastProvider>
      <CodexEntryPageContent
        entry={MOCK_ENTRY}
        changelog={[]}
        entryLinks={[]}
        allEntries={[MOCK_ENTRY]}
        workId="work-1"
        presets={[]}
      />
      </ToastProvider>,
    );
    expect(screen.getByText("코덱스")).toBeInTheDocument();
  });

  it("shows delete dialog when delete is triggered from menu", async () => {
    render(
      <ToastProvider>
      <CodexEntryPageContent
        entry={MOCK_ENTRY}
        changelog={[]}
        entryLinks={[]}
        allEntries={[MOCK_ENTRY]}
        workId="work-1"
        presets={[]}
      />
      </ToastProvider>,
    );
    // Open the "더보기" dropdown menu
    await userEvent.click(screen.getByLabelText("더보기"));
    // Click "삭제" in the dropdown
    await userEvent.click(screen.getByText("삭제"));
    expect(screen.getByText("항목 삭제")).toBeInTheDocument();
    expect(screen.getByText(/삭제하시겠습니까/)).toBeInTheDocument();
  });

  it("renders category label", () => {
    render(
      <ToastProvider>
      <CodexEntryPageContent
        entry={MOCK_ENTRY}
        changelog={[]}
        entryLinks={[]}
        allEntries={[MOCK_ENTRY]}
        workId="work-1"
        presets={[]}
      />
      </ToastProvider>,
    );
    expect(screen.getAllByText("등장인물").length).toBeGreaterThanOrEqual(1);
  });

  it("keeps episode 0 range visible in link rows", () => {
    render(
      <ToastProvider>
      <CodexEntryPageContent
        entry={{ ...MOCK_ENTRY, firstEpisode: 0, lastEpisode: 3 }}
        changelog={[]}
        entryLinks={MOCK_ENTRY_LINKS}
        allEntries={[MOCK_ENTRY, MOCK_LINKED_ENTRY]}
        workId="work-1"
        presets={MOCK_PRESETS}
      />
      </ToastProvider>,
    );

    // Link row compact format
    expect(screen.getByText("프롤로그–3화")).toBeInTheDocument();
  });

  it("sanitizes non-numeric episode input before autosave", async () => {
    vi.useFakeTimers();
    const updateFieldMock = vi.mocked(updateCodexEntryFieldAction);

    render(
      <ToastProvider>
        <CodexEntryPageContent
          entry={MOCK_ENTRY}
          changelog={[]}
          entryLinks={[]}
          allEntries={[MOCK_ENTRY]}
          workId="work-1"
          presets={[]}
        />
      </ToastProvider>,
    );

    fireEvent.change(screen.getByLabelText("시작 회차"), { target: { value: "abc" } });

    await act(async () => {
      vi.advanceTimersByTime(1_000);
      await Promise.resolve();
    });

    const lastCall = updateFieldMock.mock.calls.at(-1)?.[0];
    expect(lastCall).toEqual(
      expect.objectContaining({
        fields: expect.objectContaining({
          firstEpisode: null,
        }),
      }),
    );
    expect(Number.isNaN(lastCall?.fields.firstEpisode)).toBe(false);
  });

  it("hydrates approved suggestion links with entry details before rendering them", async () => {
    const suggestionSourceEntry: CodexEntry = {
      ...MOCK_ENTRY,
      id: "00000000-0000-4000-8000-000000000001",
    };
    const suggestionTargetEntry: CodexEntry = {
      ...MOCK_LINKED_ENTRY,
      id: "00000000-0000-4000-8000-000000000002",
    };

    vi.mocked(resolveLinkSuggestionAction).mockResolvedValue({
      success: true,
      data: {
        suggestion: { ...MOCK_PENDING_SUGGESTION, status: "approved", resolvedAt: "2026-01-02T00:00:00Z" },
        link: {
          id: "link-suggested-1",
          workId: "work-1",
          presetKey: "related",
          fromEntryId: suggestionSourceEntry.id,
          toEntryId: suggestionTargetEntry.id,
          properties: {},
          description: null,
          startEpisode: null,
          endEpisode: null,
          source: "ai",
          suggestionId: MOCK_PENDING_SUGGESTION.id,
          createdAt: "2026-01-02T00:00:00Z",
          updatedAt: "2026-01-02T00:00:00Z",
        },
      },
    });

    render(
      <ToastProvider>
        <CodexEntryPageContent
          entry={suggestionSourceEntry}
          changelog={[]}
          entryLinks={[]}
          allEntries={[suggestionSourceEntry, suggestionTargetEntry]}
          workId="work-1"
          presets={MOCK_PRESETS}
          pendingSuggestions={[MOCK_PENDING_SUGGESTION]}
        />
      </ToastProvider>,
    );

    await userEvent.click(screen.getByRole("button", { name: "검의 학교 연결 승인" }));

    expect(await screen.findByRole("button", { name: "관계 편집" })).toBeInTheDocument();
    expect(screen.getAllByText("검의 학교").length).toBeGreaterThanOrEqual(1);
  });
});

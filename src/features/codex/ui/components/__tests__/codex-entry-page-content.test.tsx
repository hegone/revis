import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CodexEntryPageContent } from "../codex-entry-page-content";
import { ToastProvider } from "@/core/ui/toast";
import type { CodexEntry } from "@/core/types/codex";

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

describe("CodexEntryPageContent", () => {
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

  it("shows inline delete confirmation on delete click", async () => {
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
    await userEvent.click(screen.getByLabelText("강해린 삭제"));
    expect(screen.getByText(/정말 삭제하시겠습니까/)).toBeInTheDocument();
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
});

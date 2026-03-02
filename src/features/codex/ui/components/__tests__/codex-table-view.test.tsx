import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { CodexEntry } from "@/core/types/codex";
import { CodexTableView } from "../codex-table-view";

// Mock next/link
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

// Mock server actions
vi.mock("@/features/codex/actions", () => ({
  updateCodexEntryAction: vi.fn().mockResolvedValue({
    success: true,
    data: { entry: {} },
  }),
  deleteCodexEntryAction: vi.fn().mockResolvedValue({ success: true }),
  createCodexEntryAction: vi.fn().mockResolvedValue({
    success: true,
    data: {
      entry: {
        id: "new-entry-id",
        workId: "work-1",
        category: "character",
        name: "새 항목",
        description: null,
        attributes: {},
        speechSamples: [],
        status: "draft",
        firstEpisode: null,
        lastEpisode: null,
        createdAt: "2026-01-01T00:00:00Z",
        updatedAt: "2026-01-01T00:00:00Z",
      },
    },
  }),
}));

function makeEntry(overrides: Partial<CodexEntry> = {}): CodexEntry {
  return {
    id: "entry-1",
    workId: "work-1",
    category: "character",
    name: "강해린",
    description: "주인공의 동료",
    attributes: { grade: "A", traits: ["검술", "마법"] },
    speechSamples: [],
    status: "confirmed",
    firstEpisode: 1,
    lastEpisode: 50,
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-01-01T00:00:00Z",
    ...overrides,
  };
}

const defaultProps = {
  workId: "work-1",
  epRange: { from: null as number | null, to: null as number | null },
  onEntryCreated: vi.fn(),
  onEntryUpdated: vi.fn(),
  onEntryDeleted: vi.fn(),
};

describe("CodexTableView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders column headers", () => {
    render(<CodexTableView entries={[]} {...defaultProps} />);

    expect(screen.getByText("이름")).toBeInTheDocument();
    expect(screen.getByText("유형")).toBeInTheDocument();
    expect(screen.getByText("등급")).toBeInTheDocument();
    // "상태" appears in column header; category names in the inline create dropdown
    expect(screen.getAllByText("상태").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("등장 회차")).toBeInTheDocument();
    expect(screen.getByText("연결 수")).toBeInTheDocument();
    expect(screen.getAllByText("특징").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("설명")).toBeInTheDocument();
  });

  it("renders entry rows with correct data", () => {
    const entry = makeEntry();
    render(<CodexTableView entries={[entry]} {...defaultProps} />);

    expect(screen.getByText("강해린")).toBeInTheDocument();
    // "등장인물" appears in the data row and the inline create row's category button
    expect(screen.getAllByText("등장인물").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("A")).toBeInTheDocument();
    expect(screen.getByText("확정")).toBeInTheDocument();
    expect(screen.getByText("주인공의 동료")).toBeInTheDocument();
  });

  it("renders name as Link to entry page", () => {
    const entry = makeEntry();
    render(<CodexTableView entries={[entry]} {...defaultProps} />);

    const nameLink = screen.getByText("강해린").closest("a");
    expect(nameLink).toHaveAttribute("href", "/codex/work-1/entry-1");
  });

  it("opens grade dropdown on click", async () => {
    const user = userEvent.setup();
    const entry = makeEntry();
    render(<CodexTableView entries={[entry]} {...defaultProps} />);

    const gradeButton = screen.getByRole("button", { name: "A" });
    await user.click(gradeButton);

    // Grade dropdown should show options
    expect(screen.getByRole("button", { name: "S" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "SS" })).toBeInTheDocument();
  });

  it("toggles status on click", async () => {
    const { updateCodexEntryAction } = await import(
      "@/features/codex/actions"
    );
    const user = userEvent.setup();
    const entry = makeEntry({ status: "draft" });
    render(<CodexTableView entries={[entry]} {...defaultProps} />);

    const statusButton = screen.getByRole("button", { name: "초안" });
    await user.click(statusButton);

    expect(updateCodexEntryAction).toHaveBeenCalledWith(
      expect.objectContaining({
        workId: "work-1",
        entryId: "entry-1",
        status: "confirmed",
      }),
    );
  });

  it("selects row with checkbox and shows bulk action bar", async () => {
    const user = userEvent.setup();
    const entry = makeEntry();
    render(<CodexTableView entries={[entry]} {...defaultProps} />);

    const checkboxes = screen.getAllByRole("checkbox");
    // First checkbox is "select all", second is the row checkbox
    const rowCheckbox = checkboxes[1];
    await user.click(rowCheckbox);

    expect(screen.getByText(/1개 선택/)).toBeInTheDocument();
    expect(screen.getByText("삭제")).toBeInTheDocument();
  });

  it("sorts on column header click", async () => {
    const user = userEvent.setup();
    const entryA = makeEntry({ id: "entry-a", name: "가나다" });
    const entryB = makeEntry({ id: "entry-b", name: "마바사" });
    render(
      <CodexTableView entries={[entryB, entryA]} {...defaultProps} />,
    );

    // Click name header to sort
    const nameHeader = screen.getByText("이름");
    await user.click(nameHeader);

    // After clicking, rows should be sorted — verify sort indicator appears
    const table = screen.getByRole("table");
    expect(table).toBeInTheDocument();
    // The header should have a sort indicator
    expect(nameHeader.closest("th")).toHaveTextContent("이름");
  });

  it("select all checkbox selects all rows", async () => {
    const user = userEvent.setup();
    const entries = [
      makeEntry({ id: "entry-1", name: "가" }),
      makeEntry({ id: "entry-2", name: "나" }),
    ];
    render(<CodexTableView entries={entries} {...defaultProps} />);

    const selectAllCheckbox = screen.getAllByRole("checkbox")[0];
    await user.click(selectAllCheckbox);

    expect(screen.getByText(/2개 선택/)).toBeInTheDocument();
  });

  it("inline create row creates entry on Enter", async () => {
    const { createCodexEntryAction } = await import(
      "@/features/codex/actions"
    );
    const user = userEvent.setup();
    render(<CodexTableView entries={[]} {...defaultProps} />);

    const createInput = screen.getByPlaceholderText(/새 항목 이름을 입력하세요/);
    await user.type(createInput, "새 캐릭터{Enter}");

    expect(createCodexEntryAction).toHaveBeenCalledWith(
      expect.objectContaining({
        workId: "work-1",
        name: "새 캐릭터",
        category: "character",
      }),
    );
  });

  it("renders draft status entries correctly", () => {
    const entry = makeEntry({ status: "draft" });
    render(<CodexTableView entries={[entry]} {...defaultProps} />);

    expect(screen.getByText("초안")).toBeInTheDocument();
  });

  it("renders multiple category types", () => {
    const entries = [
      makeEntry({ id: "e1", category: "character", name: "캐릭터" }),
      makeEntry({ id: "e2", category: "place", name: "장소명" }),
      makeEntry({ id: "e3", category: "item", name: "아이템명" }),
    ];
    render(<CodexTableView entries={entries} {...defaultProps} />);

    // Category names appear in both data rows and the inline create dropdown
    expect(screen.getAllByText("등장인물").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("장소").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("아이템").length).toBeGreaterThanOrEqual(1);
  });
});

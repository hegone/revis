import { render, screen } from "@testing-library/react";
import { ToastProvider } from "@/core/ui/toast";
import { TextSelectionBar } from "../text-selection-bar";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock("@/features/codex/actions", () => ({
  quickCreateEntryAction: vi.fn(),
  createEntryLinkAction: vi.fn(),
  listCodexEntriesAction: vi.fn().mockResolvedValue({ success: true, data: { entries: [] } }),
}));

function renderBar() {
  return render(
    <ToastProvider>
      <div style={{ position: "relative" }}>
        <p>some editor text content here</p>
        <TextSelectionBar workId="work-1" />
      </div>
    </ToastProvider>,
  );
}

describe("TextSelectionBar", () => {
  it("renders without crashing (bar hidden by default)", () => {
    renderBar();
    // Bar should not be visible initially — requires text selection to appear
    expect(screen.queryByText("설정 등록")).not.toBeInTheDocument();
  });

  // Integration tests for selection → bar → action require mocking
  // window.getSelection + Range geometry which jsdom does not support.
  // These interactions are covered by manual QA.
});
